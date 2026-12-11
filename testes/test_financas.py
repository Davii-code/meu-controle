"""Lançamentos, regras sem IA, saldo e metas."""
import pytest

from conftest import estado, lanc, meta


def test_adicionar_lancamento(app):
    app.abrir(estado())
    app.novo_lancamento("Padaria", "37,80")
    l = [x for x in app.S()["lancamentos"] if x["descricao"] == "Padaria"]
    assert l and abs(l[0]["valor"] - 37.8) < 1e-9 and l[0]["tipo"] == "despesa" and l[0]["data"] == "2026-12-11"


def test_regra_sem_ia_categoriza(app):
    app.abrir(estado())
    app.novo_lancamento("Uber aeroporto", "40")
    l = [x for x in app.S()["lancamentos"] if x["descricao"] == "Uber aeroporto"][0]
    assert l["categoria"] == "Transporte"


def test_valor_zero_e_recusado(app):
    app.abrir(estado())
    app.ir("lancamentos")
    app.page.fill("#lDesc", "Nada")
    app.page.fill("#lVal", "0")
    app.page.click("#lBtn")
    assert "maior que zero" in app.msg()
    assert app.S() is None or not app.S()["lancamentos"]


def test_editar_lancamento(app):
    app.abrir(estado([lanc("Mercado", 100)]))
    app.ir("lancamentos")
    app.page.click("#v-lancamentos [data-a=edL]")
    app.page.fill("#lVal", "40")
    app.page.click("#lBtn")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos[0].valor===40")
    assert app.S()["lancamentos"][0]["descricao"] == "Mercado"


def test_remover_e_desfazer(app):
    app.abrir(estado([lanc("Mercado", 100), lanc("Padaria", 10)]))
    app.ir("lancamentos")
    app.page.click("#v-lancamentos [data-a=delL] >> nth=0")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===1")
    app.page.click("#tUndo")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===2")


def test_busca(app):
    app.abrir(estado([lanc("Mercado Extra", 100), lanc("Padaria", 10), lanc("Mercado bairro", 20)]))
    app.ir("lancamentos")
    app.page.fill("#q", "merc")
    textos = app.page.locator("#tL tr td:first-child").all_inner_texts()
    assert len(textos) == 2 and all("Mercado" in t for t in textos)


def test_saldo_do_mes(app):
    app.abrir(estado([lanc("Salário", 1000, tipo="receita", categoria="Salário"), lanc("Mercado", 250),
                      lanc("Mês passado", 999, data="2026-11-10")]))
    assert app.page.inner_text("#kSaldo").replace("\xa0", " ") == "R$ 750,00"
    assert app.page.inner_text("#gPct") == "25%"


@pytest.mark.parametrize("digitado,esperado", [
    ("1.234", 1234), ("R$ 1.500", 1500), ("1.234,56", 1234.56),
    ("37,80", 37.8), ("10.5", 10.5), ("1,234.56", 1234.56),
])
def test_valor_entende_formato_brasileiro(app, digitado, esperado):
    app.abrir(estado())
    app.novo_lancamento("valor " + digitado, digitado)
    v = [x["valor"] for x in app.S()["lancamentos"] if x["descricao"] == "valor " + digitado][0]
    assert abs(v - esperado) < 1e-9


def test_meta_criar_e_somar(app):
    app.abrir(estado(metas=[meta("Reserva", 1000, 100)]))
    app.ir("metas")
    app.page.fill("#mList input", "250,50")
    app.page.click("#mList [data-a=addM]")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).metas[0].atual===350.5")
    app.page.fill("#mNome", "Viagem")
    app.page.fill("#mAlvo", "4.000")
    app.page.click("#fM button.pri")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).metas.length===2")
    assert app.S()["metas"][1]["alvo"] == 4000
