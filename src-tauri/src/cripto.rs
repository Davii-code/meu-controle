//! Senha no arquivo de dados: AES-256-GCM com chave derivada da senha por Argon2id.
//!
//! O arquivo protegido continua sendo JSON (um "envelope"), então a gravação segura, os backups
//! e a detecção de alteração externa funcionam igual. Sem a senha não há como recuperar os dados.

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::{Algorithm, Argon2, Params, Version};
use base64::engine::general_purpose::STANDARD as B64;
use base64::Engine;
use serde_json::{json, Value};
use zeroize::Zeroizing;

pub const FORMATO: &str = "meu-controle-protegido";
pub const SENHA_MINIMA: usize = 8;
/// Custo do Argon2id (recomendação mínima da OWASP: 19 MiB, 2 passadas).
const MEMORIA_KIB: u32 = 19 * 1024;
const PASSADAS: u32 = 2;
const PARALELO: u32 = 1;
/// Dado associado: amarra o conteúdo cifrado a este formato e versão.
const AAD: &[u8] = b"meu-controle-protegido:1";

/// Chave derivada de uma senha para um sal específico. É apagada da memória ao sair de uso.
pub struct Chave {
    chave: Zeroizing<[u8; 32]>,
    sal: [u8; 16],
    m: u32,
    t: u32,
    p: u32,
}

/// Nunca mostra a chave: só os parâmetros (útil em mensagens de teste e erro).
impl std::fmt::Debug for Chave {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Chave {{ m: {}, t: {}, p: {}, .. }}", self.m, self.t, self.p)
    }
}

fn aleatorio<const N: usize>() -> Result<[u8; N], String> {
    let mut b = [0u8; N];
    getrandom::getrandom(&mut b).map_err(|e| format!("sem fonte de números aleatórios: {e}"))?;
    Ok(b)
}

fn derivar(senha: &str, sal: [u8; 16], m: u32, t: u32, p: u32) -> Result<Chave, String> {
    // limites para um envelope adulterado não travar o app pedindo memória absurda
    if !(8 * 1024..=1024 * 1024).contains(&m) || !(1..=10).contains(&t) || !(1..=8).contains(&p) {
        return Err("parâmetros de proteção inválidos no arquivo".into());
    }
    let params = Params::new(m, t, p, Some(32)).map_err(|e| e.to_string())?;
    let mut chave = Zeroizing::new([0u8; 32]);
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(senha.as_bytes(), &sal, &mut chave[..])
        .map_err(|e| e.to_string())?;
    Ok(Chave { chave, sal, m, t, p })
}

/// Chave nova (sal novo) para proteger um arquivo com `senha`.
pub fn nova_chave(senha: &str) -> Result<Chave, String> {
    if senha.chars().count() < SENHA_MINIMA {
        return Err(format!("a senha precisa ter pelo menos {SENHA_MINIMA} caracteres"));
    }
    derivar(senha, aleatorio()?, MEMORIA_KIB, PASSADAS, PARALELO)
}

/// O texto é um arquivo protegido por senha?
pub fn eh_protegido(texto: &str) -> bool {
    serde_json::from_str::<Value>(texto).ok().and_then(|v| v.get("formato").and_then(Value::as_str).map(|f| f == FORMATO)).unwrap_or(false)
}

fn campo(v: &Value, ponteiro: &str) -> Result<Vec<u8>, String> {
    let s = v.pointer(ponteiro).and_then(Value::as_str).ok_or("arquivo protegido incompleto")?;
    B64.decode(s).map_err(|_| "arquivo protegido danificado".to_string())
}

fn numero(v: &Value, ponteiro: &str) -> Result<u32, String> {
    v.pointer(ponteiro).and_then(Value::as_u64).and_then(|n| u32::try_from(n).ok()).ok_or_else(|| "arquivo protegido incompleto".into())
}

/// Cifra `texto` com a chave. Cada gravação usa um nonce novo.
pub fn cifrar(chave: &Chave, texto: &str) -> Result<String, String> {
    let nonce: [u8; 12] = aleatorio()?;
    let cifra = Aes256Gcm::new_from_slice(&chave.chave[..]).map_err(|e| e.to_string())?;
    let dados = cifra
        .encrypt(Nonce::from_slice(&nonce), Payload { msg: texto.as_bytes(), aad: AAD })
        .map_err(|_| "falha ao proteger os dados".to_string())?;
    Ok(json!({
        "formato": FORMATO,
        "versao": 1,
        "kdf": {"alg": "argon2id", "m": chave.m, "t": chave.t, "p": chave.p, "sal": B64.encode(chave.sal)},
        "nonce": B64.encode(nonce),
        "dados": B64.encode(dados),
    })
    .to_string())
}

/// Esta chave serve para este envelope (mesmo sal e parâmetros)?
pub fn mesma_chave(chave: &Chave, envelope: &str) -> bool {
    let Ok(v) = serde_json::from_str::<Value>(envelope) else { return false };
    campo(&v, "/kdf/sal").map(|s| s == chave.sal).unwrap_or(false)
        && numero(&v, "/kdf/m").ok() == Some(chave.m)
        && numero(&v, "/kdf/t").ok() == Some(chave.t)
        && numero(&v, "/kdf/p").ok() == Some(chave.p)
}

/// Decifra com uma chave já derivada.
pub fn decifrar(chave: &Chave, envelope: &str) -> Result<String, String> {
    let v: Value = serde_json::from_str(envelope).map_err(|_| "arquivo protegido danificado".to_string())?;
    let nonce = campo(&v, "/nonce")?;
    if nonce.len() != 12 {
        return Err("arquivo protegido danificado".into());
    }
    let dados = campo(&v, "/dados")?;
    let cifra = Aes256Gcm::new_from_slice(&chave.chave[..]).map_err(|e| e.to_string())?;
    let texto = cifra
        .decrypt(Nonce::from_slice(&nonce), Payload { msg: &dados, aad: AAD })
        .map_err(|_| "SENHA_ERRADA".to_string())?;
    String::from_utf8(texto).map_err(|_| "arquivo protegido danificado".into())
}

/// Deriva a chave do envelope com `senha` e decifra. Devolve a chave (para continuar gravando) e o texto.
pub fn abrir(senha: &str, envelope: &str) -> Result<(Chave, String), String> {
    let v: Value = serde_json::from_str(envelope).map_err(|_| "arquivo protegido danificado".to_string())?;
    if v.pointer("/kdf/alg").and_then(Value::as_str) != Some("argon2id") {
        return Err("formato de proteção desconhecido".into());
    }
    let sal: [u8; 16] = campo(&v, "/kdf/sal")?.try_into().map_err(|_| "arquivo protegido danificado".to_string())?;
    let chave = derivar(senha, sal, numero(&v, "/kdf/m")?, numero(&v, "/kdf/t")?, numero(&v, "/kdf/p")?)?;
    let texto = decifrar(&chave, envelope)?;
    Ok((chave, texto))
}

#[cfg(test)]
mod testes {
    use super::*;

    const DADOS: &str = r#"{"versao":2,"lancamentos":[{"descricao":"Salário","valor":4800}]}"#;

    #[test]
    fn cifra_e_decifra_com_a_mesma_senha() {
        let c = nova_chave("senha forte 123").unwrap();
        let env = cifrar(&c, DADOS).unwrap();
        assert!(eh_protegido(&env));
        assert!(!env.contains("Salário") && !env.contains("4800"), "nada legível no arquivo");
        assert_eq!(decifrar(&c, &env).unwrap(), DADOS);
        let (c2, t) = abrir("senha forte 123", &env).unwrap();
        assert_eq!(t, DADOS);
        assert!(mesma_chave(&c2, &env));
    }

    #[test]
    fn senha_errada_nao_abre() {
        let env = cifrar(&nova_chave("senha forte 123").unwrap(), DADOS).unwrap();
        assert_eq!(abrir("senha forte 124", &env).err().unwrap(), "SENHA_ERRADA");
    }

    #[test]
    fn conteudo_adulterado_e_recusado() {
        let env = cifrar(&nova_chave("senha forte 123").unwrap(), DADOS).unwrap();
        let mut v: Value = serde_json::from_str(&env).unwrap();
        let mut d = B64.decode(v["dados"].as_str().unwrap()).unwrap();
        d[0] ^= 1;
        v["dados"] = json!(B64.encode(d));
        assert!(abrir("senha forte 123", &v.to_string()).is_err());
    }

    #[test]
    fn cada_gravacao_usa_nonce_novo() {
        let c = nova_chave("senha forte 123").unwrap();
        assert_ne!(cifrar(&c, DADOS).unwrap(), cifrar(&c, DADOS).unwrap());
    }

    #[test]
    fn senha_curta_e_recusada() {
        assert!(nova_chave("1234567").is_err());
    }

    #[test]
    fn parametros_absurdos_no_arquivo_sao_recusados() {
        let env = cifrar(&nova_chave("senha forte 123").unwrap(), DADOS).unwrap();
        let mut v: Value = serde_json::from_str(&env).unwrap();
        v["kdf"]["m"] = json!(4_000_000_000u64);
        assert!(abrir("senha forte 123", &v.to_string()).unwrap_err().contains("parâmetros"));
    }

    #[test]
    fn json_comum_nao_e_protegido() {
        assert!(!eh_protegido(DADOS));
        assert!(!eh_protegido("isto não é json"));
    }
}
