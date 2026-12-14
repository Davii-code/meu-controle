//! Registro local de erros, para a pessoa exportar e mandar junto com o feedback do beta.
//!
//! Nada sai do computador sozinho (telemetria zero). Só entram mensagens de erro curtas:
//! nunca o conteúdo do arquivo de dados nem chaves de API.

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

/// Tamanho a partir do qual o registro atual vira `.1` e recomeça.
pub const TAMANHO_MAX: u64 = 512 * 1024;
const MSG_MAX: usize = 500;

pub fn atual(pasta: &Path) -> PathBuf {
    pasta.join("meu-controle.log")
}

fn anterior(pasta: &Path) -> PathBuf {
    pasta.join("meu-controle.log.1")
}

/// Uma linha por evento: quebras de linha viram espaço e o texto é cortado em 500 caracteres.
pub fn linha(quando: &str, nivel: &str, msg: &str) -> String {
    let nivel: String = nivel.chars().filter(|c| c.is_ascii_alphabetic()).take(10).collect();
    let msg: String = msg.chars().map(|c| if c.is_control() { ' ' } else { c }).take(MSG_MAX).collect();
    format!("{quando} [{}] {}\n", if nivel.is_empty() { "info" } else { &nivel }, msg.trim())
}

pub fn registrar(pasta: &Path, quando: &str, nivel: &str, msg: &str) -> io::Result<()> {
    fs::create_dir_all(pasta)?;
    let arq = atual(pasta);
    if fs::metadata(&arq).map(|m| m.len() >= TAMANHO_MAX).unwrap_or(false) {
        fs::rename(&arq, anterior(pasta))?;
    }
    OpenOptions::new().create(true).append(true).open(arq)?.write_all(linha(quando, nivel, msg).as_bytes())
}

/// Registro completo (o anterior e o atual), do mais antigo para o mais novo.
pub fn ler(pasta: &Path) -> String {
    let mut t = fs::read_to_string(anterior(pasta)).unwrap_or_default();
    t.push_str(&fs::read_to_string(atual(pasta)).unwrap_or_default());
    t
}

#[cfg(test)]
mod testes {
    use super::*;

    fn pasta(nome: &str) -> PathBuf {
        let p = std::env::temp_dir().join(format!("meu-controle-registro-{nome}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&p);
        p
    }

    #[test]
    fn linha_limpa_e_curta() {
        let l = linha("2026-12-11 10:00:00", "erro<script>", &format!("a\nb\r{}", "x".repeat(900)));
        assert!(l.starts_with("2026-12-11 10:00:00 [erroscript] a b"));
        assert_eq!(l.matches('\n').count(), 1);
        assert!(l.len() < 600);
    }

    #[test]
    fn grava_e_le_em_ordem() {
        let p = pasta("ordem");
        registrar(&p, "t1", "info", "primeiro").unwrap();
        registrar(&p, "t2", "erro", "segundo").unwrap();
        let t = ler(&p);
        assert!(t.find("primeiro").unwrap() < t.find("segundo").unwrap());
    }

    #[test]
    fn roda_quando_fica_grande() {
        let p = pasta("roda");
        let grande = "y".repeat(400);
        for i in 0..2000 {
            registrar(&p, &format!("t{i}"), "info", &grande).unwrap();
        }
        assert!(fs::metadata(atual(&p)).unwrap().len() <= TAMANHO_MAX + 600);
        assert!(anterior(&p).exists());
        assert!(ler(&p).contains("t1999"));
    }
}
