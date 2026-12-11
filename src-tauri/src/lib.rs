//! Núcleo do app instalado. A interface (pasta `app/`) só fala com estes comandos.

mod dados;

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::collections::HashSet;
use std::sync::Mutex;
use std::time::SystemTime;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

/// Onde ficam os dados e o que este app sabe sobre o arquivo.
struct Interno {
    /// Arquivo de dados em uso.
    arquivo: PathBuf,
    /// Data de modificação vista na última leitura/gravação deste app.
    conhecido: Option<SystemTime>,
    /// `config.json` do app (guarda qual arquivo de dados usar).
    config: PathBuf,
    /// Caminhos escolhidos pela pessoa no seletor nativo nesta sessão. Só neles a interface pode
    /// ler ou gravar fora do arquivo de dados: um script injetado não consegue mexer em outros arquivos.
    escolhidos: HashSet<PathBuf>,
}

fn liberado(e: &Interno, caminho: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(caminho);
    if e.escolhidos.contains(&p) { Ok(p) } else { Err("caminho não escolhido no seletor de arquivos".into()) }
}

struct Estado(Mutex<Interno>);

#[derive(Serialize)]
struct Carga {
    conteudo: Option<String>,
    caminho: String,
}

#[derive(Serialize)]
struct Gravado {
    caminho: String,
}

fn texto(p: &Path) -> String {
    p.to_string_lossy().into_owned()
}

fn hoje() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}

fn agora() -> String {
    chrono::Local::now().format("%Y%m%d-%H%M%S").to_string()
}

/// Pasta padrão: `%APPDATA%\MeuControle` no Windows, `~/.local/share/meu-controle` no Linux.
fn pasta_padrao(app: &AppHandle) -> PathBuf {
    let base = app.path().data_dir().unwrap_or_else(|_| PathBuf::from("."));
    if cfg!(windows) {
        base.join("MeuControle")
    } else {
        base.join("meu-controle")
    }
}

fn ler_config(config: &Path) -> Option<PathBuf> {
    let t = std::fs::read_to_string(config).ok()?;
    let v: serde_json::Value = serde_json::from_str(&t).ok()?;
    v.get("arquivo")?.as_str().filter(|s| !s.is_empty()).map(PathBuf::from)
}

fn gravar_config(config: &Path, arquivo: &Path) -> Result<(), String> {
    let v = serde_json::json!({ "arquivo": texto(arquivo) });
    dados::gravar_atomico(config, v.to_string().as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
async fn carregar(estado: State<'_, Estado>) -> Result<Carga, String> {
    let mut e = estado.0.lock().map_err(|e| e.to_string())?;
    e.conhecido = dados::modificado_em(&e.arquivo);
    let conteudo = dados::ler(&e.arquivo).map_err(|x| x.to_string())?;
    Ok(Carga { conteudo, caminho: texto(&e.arquivo) })
}

#[tauri::command]
async fn salvar(estado: State<'_, Estado>, conteudo: String, forcar: bool) -> Result<Gravado, String> {
    let mut e = estado.0.lock().map_err(|e| e.to_string())?;
    let novo = dados::salvar(&e.arquivo, &conteudo, e.conhecido, forcar, &hoje(), &agora()).map_err(|x| x.to_string())?;
    e.conhecido = novo;
    Ok(Gravado { caminho: texto(&e.arquivo) })
}

#[tauri::command]
async fn alterado_fora(estado: State<'_, Estado>) -> Result<bool, String> {
    let e = estado.0.lock().map_err(|e| e.to_string())?;
    let atual = dados::modificado_em(&e.arquivo);
    Ok(atual.is_some() && atual != e.conhecido)
}

/// Seletor nativo de arquivos. `modo`: "abrir" ou "salvar"; `tipo`: "json" ou "csv".
#[tauri::command]
async fn escolher_arquivo(app: AppHandle, estado: State<'_, Estado>, modo: String, tipo: String, sugestao: Option<String>) -> Result<Option<String>, String> {
    let (nome, ext) = if tipo == "csv" { ("Planilha CSV", "csv") } else { ("Dados do Meu Controle", "json") };
    let mut d = app.dialog().file().add_filter(nome, &[ext]);
    if let Some(s) = sugestao {
        d = d.set_file_name(s);
    }
    let escolhido = if modo == "salvar" { d.blocking_save_file() } else { d.blocking_pick_file() };
    let Some(p) = escolhido.and_then(|f| f.into_path().ok()) else { return Ok(None) };
    estado.0.lock().map_err(|e| e.to_string())?.escolhidos.insert(p.clone());
    Ok(Some(texto(&p)))
}

#[tauri::command]
async fn ler_arquivo(estado: State<'_, Estado>, caminho: String) -> Result<String, String> {
    let p = liberado(&*estado.0.lock().map_err(|e| e.to_string())?, &caminho)?;
    std::fs::read_to_string(p).map_err(|e| e.to_string())
}

/// Passa a usar outro arquivo de dados (já lido e validado pela interface).
#[tauri::command]
async fn usar_arquivo(estado: State<'_, Estado>, caminho: String) -> Result<Gravado, String> {
    let mut e = estado.0.lock().map_err(|e| e.to_string())?;
    let novo = liberado(&e, &caminho)?;
    gravar_config(&e.config, &novo)?;
    e.conhecido = dados::modificado_em(&novo);
    e.arquivo = novo;
    Ok(Gravado { caminho })
}

/// Grava os dados atuais num novo lugar (ex.: pasta do Drive) e passa a usar esse arquivo.
#[tauri::command]
async fn mover_para(estado: State<'_, Estado>, caminho: String, conteudo: String) -> Result<Gravado, String> {
    serde_json::from_str::<serde_json::Value>(&conteudo).map_err(|x| format!("JSON_INVALIDO: {x}"))?;
    let mut e = estado.0.lock().map_err(|e| e.to_string())?;
    let novo = liberado(&e, &caminho)?;
    dados::gravar_atomico(&novo, conteudo.as_bytes()).map_err(|x| x.to_string())?;
    gravar_config(&e.config, &novo)?;
    e.conhecido = dados::modificado_em(&novo);
    e.arquivo = novo;
    Ok(Gravado { caminho })
}

/// Exportações (JSON de backup, CSV). Só grava em caminho escolhido no seletor nativo.
#[tauri::command]
async fn gravar_texto(estado: State<'_, Estado>, caminho: String, conteudo: String) -> Result<(), String> {
    let p = liberado(&*estado.0.lock().map_err(|e| e.to_string())?, &caminho)?;
    dados::gravar_atomico(&p, conteudo.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
async fn listar_backups(estado: State<'_, Estado>) -> Result<Vec<String>, String> {
    let e = estado.0.lock().map_err(|e| e.to_string())?;
    Ok(dados::listar_backups(&e.arquivo))
}

#[tauri::command]
async fn ler_backup(estado: State<'_, Estado>, nome: String) -> Result<String, String> {
    let e = estado.0.lock().map_err(|e| e.to_string())?;
    dados::ler_backup(&e.arquivo, &nome).map_err(|x| x.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let config = app.path().app_config_dir()?.join("config.json");
            let arquivo = ler_config(&config).unwrap_or_else(|| pasta_padrao(app.handle()).join("dados.json"));
            app.manage(Estado(Mutex::new(Interno { arquivo, conhecido: None, config, escolhidos: HashSet::new() })));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            carregar,
            salvar,
            alterado_fora,
            escolher_arquivo,
            ler_arquivo,
            usar_arquivo,
            mover_para,
            gravar_texto,
            listar_backups,
            ler_backup
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Meu Controle");
}
