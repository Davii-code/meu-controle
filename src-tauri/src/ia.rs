//! Conversa com os provedores de IA: monta o pedido HTTP e lê a resposta de cada um.
//!
//! Não faz rede nem depende do Tauri, para ser testado com `cargo test` usando respostas gravadas
//! (pasta `src/fixtures`). Quem envia o pedido é `lib.rs`, com timeout e limite de tamanho.

use serde_json::{json, Value};

/// Tamanho máximo aceito na resposta de uma IA.
pub const LIMITE_RESPOSTA: usize = 2 * 1024 * 1024;
/// Tamanho máximo do texto enviado (pedido + instruções).
pub const LIMITE_PEDIDO: usize = 64 * 1024;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Provedor {
    Anthropic,
    OpenAi,
    Gemini,
    Ollama,
}

impl Provedor {
    pub fn de(nome: &str) -> Result<Self, String> {
        match nome {
            "anthropic" => Ok(Self::Anthropic),
            "openai" => Ok(Self::OpenAi),
            "gemini" => Ok(Self::Gemini),
            "ollama" => Ok(Self::Ollama),
            _ => Err(format!("provedor desconhecido: {nome}")),
        }
    }

    pub fn nome(self) -> &'static str {
        match self {
            Self::Anthropic => "anthropic",
            Self::OpenAi => "openai",
            Self::Gemini => "gemini",
            Self::Ollama => "ollama",
        }
    }

    /// Modelo usado quando a pessoa não escolhe nenhum.
    pub fn modelo_padrao(self) -> &'static str {
        match self {
            Self::Anthropic => "claude-haiku-5-5",
            Self::OpenAi => "gpt-5-mini",
            Self::Gemini => "gemini-2.5-flash",
            Self::Ollama => "llama3.2",
        }
    }

    pub fn precisa_chave(self) -> bool {
        self != Self::Ollama
    }
}

/// Pedido pronto para enviar.
#[derive(Debug)]
pub struct Pedido {
    pub url: String,
    pub cabecalhos: Vec<(&'static str, String)>,
    pub corpo: Value,
    /// Segundos até desistir. Modelos locais podem demorar mais.
    pub timeout: u64,
}

fn modelo_ok(p: Provedor, m: &str) -> bool {
    let extra: &str = if p == Provedor::Ollama { "._-:/" } else { "._-" };
    !m.is_empty() && m.len() <= 100 && m.chars().all(|c| c.is_ascii_alphanumeric() || extra.contains(c))
}

/// O Ollama só pode ser chamado nesta máquina: `http://localhost`, `127.0.0.1` ou `[::1]`, em qualquer porta.
pub fn url_ollama(url: &str) -> Result<String, String> {
    let u = if url.trim().is_empty() { "http://localhost:11434" } else { url.trim() };
    let resto = u.strip_prefix("http://").ok_or("o endereço do Ollama precisa começar com http://")?;
    let resto = resto.trim_end_matches('/');
    let (host, porta) = if let Some(r) = resto.strip_prefix("[::1]") {
        ("[::1]", r)
    } else {
        match resto.find(':') {
            Some(i) => (&resto[..i], &resto[i..]),
            None => (resto, ""),
        }
    };
    if !["localhost", "127.0.0.1", "[::1]"].contains(&host) {
        return Err("o Ollama só pode ser usado neste computador (localhost)".into());
    }
    if !porta.is_empty() {
        let n = porta.strip_prefix(':').ok_or("endereço do Ollama inválido")?;
        if n.is_empty() || n.len() > 5 || !n.chars().all(|c| c.is_ascii_digit()) {
            return Err("porta do Ollama inválida".into());
        }
    }
    Ok(format!("http://{host}{porta}"))
}

/// Monta o pedido. Os endereços da nuvem são fixos: a interface não consegue mandar a chave para outro lugar.
pub fn pedido(p: Provedor, modelo: &str, url: &str, chave: &str, sistema: &str, texto: &str) -> Result<Pedido, String> {
    let modelo = if modelo.trim().is_empty() { p.modelo_padrao() } else { modelo.trim() };
    if !modelo_ok(p, modelo) {
        return Err("nome de modelo inválido".into());
    }
    if sistema.len() + texto.len() > LIMITE_PEDIDO {
        return Err("pedido grande demais".into());
    }
    if p.precisa_chave() && chave.trim().is_empty() {
        return Err("SEM_CHAVE".into());
    }
    let json_ct = ("content-type", "application/json".to_string());
    Ok(match p {
        Provedor::Anthropic => Pedido {
            url: "https://api.anthropic.com/v1/messages".into(),
            cabecalhos: vec![json_ct, ("x-api-key", chave.into()), ("anthropic-version", "2023-06-01".into())],
            corpo: json!({"model": modelo, "max_tokens": 1200, "system": sistema,
                          "messages": [{"role": "user", "content": texto}]}),
            timeout: 60,
        },
        Provedor::OpenAi => Pedido {
            url: "https://api.openai.com/v1/chat/completions".into(),
            cabecalhos: vec![json_ct, ("authorization", format!("Bearer {chave}"))],
            corpo: json!({"model": modelo, "messages": [{"role": "system", "content": sistema},
                                                        {"role": "user", "content": texto}]}),
            timeout: 60,
        },
        Provedor::Gemini => Pedido {
            url: format!("https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"),
            cabecalhos: vec![json_ct, ("x-goog-api-key", chave.into())],
            corpo: json!({"systemInstruction": {"parts": [{"text": sistema}]},
                          "contents": [{"role": "user", "parts": [{"text": texto}]}]}),
            timeout: 60,
        },
        Provedor::Ollama => Pedido {
            url: format!("{}/api/chat", url_ollama(url)?),
            cabecalhos: vec![json_ct],
            corpo: json!({"model": modelo, "stream": false,
                          "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": texto}]}),
            timeout: 180,
        },
    })
}

fn texto_de(v: &Value) -> Option<String> {
    v.as_str().map(str::to_owned)
}

/// Mensagem de erro que o provedor mandou, sem repetir dados do pedido.
fn erro_de(v: &Value) -> Option<String> {
    v.get("error").and_then(|e| e.get("message").and_then(texto_de).or_else(|| texto_de(e)))
}

/// Lê o texto da resposta de cada provedor. `status` é o código HTTP.
pub fn resposta(p: Provedor, status: u16, corpo: &str) -> Result<String, String> {
    let v: Value = serde_json::from_str(corpo).map_err(|_| format!("resposta inesperada do provedor (HTTP {status})"))?;
    if !(200..300).contains(&status) {
        let msg = erro_de(&v).unwrap_or_else(|| "sem detalhes".into());
        return Err(match status {
            401 | 403 => format!("chave recusada pelo provedor: {msg}"),
            404 => format!("modelo não encontrado: {msg}"),
            429 => format!("limite de uso atingido, tente mais tarde: {msg}"),
            _ => format!("erro do provedor (HTTP {status}): {msg}"),
        });
    }
    let t = match p {
        Provedor::Anthropic => v.get("content").and_then(Value::as_array).map(|a| {
            a.iter().filter_map(|c| c.get("text").and_then(Value::as_str)).collect::<String>()
        }),
        Provedor::OpenAi => v.pointer("/choices/0/message/content").and_then(texto_de),
        Provedor::Gemini => v.pointer("/candidates/0/content/parts").and_then(Value::as_array).map(|a| {
            a.iter().filter_map(|c| c.get("text").and_then(Value::as_str)).collect::<String>()
        }),
        Provedor::Ollama => v.pointer("/message/content").and_then(texto_de),
    };
    match t {
        Some(t) if !t.trim().is_empty() => Ok(t),
        _ => Err("a IA não devolveu texto".into()),
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    const TODOS: [Provedor; 4] = [Provedor::Anthropic, Provedor::OpenAi, Provedor::Gemini, Provedor::Ollama];

    fn fixture(nome: &str) -> &'static str {
        match nome {
            "anthropic" => include_str!("fixtures/anthropic.json"),
            "openai" => include_str!("fixtures/openai.json"),
            "gemini" => include_str!("fixtures/gemini.json"),
            "ollama" => include_str!("fixtures/ollama.json"),
            "anthropic-erro" => include_str!("fixtures/anthropic-erro.json"),
            "openai-erro" => include_str!("fixtures/openai-erro.json"),
            "gemini-erro" => include_str!("fixtures/gemini-erro.json"),
            "ollama-erro" => include_str!("fixtures/ollama-erro.json"),
            _ => unreachable!(),
        }
    }

    #[test]
    fn le_a_resposta_de_cada_provedor() {
        for p in TODOS {
            let t = resposta(p, 200, fixture(p.nome())).unwrap();
            assert!(t.contains("\"acoes\""), "{}: {t}", p.nome());
        }
    }

    #[test]
    fn erros_dos_provedores_viram_mensagem_legivel() {
        let casos = [(Provedor::Anthropic, 401, "chave recusada"), (Provedor::OpenAi, 429, "limite de uso"),
                     (Provedor::Gemini, 400, "HTTP 400"), (Provedor::Ollama, 404, "modelo não encontrado")];
        for (p, st, esperado) in casos {
            let e = resposta(p, st, fixture(&format!("{}-erro", p.nome()))).unwrap_err();
            assert!(e.contains(esperado), "{}: {e}", p.nome());
        }
    }

    #[test]
    fn resposta_que_nao_e_json_ou_vazia_vira_erro() {
        assert!(resposta(Provedor::OpenAi, 200, "<html>").is_err());
        assert!(resposta(Provedor::OpenAi, 502, "Bad gateway").unwrap_err().contains("502"));
        assert!(resposta(Provedor::Anthropic, 200, r#"{"content":[]}"#).is_err());
    }

    #[test]
    fn enderecos_da_nuvem_sao_fixos_e_levam_a_chave_no_cabecalho() {
        let a = pedido(Provedor::Anthropic, "", "http://malicioso", "k1", "s", "t").unwrap();
        assert_eq!(a.url, "https://api.anthropic.com/v1/messages");
        assert!(a.cabecalhos.contains(&("x-api-key", "k1".into())));
        assert_eq!(a.corpo["model"], "claude-haiku-5-5");
        assert!(!a.corpo.to_string().contains("k1"), "a chave nunca vai no corpo");
        let o = pedido(Provedor::OpenAi, "gpt-5", "", "k2", "s", "t").unwrap();
        assert_eq!(o.url, "https://api.openai.com/v1/chat/completions");
        assert!(o.cabecalhos.contains(&("authorization", "Bearer k2".into())));
        let g = pedido(Provedor::Gemini, "gemini-2.5-pro", "", "k3", "s", "t").unwrap();
        assert_eq!(g.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent");
    }

    #[test]
    fn modelo_com_caracteres_estranhos_e_recusado() {
        assert!(pedido(Provedor::Gemini, "x/../../outra", "", "k", "s", "t").is_err());
        assert!(pedido(Provedor::Gemini, "m:streamGenerateContent?a=", "", "k", "s", "t").is_err());
        assert!(pedido(Provedor::Ollama, "qwen3:8b", "", "", "s", "t").is_ok());
    }

    #[test]
    fn sem_chave_nao_monta_pedido_para_a_nuvem() {
        assert_eq!(pedido(Provedor::OpenAi, "", "", " ", "s", "t").unwrap_err(), "SEM_CHAVE");
    }

    #[test]
    fn ollama_so_neste_computador() {
        assert_eq!(url_ollama("").unwrap(), "http://localhost:11434");
        assert_eq!(url_ollama("http://127.0.0.1:8080/").unwrap(), "http://127.0.0.1:8080");
        assert_eq!(url_ollama("http://[::1]:11434").unwrap(), "http://[::1]:11434");
        for ruim in ["https://localhost:11434", "http://exemplo.com", "http://localhost.exemplo.com",
                     "http://localhost:11434@exemplo.com", "http://localhost:abc", "ftp://localhost"] {
            assert!(url_ollama(ruim).is_err(), "{ruim}");
        }
    }

    #[test]
    fn pedido_grande_demais_e_recusado() {
        let grande = "x".repeat(LIMITE_PEDIDO + 1);
        assert!(pedido(Provedor::Ollama, "", "", "", "s", &grande).is_err());
    }
}
