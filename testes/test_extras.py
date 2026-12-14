"""Fase 4 — despesas fixas, orçamento por categoria, tabela paginada e acessibilidade. Data fixa: 11/12/2026."""
from conftest import KEY, estado, lanc


def fixa(descricao, valor, dia, **extra):
    base = {"id": f"f-{descricao}", "descricao": descricao, "categoria": "Moradia", "tipo": "despesa",
            "valor": valor, "dia": dia, "inicio": "2026-12", "gerado": "", "ativa": True}
    return {**base, **extra}


def _com_fixas(fixas, **kw):
    e = estado(**kw)
    e["fixas"] = fixas
    return e


# ---------- fixas ----------
def test_fixa_entra_nos_meses_que_faltam_ate_hoje(app):
    app.abrir(_com_fixas([fixa("Aluguel", 1450, 5, inicio="2026-10"), fixa("Academia", 99, 20)]))
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).lancamentos.length===3")
    S = app.S()
    assert sorted(l["data"] for l in S["lancamentos"]) == ["2026-10-05", "2026-11-05", "2026-12-05"]
    assert all(l["fixa"] == "f-Aluguel" for l in S["lancamentos"])
    assert {f["id"]: f["gerado"] for f in S["fixas"]} == {"f-Aluguel": "2026-12", "f-Academia": ""}


def test_fixa_nao_duplica_ao_reabrir(app):
    app.abrir(_com_fixas([fixa("Aluguel", 1450, 5, inicio="2026-11")]))
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).lancamentos.length===2")
    app.page.reload()
    app.page.wait_for_selector("#kSaldo", state="attached")
    assert len(app.S()["lancamentos"]) == 2


def test_fixa_dia_31_usa_o_ultimo_dia_do_mes(app):
    app.abrir(_com_fixas([fixa("Cartão", 300, 31, inicio="2026-11")]))
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).lancamentos.length===1")
    assert app.S()["lancamentos"][0]["data"] == "2026-11-30"


def test_cadastrar_fixa_pela_tela(app):
    app.abrir(estado())
    app.ir("lancamentos")
    app.page.select_option("#fxTipo", "receita")
    app.page.fill("#fxDesc", "Salário")
    app.page.select_option("#fxCat", "Salário")
    app.page.fill("#fxDia", "5")
    app.page.fill("#fxVal", "4.800,00")
    app.page.click("#fF button.pri")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).fixas.length===1")
    S = app.S()
    assert (S["fixas"][0]["valor"], S["fixas"][0]["tipo"]) == (4800, "receita")
    assert [(l["data"], l["valor"]) for l in S["lancamentos"]] == [("2026-12-05", 4800)]
    assert "↻ fixa" in app.page.inner_text("#tL")


def test_pausar_fixa(app):
    app.abrir(_com_fixas([fixa("Streaming", 40, 25)]))
    app.ir("lancamentos")
    app.page.click("#fxList [data-a=pauF]")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).fixas[0].ativa===false")
    assert "pausada" in app.page.inner_text("#fxList")


# ---------- orçamento ----------
def test_orcamento_mostra_quanto_falta_e_quando_passou(app):
    app.abrir(estado([lanc("Mercado", 950, categoria="Alimentação"), lanc("Cinema", 100, categoria="Lazer")],
                     orcamentos={"Alimentação": 900, "Lazer": 400, "Saúde": 200}))
    cats = app.page.inner_text("#cats").replace("\xa0", " ")
    assert "Passou R$ 50,00 do limite de R$ 900,00" in cats
    assert "25% do limite de R$ 400,00" in cats
    assert "Saúde" in cats  # categoria com orçamento aparece mesmo sem gasto
    assert app.page.locator("#cats .cat.over").count() == 1


def test_definir_orcamento_nas_configuracoes(app):
    app.abrir(estado())
    app.ir("config")
    campo = app.page.locator("#orcList [data-orc='Transporte']")
    campo.fill("350")
    campo.dispatch_event("change")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).config.orcamentos.Transporte===350")
    campo.fill("")
    campo.dispatch_event("change")
    app.page.wait_for_function(f"!('Transporte' in JSON.parse(localStorage.getItem('{KEY}')).config.orcamentos)")


def test_aviso_ao_passar_do_orcamento(app):
    app.abrir(estado([lanc("Mercado", 850, categoria="Alimentação")], orcamentos={"Alimentação": 900}))
    app.ir("lancamentos")
    app.page.fill("#lDesc", "Padaria")
    app.page.select_option("#lCat", "Alimentação")
    app.page.fill("#lVal", "80")
    app.page.click("#lBtn")
    app.page.wait_for_function("document.getElementById('tMsg').textContent.includes('orçamento')")
    assert "passou do orçamento de Alimentação (R$ 930,00 de R$ 900,00)" in app.msg().replace("\xa0", " ")


def test_orcamento_invalido_no_arquivo_e_ignorado(app):
    app.abrir(estado(orcamentos={"Lazer": "abc", "Saúde": -50, "": 10, "Moradia": "1.500"}))
    app.novo_lancamento("Teste", "1")
    assert app.S()["config"]["orcamentos"] == {"Saúde": 50, "Moradia": 1500}


# ---------- tabela ----------
def test_tabela_mostra_cem_por_vez(app):
    app.abrir(estado([lanc(f"Item {i}", 1, data=f"2026-{(i % 12) + 1:02d}-10") for i in range(250)]))
    app.ir("lancamentos")
    assert app.page.locator("#tL tr").count() == 100
    assert app.page.inner_text("#lMais") == "Mostrar mais (150 restantes)"
    app.page.click("#lMais")
    assert app.page.locator("#tL tr").count() == 200
    app.page.fill("#q", "Item 1")
    assert app.page.locator("#tL tr").count() <= 100


# ---------- acessibilidade ----------
def test_dialogo_prende_e_devolve_o_foco(app):
    app.abrir(estado())
    app.ir("tarefas")
    app.page.focus("#qMais")
    app.page.click("#qMais")
    assert app.page.evaluate("document.activeElement.id") == "tdTit"
    for _ in range(30):  # Tab nunca sai do diálogo
        app.page.keyboard.press("Tab")
        assert app.page.evaluate("document.getElementById('tdlg').contains(document.activeElement)")
    app.page.keyboard.press("Escape")
    assert app.page.is_hidden("#tdlg")
    assert app.page.evaluate("document.activeElement.id") == "qMais"


def test_escape_no_confirmar_cancela(app):
    app.abrir(estado([lanc("Fica", 10)]))
    app.ir("config")
    app.page.click("#clr")
    assert app.page.evaluate("document.activeElement.id") == "dNo"  # ação destrutiva: foco em Cancelar
    app.page.keyboard.press("Escape")
    assert app.page.is_hidden("#dlg")
    assert len(app.S()["lancamentos"]) == 1


def test_marcacoes_para_leitor_de_tela(app):
    app.abrir(estado())
    assert app.page.get_attribute("#toast", "aria-live") == "polite"
    assert app.page.get_attribute("#st", "role") == "status"
    assert app.page.get_attribute(".side a[href='#visao']", "aria-current") == "page"
    app.ir("tarefas")
    assert app.page.get_attribute(".side a[href='#tarefas']", "aria-current") == "page"
    assert app.page.get_attribute(".side a[href='#visao']", "aria-current") is None
    assert app.page.get_attribute("#area", "aria-label").startswith("Receitas e despesas")
    assert app.page.locator(".skip").get_attribute("href") == "#conteudo"
