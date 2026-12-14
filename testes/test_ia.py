"""Fase 2 — IA no app instalado: chave no cofre do sistema, chamada pelo núcleo e validação da resposta."""
import json

from conftest import KEY_IA, estado


def _conectar(a, prov="openai", chave="sk-teste-123"):
    a.ir("assistente")
    a.page.check(f"[name=prov][value={prov}]")
    if chave:
        a.page.fill("#iaKey", chave)
    a.page.click("#iaSalvar")
    a.page.wait_for_function("document.getElementById('iaSt').textContent.startsWith('Conectada')")


def _pedir(a, texto="gastei 45 no ifood ontem"):
    a.page.fill("#iaCmd", texto)
    a.page.click("#iaEnviar")
    a.page.wait_for_function("!document.querySelector('#iaOut .out').textContent.includes('Pensando')")
    return a.page.inner_text("#iaOut")


def _resposta(acoes, resposta="Ok."):
    return json.dumps({"resposta": resposta, "acoes": acoes})


def test_chave_vai_para_o_cofre_e_nao_fica_no_navegador(app_tauri):
    a = app_tauri(estado())
    _conectar(a)
    assert a.mock()["chaves"] == {"openai": "sk-teste-123"}
    guardado = a.page.evaluate(f"localStorage.getItem('{KEY_IA}')")
    assert "sk-teste" not in guardado and json.loads(guardado)["prov"] == "openai"
    assert a.page.input_value("#iaKey") == ""


def test_chave_antiga_do_navegador_e_migrada_para_o_cofre(app_tauri):
    a = app_tauri(estado())
    a.page.evaluate(f"localStorage.setItem('{KEY_IA}', JSON.stringify({{prov:'anthropic',model:'',key:'sk-ant-velha',url:''}}))")
    a.page.reload()
    a.page.wait_for_function("window.__MOCK.chaves.anthropic==='sk-ant-velha'")
    assert "sk-ant-velha" not in a.page.evaluate(f"localStorage.getItem('{KEY_IA}')")


def test_chamada_passa_pelo_nucleo_sem_chave_na_interface(app_tauri):
    a = app_tauri(estado(), iaResposta=_resposta([{"tipo": "lancamento", "descricao": "iFood", "valor": 45,
                                                   "mov": "despesa", "categoria": "Alimentação", "data": "2026-12-10"}]))
    _conectar(a)
    out = _pedir(a)
    assert "iFood" in out
    pedido = a.mock()["iaPedidos"][-1]
    assert pedido["prov"] == "openai" and pedido["modelo"] == "gpt-5-mini"
    assert "chave" not in pedido and "sk-teste" not in json.dumps(pedido)
    a.page.click("#iaAplicar")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo] && window.__MOCK.disco[window.__MOCK.arquivo].includes('iFood')")
    l = [x for x in a.disco()["lancamentos"] if x["descricao"] == "iFood"][0]
    assert (l["valor"], l["tipo"], l["data"], l["categoria"]) == (45, "despesa", "2026-12-10", "Alimentação")


def test_acoes_malformadas_sao_descartadas(app_tauri):
    acoes = [
        {"tipo": "lancamento", "descricao": "Válido", "valor": "12,50", "mov": "receita", "categoria": "Inventada", "data": "2026-02-31"},
        {"tipo": "lancamento", "descricao": "", "valor": 10},             # sem descrição
        {"tipo": "lancamento", "descricao": "Zero", "valor": 0},           # valor zero
        {"tipo": "tarefa", "titulo": "Ligar", "prioridade": "urgente", "prazo": "amanhã"},
        {"tipo": "habito", "nome": "Alongar", "periodo": "madrugada", "dias": [9, -1, "x"]},
        {"tipo": "apagar_tudo"},                                           # tipo desconhecido
        "texto solto",
    ]
    a = app_tauri(estado(), iaResposta=_resposta(acoes))
    _conectar(a)
    out = _pedir(a)
    assert "4 sugestão(ões) incompleta(s)" in out
    assert a.page.locator("#iaOut [data-p]").count() == 3
    a.page.click("#iaAplicar")
    a.page.wait_for_function("JSON.parse(window.__MOCK.disco[window.__MOCK.arquivo]||'{}').tarefas?.length===1")
    d = a.disco()
    l = d["lancamentos"][0]
    assert (l["valor"], l["tipo"], l["categoria"], l["data"]) == (12.5, "receita", "Outros", "2026-12-11")
    assert (d["tarefas"][0]["prioridade"], d["tarefas"][0]["prazo"]) == ("normal", "")
    assert (d["rotina"][0]["periodo"], d["rotina"][0]["dias"]) == ("manha", [0, 1, 2, 3, 4, 5, 6])


def test_no_maximo_dez_acoes(app_tauri):
    acoes = [{"tipo": "tarefa", "titulo": f"T{i}"} for i in range(15)]
    a = app_tauri(estado(), iaResposta=_resposta(acoes))
    _conectar(a)
    _pedir(a)
    assert a.page.locator("#iaOut [data-p]").count() == 10


def test_resposta_que_nao_e_json_mostra_erro_amigavel_e_nada_muda(app_tauri):
    a = app_tauri(estado(), iaResposta="Claro! Vou anotar isso para você.")
    _conectar(a)
    out = _pedir(a)
    assert "formato inesperado" in out and "Nada foi aplicado" in out
    assert a.page.locator("#iaAplicar").count() == 0


def test_sem_chave_no_cofre_avisa(app_tauri):
    a = app_tauri(estado())
    a.page.evaluate(f"localStorage.setItem('{KEY_IA}', JSON.stringify({{prov:'gemini',model:'',url:''}}))")
    a.page.reload()
    a.page.wait_for_function("window.__MOCK.chamadas.includes('carregar')")
    a.ir("assistente")
    out = _pedir(a)
    assert "falta a chave de API" in out


def test_erro_do_provedor_aparece(app_tauri):
    a = app_tauri(estado(), iaErro="chave recusada pelo provedor: invalid x-api-key")
    _conectar(a, prov="anthropic")
    assert "chave recusada" in _pedir(a)


def test_desconectar_apaga_as_chaves_do_cofre(app_tauri):
    a = app_tauri(estado())
    _conectar(a)
    a.page.click("#iaDesl")
    a.page.wait_for_function("Object.keys(window.__MOCK.chaves).length===0")
    assert a.page.inner_text("#iaSt") == "Desligada"


def test_ollama_nao_pede_chave_e_sugere_modelos(app_tauri):
    a = app_tauri(estado())
    _conectar(a, prov="ollama", chave=None)
    opcoes = a.page.eval_on_selector_all("#iaModelos option", "o=>o.map(x=>x.value)")
    assert "llama3.2" in opcoes
    _pedir(a)
    assert a.mock()["iaPedidos"][-1]["prov"] == "ollama"


def test_passos_da_ia_sao_validados(app_tauri):
    resp = json.dumps({"passos": ["  Separar documentos ", "", 42, {"x": 1}, "Ligar para o banco"]})
    a = app_tauri(estado(tarefas=[]), iaResposta=resp)
    _conectar(a)
    a.ir("tarefas")
    a.page.click("#qMais")
    a.page.fill("#tdTit", "Fazer imposto")
    a.page.click("#tdIA")
    a.page.wait_for_function("document.querySelectorAll('#tdSubs .sub').length>0")
    passos = a.page.eval_on_selector_all("#tdSubs input[type=text]", "o=>o.map(x=>x.value)")
    assert passos == ["Separar documentos", "42", "Ligar para o banco"]
