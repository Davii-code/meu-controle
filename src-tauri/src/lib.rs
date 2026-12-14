//! Núcleo do app instalado. A interface (pasta `app/`) só fala com estes comandos.

mod cripto;
mod dados;
mod ia;
mod registro;

use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
use zeroize::Zeroizing;

/// Endereço fixo do formulário de feedback do beta (o único link externo que o app abre).
const FEEDBACK: &str = "https://github.com/Davii-code/meu-controle/issues/new/choose";
/// Nome do serviço no cofre de senhas do sistema.
const COFRE: &str = "meu-controle";

/// Senha do arquivo, guardada só na memória enquanto o app está aberto.
struct Protecao {
    senha: Zeroizing<String>,
    chave: cripto::Chave,
}

/// Onde ficam os dados e o que este app sabe sobre o arquivo.
struct Interno {
    /// Arquivo de dados em uso.
    arquivo: PathBuf,
    /// Data de modificação vista na última leitura/gravação deste app.
    conhecido: Option<SystemTime>,
    /// `config.json` do app (guarda qual arquivo de dados usar).
    config: PathBuf,
    /// Pasta do registro de erros.
    logs: PathBuf,
    /// Caminhos escolhidos pela pessoa no seletor nativo nesta sessão. Só neles a interface pode
    /// ler ou gravar fora do arquivo de dados: um script injetado não consegue mexer em outros arquivos.
    escolhidos: HashSet<PathBuf>,
    /// Presente quando o arquivo é protegido por senha e já foi desbloqueado.
    protecao: Option<Protecao>,
}

fn liberado(e: &Interno, caminho: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(caminho);
    if e.escolhidos.contains(&p) { Ok(p) } else { Err("caminho não escolhido no seletor de arquivos".into()) }
}

struct Estado(Mutex<Interno>);

impl Estado {
    fn travar(&self) -> Result<std::sync::MutexGuard<'_, Interno>, String> {
        self.0.lock().map_err(|e| e.to_string())
    }
}

#[derive(Serialize)]
struct Carga {
    conteudo: Option<String>,
    caminho: String,
    /// O arquivo é protegido por senha e ainda não foi desbloqueado (`conteudo` vem vazio).
    bloqueado: bool,
    /// O arquivo é protegido por senha (bloqueado ou não).
    protegido: bool,
}

#[derive(Serialize)]
struct Gravado {
    caminho: String,
    protegido: bool,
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

fn anotar(e: &Interno, nivel: &str, msg: &str) {
    let _ = registro::registrar(&e.logs, &chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string(), nivel, msg);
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

fn eh_json(t: &str) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(t).map(|_| ()).map_err(|x| format!("JSON_INVALIDO: {x}"))
}

/// O que vai para o disco: o JSON como veio, ou o envelope cifrado se houver senha.
fn para_disco(e: &Interno, conteudo: &str) -> Result<String, String> {
    eh_json(conteudo)?;
    match &e.protecao {
        Some(p) => cripto::cifrar(&p.chave, conteudo),
        None => Ok(conteudo.to_string()),
    }
}

/// Grava no arquivo de dados, sem nunca trocar um arquivo protegido por um aberto sem querer
/// (`tirar_senha` só quando a pessoa, já desbloqueada, desliga a proteção).
fn gravar_dados(e: &mut Interno, conteudo: &str, forcar: bool, tirar_senha: bool) -> Result<(), String> {
    if e.protecao.is_none() && !tirar_senha {
        if let Ok(Some(atual)) = dados::ler(&e.arquivo) {
            if cripto::eh_protegido(&atual) {
                return Err("ARQUIVO_PROTEGIDO: desbloqueie o arquivo antes de gravar".into());
            }
        }
    }
    let disco = para_disco(e, conteudo)?;
    match dados::salvar(&e.arquivo, &disco, e.conhecido, forcar, &hoje(), &agora()) {
        Ok(novo) => {
            e.conhecido = novo;
            Ok(())
        }
        Err(x) => {
            if x != dados::ErroSalvar::AlteradoFora {
                anotar(e, "erro", &format!("gravar: {x}"));
            }
            Err(x.to_string())
        }
    }
}

// ---------- arquivo de dados ----------

#[tauri::command]
async fn carregar(estado: State<'_, Estado>) -> Result<Carga, String> {
    let mut e = estado.travar()?;
    e.conhecido = dados::modificado_em(&e.arquivo);
    let conteudo = dados::ler(&e.arquivo).map_err(|x| x.to_string())?;
    let caminho = texto(&e.arquivo);
    match conteudo {
        Some(t) if cripto::eh_protegido(&t) => {
            // já desbloqueado com a mesma chave (ex.: recarregar depois de um conflito): decifra direto
            let aberto = e.protecao.as_ref().filter(|p| cripto::mesma_chave(&p.chave, &t)).map(|p| cripto::decifrar(&p.chave, &t));
            match aberto {
                Some(r) => Ok(Carga { conteudo: Some(r?), caminho, bloqueado: false, protegido: true }),
                None => {
                    e.protecao = None;
                    Ok(Carga { conteudo: None, caminho, bloqueado: true, protegido: true })
                }
            }
        }
        outro => Ok(Carga { conteudo: outro, caminho, bloqueado: false, protegido: false }),
    }
}

/// Abre o arquivo protegido com a senha e passa a gravar protegido com ela.
#[tauri::command]
async fn desbloquear(estado: State<'_, Estado>, senha: String) -> Result<Carga, String> {
    let senha = Zeroizing::new(senha);
    let mut e = estado.travar()?;
    let t = dados::ler(&e.arquivo).map_err(|x| x.to_string())?.ok_or("o arquivo de dados não existe mais")?;
    let (chave, conteudo) = cripto::abrir(&senha, &t)?;
    e.conhecido = dados::modificado_em(&e.arquivo);
    e.protecao = Some(Protecao { senha, chave });
    Ok(Carga { conteudo: Some(conteudo), caminho: texto(&e.arquivo), bloqueado: false, protegido: true })
}

/// Liga (com `senha`), troca ou desliga (sem `senha`) a proteção e regrava o arquivo.
#[tauri::command]
async fn definir_senha(estado: State<'_, Estado>, senha: Option<String>, conteudo: String) -> Result<Gravado, String> {
    eh_json(&conteudo)?;
    let mut e = estado.travar()?;
    let antes = e.protecao.take();
    e.protecao = match senha {
        Some(s) => {
            let s = Zeroizing::new(s);
            let chave = cripto::nova_chave(&s)?;
            Some(Protecao { senha: s, chave })
        }
        None => None,
    };
    let tirar = antes.is_some();
    if let Err(x) = gravar_dados(&mut e, &conteudo, false, tirar) {
        e.protecao = antes;
        return Err(x);
    }
    anotar(&e, "info", if e.protecao.is_some() { "proteção por senha ligada" } else { "proteção por senha desligada" });
    Ok(Gravado { caminho: texto(&e.arquivo), protegido: e.protecao.is_some() })
}

#[tauri::command]
async fn salvar(estado: State<'_, Estado>, conteudo: String, forcar: bool) -> Result<Gravado, String> {
    let mut e = estado.travar()?;
    gravar_dados(&mut e, &conteudo, forcar, false)?;
    Ok(Gravado { caminho: texto(&e.arquivo), protegido: e.protecao.is_some() })
}

#[tauri::command]
async fn alterado_fora(estado: State<'_, Estado>) -> Result<bool, String> {
    let e = estado.travar()?;
    let atual = dados::modificado_em(&e.arquivo);
    Ok(atual.is_some() && atual != e.conhecido)
}

/// Seletor nativo de arquivos. `modo`: "abrir" ou "salvar"; `tipo`: "json", "csv" ou "txt".
#[tauri::command]
async fn escolher_arquivo(app: AppHandle, estado: State<'_, Estado>, modo: String, tipo: String, sugestao: Option<String>) -> Result<Option<String>, String> {
    let (nome, ext) = match tipo.as_str() {
        "csv" => ("Planilha CSV", "csv"),
        "txt" => ("Texto", "txt"),
        _ => ("Dados do Meu Controle", "json"),
    };
    let mut d = app.dialog().file().add_filter(nome, &[ext]);
    if let Some(s) = sugestao {
        d = d.set_file_name(s);
    }
    let escolhido = if modo == "salvar" { d.blocking_save_file() } else { d.blocking_pick_file() };
    let Some(p) = escolhido.and_then(|f| f.into_path().ok()) else { return Ok(None) };
    estado.travar()?.escolhidos.insert(p.clone());
    Ok(Some(texto(&p)))
}

#[tauri::command]
async fn ler_arquivo(estado: State<'_, Estado>, caminho: String) -> Result<String, String> {
    let p = liberado(&*estado.travar()?, &caminho)?;
    std::fs::read_to_string(p).map_err(|e| e.to_string())
}

/// Passa a usar outro arquivo de dados. Se ele for protegido, a interface chama `carregar` e pede a senha.
#[tauri::command]
async fn usar_arquivo(estado: State<'_, Estado>, caminho: String) -> Result<Gravado, String> {
    let mut e = estado.travar()?;
    let novo = liberado(&e, &caminho)?;
    gravar_config(&e.config, &novo)?;
    e.conhecido = dados::modificado_em(&novo);
    e.arquivo = novo;
    e.protecao = None;
    Ok(Gravado { caminho, protegido: false })
}

/// Grava os dados atuais num novo lugar (ex.: pasta do Drive) e passa a usar esse arquivo.
/// Se houver senha, o novo arquivo também fica protegido.
#[tauri::command]
async fn mover_para(estado: State<'_, Estado>, caminho: String, conteudo: String) -> Result<Gravado, String> {
    let mut e = estado.travar()?;
    let novo = liberado(&e, &caminho)?;
    let disco = para_disco(&e, &conteudo)?;
    dados::gravar_atomico(&novo, disco.as_bytes()).map_err(|x| x.to_string())?;
    gravar_config(&e.config, &novo)?;
    e.conhecido = dados::modificado_em(&novo);
    e.arquivo = novo;
    Ok(Gravado { caminho, protegido: e.protecao.is_some() })
}

/// Exportações (JSON de backup, CSV, registro). Só grava em caminho escolhido no seletor nativo.
#[tauri::command]
async fn gravar_texto(estado: State<'_, Estado>, caminho: String, conteudo: String) -> Result<(), String> {
    let p = liberado(&*estado.travar()?, &caminho)?;
    dados::gravar_atomico(&p, conteudo.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
async fn listar_backups(estado: State<'_, Estado>) -> Result<Vec<String>, String> {
    let e = estado.travar()?;
    Ok(dados::listar_backups(&e.arquivo))
}

/// Lê um backup. Backups protegidos abrem com a senha atual ou com `senha` (se foi trocada depois).
#[tauri::command]
async fn ler_backup(estado: State<'_, Estado>, nome: String, senha: Option<String>) -> Result<String, String> {
    let e = estado.travar()?;
    let t = dados::ler_backup(&e.arquivo, &nome).map_err(|x| x.to_string())?;
    if !cripto::eh_protegido(&t) {
        return Ok(t);
    }
    if let Some(s) = senha.map(Zeroizing::new) {
        return cripto::abrir(&s, &t).map(|(_, c)| c);
    }
    match &e.protecao {
        Some(p) if cripto::mesma_chave(&p.chave, &t) => cripto::decifrar(&p.chave, &t),
        Some(p) => cripto::abrir(&p.senha, &t).map(|(_, c)| c).map_err(|_| "BACKUP_PROTEGIDO".into()),
        None => Err("BACKUP_PROTEGIDO".into()),
    }
}

// ---------- IA (chave no cofre do sistema, chamada feita aqui) ----------

fn entrada_cofre(prov: ia::Provedor) -> Result<keyring::Entry, String> {
    keyring::Entry::new(COFRE, &format!("ia-{}", prov.nome())).map_err(|e| format!("cofre de senhas indisponível: {e}"))
}

#[tauri::command]
async fn ia_salvar_chave(prov: String, chave: String) -> Result<(), String> {
    let prov = ia::Provedor::de(&prov)?;
    let chave = Zeroizing::new(chave.trim().to_string());
    if chave.is_empty() || chave.len() > 500 {
        return Err("chave de API inválida".into());
    }
    entrada_cofre(prov)?.set_password(&chave).map_err(|e| format!("não consegui guardar a chave no cofre do sistema: {e}"))
}

#[tauri::command]
async fn ia_tem_chave(prov: String) -> Result<bool, String> {
    let prov = ia::Provedor::de(&prov)?;
    match entrada_cofre(prov)?.get_password() {
        Ok(c) => Ok(!c.is_empty()),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(e) => Err(format!("cofre de senhas indisponível: {e}")),
    }
}

#[tauri::command]
async fn ia_apagar_chave(prov: String) -> Result<(), String> {
    let prov = ia::Provedor::de(&prov)?;
    match entrada_cofre(prov)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

async fn enviar(p: &ia::Pedido) -> Result<(u16, String), String> {
    let cliente = reqwest::Client::builder()
        .timeout(Duration::from_secs(p.timeout))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = cliente.post(&p.url).body(p.corpo.to_string());
    for (k, v) in &p.cabecalhos {
        req = req.header(*k, v);
    }
    let local = p.url.starts_with("http://");
    let mut resp = req.send().await.map_err(|e| {
        if e.is_timeout() {
            "a IA demorou demais para responder".to_string()
        } else if local {
            "não encontrei o Ollama neste computador. Ele está aberto?".to_string()
        } else {
            "sem conexão com o provedor de IA. Confira a internet.".to_string()
        }
    })?;
    let status = resp.status().as_u16();
    let mut corpo = Vec::new();
    while let Some(parte) = resp.chunk().await.map_err(|e| e.to_string())? {
        corpo.extend_from_slice(&parte);
        if corpo.len() > ia::LIMITE_RESPOSTA {
            return Err("resposta da IA grande demais".into());
        }
    }
    Ok((status, String::from_utf8_lossy(&corpo).into_owned()))
}

/// Faz o pedido à IA. A chave sai do cofre direto para o cabeçalho HTTP: a interface nunca a vê.
#[tauri::command]
async fn ia_chamar(estado: State<'_, Estado>, prov: String, modelo: String, url: String, sistema: String, texto: String) -> Result<String, String> {
    let p = ia::Provedor::de(&prov)?;
    let chave = Zeroizing::new(if p.precisa_chave() {
        match entrada_cofre(p)?.get_password() {
            Ok(c) => c,
            Err(keyring::Error::NoEntry) => String::new(),
            Err(e) => return Err(format!("cofre de senhas indisponível: {e}")),
        }
    } else {
        String::new()
    });
    let pedido = ia::pedido(p, &modelo, &url, &chave, &sistema, &texto)?;
    let r = match enviar(&pedido).await {
        Ok((status, corpo)) => ia::resposta(p, status, &corpo),
        Err(x) => Err(x),
    };
    if let Err(x) = &r {
        if let Ok(e) = estado.travar() {
            anotar(&e, "erro", &format!("IA {}: {x}", p.nome()));
        }
    }
    r
}

// ---------- beta: registro local, versão e feedback ----------

#[tauri::command]
async fn registrar(estado: State<'_, Estado>, nivel: String, mensagem: String) -> Result<(), String> {
    let e = estado.travar()?;
    anotar(&e, &nivel, &mensagem);
    Ok(())
}

#[tauri::command]
async fn ler_registro(estado: State<'_, Estado>) -> Result<String, String> {
    let e = estado.travar()?;
    Ok(registro::ler(&e.logs))
}

#[tauri::command]
fn versao(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn abrir_feedback(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    app.opener().open_url(FEEDBACK, None::<&str>).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let config = app.path().app_config_dir()?.join("config.json");
            let logs = app.path().app_log_dir()?;
            let arquivo = ler_config(&config).unwrap_or_else(|| pasta_padrao(app.handle()).join("dados.json"));
            let interno = Interno { arquivo, conhecido: None, config, logs, escolhidos: HashSet::new(), protecao: None };
            anotar(&interno, "info", &format!("app aberto, versão {}", app.package_info().version));
            app.manage(Estado(Mutex::new(interno)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            carregar,
            desbloquear,
            definir_senha,
            salvar,
            alterado_fora,
            escolher_arquivo,
            ler_arquivo,
            usar_arquivo,
            mover_para,
            gravar_texto,
            listar_backups,
            ler_backup,
            ia_salvar_chave,
            ia_tem_chave,
            ia_apagar_chave,
            ia_chamar,
            registrar,
            ler_registro,
            versao,
            abrir_feedback
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Meu Controle");
}
