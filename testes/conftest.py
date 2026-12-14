"""Infraestrutura dos testes do Meu Controle (pytest + Playwright).

Cada teste recebe um navegador novo com:
- data fixa em 11/12/2026 10:00 (America/Sao_Paulo), para prazos e meses darem sempre o mesmo resultado;
- estado inicial montado pelo próprio teste (fábricas abaixo), sem depender dos dados de exemplo do app;
- verificação automática, ao final, de que nenhum erro de JavaScript aconteceu.
"""
import base64
import datetime as dt
import json
import pathlib

import pytest
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
URL = (RAIZ / "app" / "index.html").as_uri()
OFX = RAIZ / "exemplos" / "extrato-exemplo.ofx"
KEY = "meu-controle.v1"
KEY_IA = "meu-controle.ia"
FUSO = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime(2026, 12, 11, 10, 0, 0, tzinfo=FUSO)  # sexta-feira
HOJE = "2026-12-11"
FOTO_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAT0lEQVR42u3OMQEAAAgDoJnc6BpjDyRgdlJ7lICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgMAvC2gDvwHf6c0gAAAAAElFTkSuQmCC"
)


# ---------- fábricas de dados ----------
_seq = iter(range(1, 10**9))


def _id(prefixo):
    return f"{prefixo}{next(_seq)}"


def lanc(descricao, valor, data="2026-12-10", categoria="Outros", tipo="despesa", **extra):
    return {"id": _id("l"), "data": data, "descricao": descricao, "categoria": categoria,
            "tipo": tipo, "valor": valor, **extra}


def tarefa(titulo, **extra):
    base = {"id": _id("t"), "titulo": titulo, "notas": "", "lista": "Pessoal", "prazo": "",
            "prioridade": "normal", "recorrencia": "", "sub": [], "feito": False, "feitoEm": ""}
    return {**base, **extra}


def habito(nome, **extra):
    base = {"id": _id("h"), "nome": nome, "periodo": "manha", "dias": [0, 1, 2, 3, 4, 5, 6], "feitos": []}
    return {**base, **extra}


def meta(nome, alvo, atual=0, **extra):
    return {"id": _id("m"), "nome": nome, "alvo": alvo, "atual": atual, **extra}


def estado(lancamentos=(), tarefas=(), rotina=(), metas=(), **config):
    cfg = {
        "nome": "", "moeda": "BRL",
        "categorias": ["Salário", "Moradia", "Alimentação", "Transporte", "Lazer", "Saúde", "Outros"],
        "listas": ["Pessoal", "Trabalho", "Casa"],
        "regras": [{"p": "uber", "c": "Transporte"}, {"p": "ifood", "c": "Alimentação"}],
        "auto": {"cat": False, "sub": True, "rot": True},
        "tema": {"app": "Meu Controle", "cor": "#6d4aff", "modo": "", "foto": ""},
    }
    cfg.update(config)
    return {"versao": 2, "config": cfg, "lancamentos": list(lancamentos), "tarefas": list(tarefas),
            "rotina": list(rotina), "metas": list(metas)}


# ---------- app ----------
class App:
    def __init__(self, page, tmp):
        self.page = page
        self.tmp = tmp
        self.erros = []
        self.requisicoes = []
        page.on("pageerror", lambda e: self.erros.append(str(e)))
        page.on("request", lambda r: self.requisicoes.append(r.url))

    def abrir(self, dados=None):
        """Abre o app. Com `dados`, grava o estado no localStorage antes de carregar."""
        self.page.goto(URL)
        if dados is not None:
            self.page.evaluate("([k,v])=>localStorage.setItem(k,v)", [KEY, json.dumps(dados)])
            self.page.reload()
        self.page.wait_for_selector("#kSaldo", state="attached")
        return self

    def S(self):
        return self.page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')||'null')")

    def ir(self, vista):
        self.page.evaluate(f"location.hash='#{vista}'")
        self.page.wait_for_function(f"document.getElementById('v-{vista}').classList.contains('on')")

    def msg(self):
        return self.page.inner_text("#tMsg")

    def arquivo(self, nome, conteudo):
        p = self.tmp / nome
        if isinstance(conteudo, bytes):
            p.write_bytes(conteudo)
        elif isinstance(conteudo, (dict, list)):
            p.write_text(json.dumps(conteudo), encoding="utf-8")
        else:
            p.write_text(conteudo, encoding="utf-8")
        return p

    def importar(self, caminho, campo="#imp"):
        """Importa um arquivo e espera o app gravar o resultado."""
        # esconde o aviso anterior e espera o aviso da importação (sucesso ou erro)
        self.page.evaluate("document.getElementById('toast').hidden=true")
        self.page.set_input_files(campo, str(caminho))
        self.page.wait_for_function("!document.getElementById('toast').hidden")

    def novo_lancamento(self, descricao, valor):
        self.ir("lancamentos")
        n = len(self.S()["lancamentos"])
        self.page.fill("#lDesc", descricao)
        self.page.fill("#lVal", valor)
        self.page.click("#lBtn")
        self.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).lancamentos.length>{n}")

    def baixar(self, botao):
        """Clica no botão de exportar e devolve o arquivo salvo com o nome sugerido pelo app."""
        with self.page.expect_download() as d:
            self.page.click(botao)
        destino = self.tmp / d.value.suggested_filename
        d.value.save_as(destino)
        return destino


@pytest.fixture(scope="session")
def navegador():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def _contexto(navegador, **kw):
    ctx = navegador.new_context(accept_downloads=True, timezone_id="America/Sao_Paulo", locale="pt-BR", **kw)
    return ctx


@pytest.fixture
def app(navegador, tmp_path):
    ctx = _contexto(navegador, viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.clock.set_fixed_time(AGORA)
    a = App(page, tmp_path)
    yield a
    erros = list(a.erros)
    ctx.close()
    assert not erros, f"erros de JavaScript: {erros[:3]}"


@pytest.fixture
def app_celular(navegador, tmp_path):
    ctx = _contexto(navegador, viewport={"width": 360, "height": 780})
    page = ctx.new_page()
    page.clock.set_fixed_time(AGORA)
    a = App(page, tmp_path)
    yield a
    ctx.close()


# ---------- app instalado (Tauri) simulado ----------
# Imita o núcleo Rust em memória: um "disco" com arquivos, data de modificação, backups e o seletor de arquivos.
# Assim os testes cobrem toda a parte do app que conversa com o núcleo, sem precisar compilar o Tauri.
MOCK_TAURI = r"""
(() => {
  const M = window.__MOCK = Object.assign({
    arquivo: 'C:/Users/teste/AppData/Roaming/MeuControle/dados.json',
    disco: {}, mtime: {}, conhecido: undefined, backups: {}, escolher: null,
    atraso: 0, emAndamento: 0, maxSimultaneas: 0, chamadas: [],
    senha: null, desbloqueado: false, chaves: {}, iaPedidos: [], iaResposta: '{"resposta":"Ok.","acoes":[]}', iaErro: null,
    registro: [], feedback: 0,
  }, JSON.parse(%s));
  const protegido = () => !!M.senha;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const cmds = {
    carregar() {
      M.conhecido = M.mtime[M.arquivo];
      if (protegido() && !M.desbloqueado) return { conteudo: null, caminho: M.arquivo, bloqueado: true, protegido: true };
      return { conteudo: M.disco[M.arquivo] ?? null, caminho: M.arquivo, bloqueado: false, protegido: protegido() };
    },
    desbloquear({ senha }) {
      if (senha !== M.senha) throw 'SENHA_ERRADA';
      M.desbloqueado = true; M.conhecido = M.mtime[M.arquivo];
      return { conteudo: M.disco[M.arquivo], caminho: M.arquivo, bloqueado: false, protegido: true };
    },
    definir_senha({ senha, conteudo }) {
      JSON.parse(conteudo);
      M.senha = senha; M.desbloqueado = !!senha;
      M.disco[M.arquivo] = conteudo; M.mtime[M.arquivo] = (M.mtime[M.arquivo] || 0) + 1; M.conhecido = M.mtime[M.arquivo];
      return { caminho: M.arquivo, protegido: protegido() };
    },
    async salvar({ conteudo, forcar }) {
      M.emAndamento++; M.maxSimultaneas = Math.max(M.maxSimultaneas, M.emAndamento);
      try {
        await espera(M.atraso);
        JSON.parse(conteudo);
        if (M.arquivo in M.disco && !forcar && M.mtime[M.arquivo] !== M.conhecido) throw 'ALTERADO_FORA';
        M.disco[M.arquivo] = conteudo; M.mtime[M.arquivo] = (M.mtime[M.arquivo] || 0) + 1; M.conhecido = M.mtime[M.arquivo];
        return { caminho: M.arquivo, protegido: protegido() };
      } finally { M.emAndamento--; }
    },
    alterado_fora() { return M.arquivo in M.disco && M.mtime[M.arquivo] !== M.conhecido; },
    escolher_arquivo() { return M.escolher; },
    ler_arquivo({ caminho }) { if (!(caminho in M.disco)) throw 'arquivo não encontrado'; return M.disco[caminho]; },
    usar_arquivo({ caminho }) { M.arquivo = caminho; M.conhecido = M.mtime[caminho]; return { caminho }; },
    mover_para({ caminho, conteudo }) { M.disco[caminho] = conteudo; M.mtime[caminho] = 1; M.arquivo = caminho; M.conhecido = 1; return { caminho }; },
    gravar_texto({ caminho, conteudo }) { M.disco[caminho] = conteudo; return null; },
    listar_backups() { return Object.keys(M.backups).sort().reverse(); },
    ler_backup({ nome, senha }) {
      const b = M.backups[nome];
      if (M.backupSenha && M.backupSenha[nome]) { if (senha === M.backupSenha[nome]) return b; throw senha ? 'SENHA_ERRADA' : 'BACKUP_PROTEGIDO'; }
      return b;
    },
    ia_salvar_chave({ prov, chave }) { M.chaves[prov] = chave; return null; },
    ia_tem_chave({ prov }) { return !!M.chaves[prov]; },
    ia_apagar_chave({ prov }) { delete M.chaves[prov]; return null; },
    ia_chamar(a) {
      M.iaPedidos.push(a);
      if (a.prov !== 'ollama' && !M.chaves[a.prov]) throw 'SEM_CHAVE';
      if (M.iaErro) throw M.iaErro;
      return M.iaResposta;
    },
    registrar({ nivel, mensagem }) { M.registro.push(`[${nivel}] ${mensagem}`); return null; },
    ler_registro() { return M.registro.join('\n'); },
    versao() { return '0.9.0'; },
    abrir_feedback() { M.feedback++; return null; },
  };
  window.__TAURI__ = { core: { invoke: async (cmd, args) => { M.chamadas.push(cmd); return cmds[cmd](args || {}); } } };
})();
"""


class AppTauri(App):
    def mock(self, expr="__MOCK"):
        return self.page.evaluate(f"JSON.parse(JSON.stringify(window.{expr}))")

    def disco(self):
        m = self.mock()
        return json.loads(m["disco"][m["arquivo"]]) if m["arquivo"] in m["disco"] else None


@pytest.fixture
def app_tauri(navegador, tmp_path):
    """Fábrica: app_tauri(disco={...}, backups={...}, ...) abre o app como se fosse o instalado."""
    criados = []

    def abrir(dados=None, **mock):
        ctx = _contexto(navegador, viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        page.clock.set_fixed_time(AGORA)
        cfg = dict(mock)
        arquivo = cfg.setdefault("arquivo", "C:/Users/teste/AppData/Roaming/MeuControle/dados.json")
        if dados is not None:
            cfg.setdefault("disco", {})[arquivo] = dados if isinstance(dados, str) else json.dumps(dados)
            cfg.setdefault("mtime", {})[arquivo] = 1
        cfg["backups"] = {k: (v if isinstance(v, str) else json.dumps(v)) for k, v in cfg.get("backups", {}).items()}
        page.add_init_script(MOCK_TAURI % json.dumps(json.dumps(cfg)))
        a = AppTauri(page, tmp_path)
        criados.append((ctx, a))
        page.goto(URL)
        page.wait_for_selector("#kSaldo", state="attached")
        page.wait_for_function("window.__MOCK.chamadas.includes('carregar')")
        page.wait_for_timeout(50)
        return a

    yield abrir
    erros = [e for _, a in criados for e in a.erros]
    for ctx, _ in criados:
        ctx.close()
    assert not erros, f"erros de JavaScript: {erros[:3]}"
