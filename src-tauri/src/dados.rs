//! Arquivo de dados: leitura, gravação segura, backups diários e detecção de alteração externa.
//!
//! Não depende do Tauri, para ser testado com `cargo test`.

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// Quantos backups diários manter.
pub const BACKUPS: usize = 7;

#[derive(Debug, PartialEq)]
pub enum ErroSalvar {
    /// O conteúdo recebido não é JSON válido: nada é gravado.
    Invalido(String),
    /// O arquivo mudou no disco desde a última leitura/gravação deste app.
    AlteradoFora,
    Io(String),
}

impl std::fmt::Display for ErroSalvar {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ErroSalvar::Invalido(e) => write!(f, "JSON_INVALIDO: {e}"),
            ErroSalvar::AlteradoFora => write!(f, "ALTERADO_FORA"),
            ErroSalvar::Io(e) => write!(f, "{e}"),
        }
    }
}

impl From<io::Error> for ErroSalvar {
    fn from(e: io::Error) -> Self {
        ErroSalvar::Io(e.to_string())
    }
}

/// Data de modificação do arquivo, ou `None` se ele não existe.
pub fn modificado_em(arquivo: &Path) -> Option<SystemTime> {
    fs::metadata(arquivo).and_then(|m| m.modified()).ok()
}

/// Lê o arquivo. `Ok(None)` se ele ainda não existe.
pub fn ler(arquivo: &Path) -> io::Result<Option<String>> {
    match fs::read(arquivo) {
        Ok(b) => Ok(Some(String::from_utf8_lossy(&b).into_owned())),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

/// Grava sem nunca deixar o arquivo pela metade: escreve num temporário ao lado,
/// força a ida ao disco (`fsync`) e só então troca pelo definitivo (`rename`, atômico no mesmo disco).
/// Se a energia cair no meio, fica o arquivo antigo inteiro (e, no máximo, um `.tmp` esquecido).
pub fn gravar_atomico(destino: &Path, dados: &[u8]) -> io::Result<()> {
    let dir = destino.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    fs::create_dir_all(dir)?;
    let nome = destino.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "dados".into());
    let tmp = dir.join(format!(".{nome}.tmp"));
    {
        let mut f = File::create(&tmp)?;
        f.write_all(dados)?;
        f.sync_all()?;
    }
    fs::rename(&tmp, destino)?;
    #[cfg(unix)]
    {
        // garante que a troca de nome também foi para o disco
        File::open(dir)?.sync_all()?;
    }
    Ok(())
}

fn eh_json(texto: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(texto).is_ok()
}

fn pasta_backups(arquivo: &Path) -> PathBuf {
    arquivo.parent().unwrap_or(Path::new(".")).join("backups")
}

fn prefixo(arquivo: &Path) -> String {
    let base = arquivo.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "dados".into());
    format!("{base}-")
}

/// Nomes dos backups do arquivo, do mais novo para o mais antigo.
pub fn listar_backups(arquivo: &Path) -> Vec<String> {
    let pre = prefixo(arquivo);
    let mut nomes: Vec<String> = fs::read_dir(pasta_backups(arquivo))
        .map(|it| {
            it.filter_map(|e| e.ok())
                .map(|e| e.file_name().to_string_lossy().into_owned())
                .filter(|n| n.starts_with(&pre) && n.ends_with(".json"))
                .collect()
        })
        .unwrap_or_default();
    nomes.sort();
    nomes.reverse();
    nomes
}

/// Lê um backup pelo nome (só nomes simples, sem caminho).
pub fn ler_backup(arquivo: &Path, nome: &str) -> io::Result<String> {
    let valido = nome.starts_with(&prefixo(arquivo))
        && nome.ends_with(".json")
        && nome.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
        && !nome.contains("..");
    if !valido {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "nome de backup inválido"));
    }
    fs::read_to_string(pasta_backups(arquivo).join(nome))
}

/// Guarda uma cópia do conteúdo atual como backup do dia (`<nome>-AAAA-MM-DD.json`),
/// se ainda não houver uma hoje, e apaga os mais antigos além de [`BACKUPS`].
pub fn backup_diario(arquivo: &Path, conteudo_atual: &[u8], hoje: &str) -> io::Result<()> {
    let dir = pasta_backups(arquivo);
    let alvo = dir.join(format!("{}{hoje}.json", prefixo(arquivo)));
    if !alvo.exists() {
        gravar_atomico(&alvo, conteudo_atual)?;
    }
    for velho in listar_backups(arquivo).into_iter().skip(BACKUPS) {
        let _ = fs::remove_file(dir.join(velho));
    }
    Ok(())
}

/// Grava os dados do app.
///
/// - recusa conteúdo que não seja JSON;
/// - se o arquivo mudou desde `conhecido` (outro programa, Drive, outro computador), devolve
///   [`ErroSalvar::AlteradoFora`], a menos que `forcar` seja verdadeiro;
/// - antes de sobrescrever, guarda o backup do dia; se o arquivo atual estiver danificado,
///   em vez disso o renomeia para `<nome>.danificado-<momento>.json`, para nunca perder nada;
/// - grava de forma atômica e devolve a nova data de modificação.
pub fn salvar(
    arquivo: &Path,
    conteudo: &str,
    conhecido: Option<SystemTime>,
    forcar: bool,
    hoje: &str,
    agora: &str,
) -> Result<Option<SystemTime>, ErroSalvar> {
    if let Err(e) = serde_json::from_str::<serde_json::Value>(conteudo) {
        return Err(ErroSalvar::Invalido(e.to_string()));
    }
    let atual = modificado_em(arquivo);
    if atual.is_some() && atual != conhecido && !forcar {
        return Err(ErroSalvar::AlteradoFora);
    }
    if let Some(texto) = ler(arquivo)? {
        if eh_json(&texto) {
            backup_diario(arquivo, texto.as_bytes(), hoje)?;
        } else {
            let base = arquivo.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
            let destino = arquivo.with_file_name(format!("{base}.danificado-{agora}.json"));
            fs::rename(arquivo, destino)?;
        }
    }
    gravar_atomico(arquivo, conteudo.as_bytes())?;
    Ok(modificado_em(arquivo))
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::Duration;

    static N: AtomicUsize = AtomicUsize::new(0);

    fn pasta() -> PathBuf {
        let p = std::env::temp_dir().join(format!(
            "meu-controle-teste-{}-{}",
            std::process::id(),
            N.fetch_add(1, Ordering::SeqCst)
        ));
        let _ = fs::remove_dir_all(&p);
        fs::create_dir_all(&p).unwrap();
        p
    }

    #[test]
    fn grava_e_le() {
        let a = pasta().join("dados.json");
        assert_eq!(ler(&a).unwrap(), None);
        salvar(&a, r#"{"v":1}"#, None, false, "2026-12-11", "x").unwrap();
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":1}"#);
    }

    #[test]
    fn recusa_json_invalido_e_mantem_o_arquivo() {
        let a = pasta().join("dados.json");
        let m = salvar(&a, r#"{"v":1}"#, None, false, "2026-12-11", "x").unwrap();
        let r = salvar(&a, "{quebrado", m, false, "2026-12-11", "x");
        assert!(matches!(r, Err(ErroSalvar::Invalido(_))));
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":1}"#);
    }

    #[test]
    fn temporario_esquecido_nao_atrapalha() {
        // simula queda de energia depois de criar o .tmp e antes do rename
        let d = pasta();
        let a = d.join("dados.json");
        let m = salvar(&a, r#"{"v":1}"#, None, false, "2026-12-11", "x").unwrap();
        fs::write(d.join(".dados.json.tmp"), b"{\"v\":2, cortado").unwrap();
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":1}"#);
        salvar(&a, r#"{"v":3}"#, m, false, "2026-12-11", "x").unwrap();
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":3}"#);
    }

    #[test]
    fn muitas_gravacoes_seguidas_sempre_deixam_json_inteiro() {
        let a = pasta().join("dados.json");
        let mut m = None;
        for i in 0..200 {
            let conteudo = format!(r#"{{"i":{i},"lista":[{}]}}"#, "1,".repeat(i % 50) + "0");
            m = salvar(&a, &conteudo, m, false, "2026-12-11", "x").unwrap();
            assert!(eh_json(&ler(&a).unwrap().unwrap()));
        }
    }

    #[test]
    fn detecta_alteracao_externa() {
        let a = pasta().join("dados.json");
        let m = salvar(&a, r#"{"v":1}"#, None, false, "2026-12-11", "x").unwrap();
        std::thread::sleep(Duration::from_millis(20));
        fs::write(&a, r#"{"v":"drive"}"#).unwrap();
        assert_eq!(salvar(&a, r#"{"v":2}"#, m, false, "2026-12-11", "x"), Err(ErroSalvar::AlteradoFora));
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":"drive"}"#);
        salvar(&a, r#"{"v":2}"#, m, true, "2026-12-11", "x").unwrap();
        assert_eq!(ler(&a).unwrap().unwrap(), r#"{"v":2}"#);
    }

    #[test]
    fn arquivo_que_apareceu_depois_da_leitura_conta_como_alteracao() {
        let a = pasta().join("dados.json");
        fs::write(&a, r#"{"v":"outro"}"#).unwrap();
        assert_eq!(salvar(&a, r#"{"v":1}"#, None, false, "2026-12-11", "x"), Err(ErroSalvar::AlteradoFora));
    }

    #[test]
    fn um_backup_por_dia_e_mantem_os_ultimos_sete() {
        let a = pasta().join("dados.json");
        let mut m = salvar(&a, r#"{"dia":0}"#, None, false, "2026-12-01", "x").unwrap();
        for d in 1..=10 {
            let hoje = format!("2026-12-{:02}", d);
            m = salvar(&a, &format!(r#"{{"dia":{d},"a":1}}"#), m, false, &hoje, "x").unwrap();
            m = salvar(&a, &format!(r#"{{"dia":{d},"a":2}}"#), m, false, &hoje, "x").unwrap();
        }
        let b = listar_backups(&a);
        assert_eq!(b.len(), BACKUPS);
        assert_eq!(b[0], "dados-2026-12-10.json");
        assert_eq!(b[6], "dados-2026-12-04.json");
        // o backup do dia guarda o estado de antes da primeira gravação daquele dia
        assert_eq!(ler_backup(&a, "dados-2026-12-10.json").unwrap(), r#"{"dia":9,"a":2}"#);
    }

    #[test]
    fn arquivo_danificado_e_guardado_ao_lado_antes_de_gravar() {
        let d = pasta();
        let a = d.join("dados.json");
        fs::write(&a, "{quebrado").unwrap();
        let m = modificado_em(&a);
        salvar(&a, r#"{"v":1}"#, m, false, "2026-12-11", "20261211-100000").unwrap();
        assert_eq!(fs::read_to_string(d.join("dados.danificado-20261211-100000.json")).unwrap(), "{quebrado");
        assert!(listar_backups(&a).is_empty());
    }

    #[test]
    fn nome_de_backup_com_caminho_e_recusado() {
        let a = pasta().join("dados.json");
        assert!(ler_backup(&a, "../segredo.json").is_err());
        assert!(ler_backup(&a, "dados-../../x.json").is_err());
        assert!(ler_backup(&a, "outro-2026-12-10.json").is_err());
    }
}
