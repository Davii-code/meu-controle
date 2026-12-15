"""Filtros dos lançamentos, edição de fixas, tela de orçamento e projeção do ano. Data fixa: 11/12/2026."""
import pytest

from conftest import KEY, estado, lanc


def fixa(descricao, valor, dia, **extra):
    base = {"id": f"f-{descricao}", "descricao": descricao, "categoria": "Moradia", "tipo": "despesa",
            "valor": valor, "dia": dia, "inicio": "2027-01", "gerado": "", "ativa": True}
    return {**base, **extra}


def com_fixas(fixas, lancamentos=(), **kw):
    e = estado(lancamentos, **kw)
    e["fixas"] = fixas
    return e


def plano():
    """Plano que só começa em janeiro: salário, uma conta, um limite e um gasto previsto."""
    return com_fixas([fixa("Salário", 5000, 5, tipo="receita", categoria="Salário"), fixa("Aluguel", 1000, 10)],
                     [lanc("Viagem", 250, data="2027-01-10", categoria="Lazer")],
                     orcamentos={"Transporte": 600})


def txt(app, sel):
    return app.page.inner_text(sel).replace("\xa0", " ")


def nomes(app):
    return [t.split("\n")[0].replace("previsto", "").replace("↻ fixa", "").strip()
            for t in app.page.locator("#tL tr td:first-child").all_inner_texts()]


LISTA = [
    lanc("Mercado", 250, data="2026-12-10", categoria="Alimentação"),
    lanc("Açougue", 80, data="2026-11-20", categoria="Alimentação"),
    lanc("Salário", 1000, data="2026-12-05", categoria="Salário", tipo="receita"),
    lanc("Cinema", 40.5, data="2026-10-02", categoria="Lazer"),
    lanc("IPVA", 900, data="2027-01-15", categoria="Transporte"),
]


# ---------- filtros ----------
@pytest.mark.parametrize("periodo,esperado", [
    ("", ["IPVA", "Mercado", "Salário", "Açougue", "Cinema"]),
    ("@mes", ["Mercado", "Salário"]),
    ("@ant", ["Açougue"]),
    ("@prox", ["IPVA"]),
    ("@3m", ["Mercado", "Salário", "Açougue", "Cinema"]),
    ("@ano", ["Mercado", "Salário", "Açougue", "Cinema"]),
    ("2026-10", ["Cinema"]),
])
def test_filtro_de_periodo(app, periodo, esperado):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.select_option("#fMes", periodo)
    assert nomes(app) == esperado


def test_filtros_se_combinam_e_o_resumo_soma_so_o_que_aparece(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.click("#fTipo label:has([value=despesa])")
    app.page.select_option("#fCat", "Alimentação")
    assert nomes(app) == ["Mercado", "Açougue"]
    assert "2 lançamentos" in txt(app, "#fRes") and "Despesas R$ 330,00" in txt(app, "#fRes")
    assert app.page.locator("#fChips button").count() == 2


def test_tirar_um_filtro_e_limpar_todos(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.select_option("#fCat", "Alimentação")
    app.page.fill("#q", "acou")  # sem acento encontra "Açougue"
    assert nomes(app) == ["Açougue"]
    app.page.click("#fChips [data-f=q]")
    assert nomes(app) == ["Mercado", "Açougue"]
    app.page.click("#fLimpar")
    assert len(nomes(app)) == 5 and not app.page.is_visible("#fLimpar")


def test_datas_escolhidas_valem_mesmo_invertidas(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    assert not app.page.is_visible("#fDe")
    app.page.select_option("#fMes", "@datas")
    app.page.fill("#fDe", "2026-12-05")
    app.page.fill("#fAte", "2026-11-01")
    assert nomes(app) == ["Salário", "Açougue"]


def test_faixa_de_valor_origem_e_ordem(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.click("#fMaisB")
    app.page.fill("#fMin", "80")
    app.page.fill("#fMax", "900")
    app.page.select_option("#fOrd", "maior")
    assert nomes(app) == ["IPVA", "Mercado", "Açougue"]
    app.page.click("#fChips [data-f=fMax]")
    assert nomes(app) == ["Salário", "IPVA", "Mercado", "Açougue"]
    app.page.select_option("#fOri", "previsto")
    assert nomes(app) == ["IPVA"]


def test_busca_por_valor(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.fill("#q", "40,5")
    assert nomes(app) == ["Cinema"]
    app.page.fill("#q", "1.000")
    assert nomes(app) == ["Salário"]


def test_sem_resultado_oferece_limpar(app):
    app.abrir(estado(LISTA))
    app.ir("lancamentos")
    app.page.fill("#q", "inexistente")
    assert "com esses filtros" in txt(app, "#eL")
    app.page.click("#eL button")
    assert len(nomes(app)) == 5


# ---------- lançamentos ----------
def test_depois_de_editar_o_formulario_volta_ao_padrao(app):
    app.abrir(estado([lanc("Salário", 1000, categoria="Salário", tipo="receita")]))
    app.ir("lancamentos")
    app.page.click("#tL [data-a=edL]")
    app.page.fill("#lVal", "1100")
    app.page.click("#lBtn")
    app.novo_lancamento("Uber", "20")
    novo = [l for l in app.S()["lancamentos"] if l["descricao"] == "Uber"][0]
    assert (novo["tipo"], novo["categoria"]) == ("despesa", "Transporte")


def test_remover_o_lancamento_em_edicao_cancela_a_edicao(app):
    app.abrir(estado([lanc("Mercado", 100)]))
    app.ir("lancamentos")
    app.page.click("#tL [data-a=edL]")
    app.page.click("#tL [data-a=delL]")
    assert app.page.inner_text("#lBtn") == "Adicionar"


def test_ultimas_transacoes_nao_mostram_o_futuro(app):
    app.abrir(estado(LISTA))
    assert "IPVA" not in txt(app, "#recent") and "Mercado" in txt(app, "#recent")


def test_proximos_30_dias_juntam_fixas_e_previstos(app):
    app.abrir(plano())
    prox = txt(app, "#prox")
    assert all(x in prox for x in ["Salário", "Aluguel", "Viagem"]) and "05/01/2027 · em 25 dias" in prox


def test_meta_sem_valor_alvo_e_recusada(app):
    app.abrir(estado())
    app.ir("metas")
    app.page.fill("#mNome", "Vazia")
    app.page.fill("#mAlvo", "0")
    app.page.click("#fM button.pri")
    assert "maior que zero" in app.msg()


# ---------- fixas ----------
def test_editar_fixa_mantem_o_que_ja_foi_lancado(app):
    app.abrir(com_fixas([fixa("Aluguel", 1450, 5, inicio="2026-12")]))
    app.ir("lancamentos")
    app.page.click("#fxList [data-a=edF]")
    assert not app.page.is_visible("#fxIni")  # já começou: o início não muda mais
    app.page.fill("#fxVal", "1.500,00")
    app.page.fill("#fxDia", "8")
    app.page.click("#fxBtn")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).fixas[0].valor===1500")
    S = app.S()
    assert len(S["fixas"]) == 1 and S["fixas"][0]["id"] == "f-Aluguel" and S["fixas"][0]["dia"] == 8
    assert [(l["data"], l["valor"]) for l in S["lancamentos"]] == [("2026-12-05", 1450)]
    assert "08/01/2027" in txt(app, "#fxList")


def test_cadastrar_fixa_que_comeca_depois(app):
    app.abrir(estado())
    app.ir("lancamentos")
    app.page.fill("#fxDesc", "Curso")
    app.page.fill("#fxVal", "90")
    app.page.select_option("#fxIni", "2027-02")
    app.page.click("#fxBtn")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).fixas.length===1")
    assert app.S()["fixas"][0]["inicio"] == "2027-02" and not app.S()["lancamentos"]


def test_pausar_e_retomar_fixa_futura_nao_antecipa_o_inicio(app):
    app.abrir(com_fixas([fixa("Aluguel", 1000, 10)]))
    app.ir("lancamentos")
    for ativa in ("false", "true"):
        app.page.click("#fxList [data-a=pauF]")
        app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).fixas[0].ativa==={ativa}")
    assert not app.S()["lancamentos"] and app.S()["fixas"][0]["gerado"] == ""


# ---------- orçamento ----------
def test_orcamento_abre_no_primeiro_mes_do_plano_e_calcula_a_sobra(app):
    app.abrir(plano())
    app.ir("orcamento")
    assert txt(app, "#oMes") == "janeiro de 2027"
    kpi = txt(app, "#oKpi")
    assert all(v in kpi for v in ["R$ 5.000,00", "R$ 1.250,00", "R$ 600,00", "R$ 3.150,00"])
    app.page.click("#oProx")
    assert "R$ 3.400,00" in txt(app, "#oKpi")
    ultima = txt(app, "#oAno tr:last-child")
    assert "R$ 40.550,00" in ultima  # 3.150 + 11 × 3.400


def test_orcamento_nao_conta_fixa_lancada_duas_vezes(app):
    app.abrir(com_fixas([fixa("Aluguel", 1000, 5, inicio="2026-12"), fixa("Luz", 200, 20, inicio="2026-12")]))
    app.ir("orcamento")
    assert "R$ 1.200,00" in txt(app, "#oKpi")
    contas = txt(app, "#oContas")
    assert "✓ lançada" in contas and "prevista, em 9 dias" in contas


def test_definir_e_mudar_limite_na_tela_de_orcamento(app):
    app.abrir(plano())
    app.ir("orcamento")
    assert "Salário" not in app.page.locator("#oCat option").all_inner_texts()
    app.page.select_option("#oCat", "Saúde")
    app.page.fill("#oVal", "200")
    app.page.click("#fO button")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).config.orcamentos['Saúde']===200")
    app.page.fill("#oCats [data-orc='Transporte']", "650,50")
    app.page.keyboard.press("Tab")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('{KEY}')).config.orcamentos.Transporte===650.5")


def test_categoria_do_orcamento_abre_os_lancamentos_filtrados(app):
    app.abrir(plano())
    app.ir("orcamento")
    app.page.click("#oCats [data-id=Lazer]")
    app.page.wait_for_function("document.getElementById('v-lancamentos').classList.contains('on')")
    assert nomes(app) == ["Viagem"]
    assert app.page.locator("#fChips button").count() == 2


def test_orcamento_no_celular_sem_rolagem_lateral(app_celular):
    app_celular.abrir(plano())
    for v in ("orcamento", "lancamentos"):
        app_celular.ir(v)
        if v == "lancamentos":
            app_celular.page.click("#fMaisB")
        assert not app_celular.page.evaluate("document.documentElement.scrollWidth>window.innerWidth+1"), v
