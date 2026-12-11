"""Rotina (hábitos) e personalização."""
from conftest import FOTO_PNG, HOJE, estado, habito


def test_criar_habito(app):
    app.abrir(estado())
    app.ir("rotina")
    app.page.fill("#hNome", "Alongar")
    app.page.click("#fH button.pri")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).rotina.length===1")
    h = app.S()["rotina"][0]
    assert h["nome"] == "Alongar" and h["dias"] == [0, 1, 2, 3, 4, 5, 6] and h["feitos"] == []


def test_marcar_habito_e_sequencia(app):
    h = habito("Ler", feitos=["2026-12-08", "2026-12-09", "2026-12-10"])
    app.abrir(estado(rotina=[h]))
    app.ir("rotina")
    assert app.page.inner_text("#hList .streak").startswith("3")
    app.page.click(f"#v-rotina .per input[data-id='{h['id']}']")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).rotina[0].feitos.length===4")
    assert HOJE in app.S()["rotina"][0]["feitos"]
    assert app.page.inner_text("#hList .streak").startswith("4")
    assert "completa" in app.msg()


def test_habito_so_em_dias_uteis_nao_quebra_sequencia_no_fim_de_semana(app):
    # 11/12/2026 é sexta; sábado e domingo anteriores (05 e 06) não contam
    h = habito("Trabalho", dias=[1, 2, 3, 4, 5], feitos=["2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"])
    app.abrir(estado(rotina=[h]))
    app.ir("rotina")
    assert app.page.inner_text("#hList .streak").startswith("5")


def test_nome_cor_e_tema(app):
    app.abrir(estado())
    app.ir("config")
    app.page.fill("#cApp", "Davi Finance")
    app.page.dispatch_event("#cApp", "change")
    app.page.click("#sw [data-cor='#059669']")
    app.page.click("#temaSeg input[value=dark]", force=True)
    app.page.wait_for_function("document.documentElement.dataset.theme==='dark'")
    t = app.S()["config"]["tema"]
    assert t["app"] == "Davi Finance" and app.page.title() == "Davi Finance" and app.page.inner_text("#logoN") == "Davi Finance"
    assert t["cor"] == "#059669"
    assert app.page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--v').trim()") == "#059669"


def test_foto_redimensionada(app):
    app.abrir(estado())
    app.ir("config")
    app.page.set_input_files("#fotoIn", str(app.arquivo("foto.png", FOTO_PNG)))
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).config.tema.foto!==''")
    f = app.S()["config"]["tema"]["foto"]
    assert f.startswith("data:image/jpeg") and len(f) < 40000


def test_dados_e_aparencia_sobrevivem_ao_recarregar(app):
    app.abrir(estado())
    app.novo_lancamento("Persistente", "12")
    app.ir("config")
    app.page.fill("#cApp", "Outro Nome")
    app.page.dispatch_event("#cApp", "change")
    app.page.reload()
    app.page.wait_for_selector("#kSaldo", state="attached")
    assert app.page.inner_text("#logoN") == "Outro Nome"
    assert any(x["descricao"] == "Persistente" for x in app.S()["lancamentos"])
