"""App instalado (Tauri), com o núcleo Rust simulado: o arquivo é a única fonte dos dados."""
from conftest import KEY, estado, lanc


def _novo(app, desc, valor="10"):
    app.ir("lancamentos")
    app.page.fill("#lDesc", desc)
    app.page.fill("#lVal", valor)
    app.page.click("#lBtn")


def test_carrega_do_arquivo_e_ignora_o_navegador(app_tauri):
    a = app_tauri(estado([lanc("Do arquivo", 50)]))
    assert "Do arquivo" in a.page.inner_text("#recent")
    assert a.page.inner_text("#stt") == "Salvo no computador"
    _novo(a, "Novo")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Novo')")
    assert a.page.evaluate(f"localStorage.getItem('{KEY}')") is None


def test_primeira_vez_comeca_com_exemplo_e_cria_o_arquivo(app_tauri):
    a = app_tauri()
    assert a.page.is_visible("#sampleNote")
    assert a.disco() is None
    _novo(a, "Primeiro")
    a.page.wait_for_function("window.__MOCK.arquivo in window.__MOCK.disco")
    assert any(x["descricao"] == "Primeiro" for x in a.disco()["lancamentos"])


def test_gravacoes_em_fila_nunca_simultaneas_e_nada_se_perde(app_tauri):
    a = app_tauri(estado(), atraso=80)
    a.ir("lancamentos")
    for i in range(6):
        a.page.fill("#lDesc", f"Rápido {i}")
        a.page.fill("#lVal", "1")
        a.page.click("#lBtn")
    a.page.wait_for_function("window.__MOCK.emAndamento===0 && JSON.parse(window.__MOCK.disco[window.__MOCK.arquivo]).lancamentos.length===6", timeout=5000)
    m = a.mock()
    assert m["maxSimultaneas"] == 1
    assert m["chamadas"].count("salvar") < 6  # mudanças seguidas são agrupadas


def test_arquivo_danificado_oferece_backup_e_nao_grava_por_cima(app_tauri):
    a = app_tauri("{quebrado", backups={"dados-2026-12-10.json": estado([lanc("Do backup", 7)])})
    a.page.wait_for_selector("#dlg:not([hidden])")
    assert "danificado" in a.page.inner_text("#dMsg") and "dados-2026-12-10.json" in a.page.inner_text("#dMsg")
    assert "salvar" not in a.mock()["chamadas"]
    a.page.click("#dYes")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Do backup')")
    assert "Do backup" in a.page.inner_text("#recent")


def test_arquivo_danificado_recusando_backup_continua_sem_gravar(app_tauri):
    a = app_tauri("{quebrado", backups={"dados-2026-12-10.json": estado()})
    a.page.wait_for_selector("#dlg:not([hidden])")
    a.page.click("#dNo")
    _novo(a, "Não deve gravar")
    a.page.wait_for_timeout(200)
    assert a.mock()["disco"][a.mock()["arquivo"]] == "{quebrado"
    assert a.page.inner_text("#stt") == "Arquivo danificado"


def test_alteracao_externa_ao_voltar_para_o_app(app_tauri):
    a = app_tauri(estado([lanc("Versão local", 1)]))
    a.page.evaluate("""(d)=>{const M=window.__MOCK;M.disco[M.arquivo]=d;M.mtime[M.arquivo]=99}""",
                    __import__("json").dumps(estado([lanc("Versão do Drive", 2)])))
    a.page.evaluate("window.dispatchEvent(new Event('focus'))")
    a.page.wait_for_selector("#dlg:not([hidden])")
    a.page.click("#dYes")
    a.page.wait_for_function("document.getElementById('recent').innerText.includes('Versão do Drive')")


def test_conflito_ao_gravar_mantendo_as_mudancas_daqui(app_tauri):
    a = app_tauri(estado([lanc("Base", 1)]))
    a.page.evaluate("""(d)=>{const M=window.__MOCK;M.disco[M.arquivo]=d;M.mtime[M.arquivo]=99}""",
                    __import__("json").dumps(estado([lanc("Externa", 2)])))
    _novo(a, "Feita aqui")
    a.page.wait_for_selector("#dlg:not([hidden])")
    assert "alterado fora do app" in a.page.inner_text("#dMsg")
    a.page.click("#dNo")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Feita aqui')")
    assert [x["descricao"] for x in a.disco()["lancamentos"]] == ["Base", "Feita aqui"]


def test_exportar_csv_pelo_dialogo_nativo(app_tauri):
    a = app_tauri(estado([lanc("Mercado", 12.5)]), escolher="C:/Users/teste/Documentos/lancamentos.csv")
    a.ir("config")
    a.page.click("#eCsv")
    a.page.wait_for_function("'C:/Users/teste/Documentos/lancamentos.csv' in window.__MOCK.disco")
    csv = a.mock()["disco"]["C:/Users/teste/Documentos/lancamentos.csv"]
    assert csv.lstrip("\ufeff").startswith("data;descricao") and "Mercado;Outros;despesa;12,50" in csv
    assert "lancamentos.csv" in a.msg()


def test_salvar_como_muda_a_pasta_dos_dados(app_tauri):
    a = app_tauri(estado([lanc("Mercado", 1)]), escolher="D:/Google Drive/meu-controle.json")
    assert a.page.inner_text("#bSave") == "Salvar como…"
    a.page.click("#bSave")
    a.page.wait_for_function("window.__MOCK.arquivo==='D:/Google Drive/meu-controle.json'")
    _novo(a, "Depois de mover")
    a.page.wait_for_function("window.__MOCK.disco['D:/Google Drive/meu-controle.json'].includes('Depois de mover')")
    assert "meu-controle.json" in a.page.inner_text("#sts")


def test_abrir_outro_arquivo(app_tauri):
    outro = __import__("json").dumps(estado([lanc("Do outro arquivo", 3)]))
    a = app_tauri(estado([lanc("Atual", 1)]), escolher="E:/pendrive/dados.json", disco={"E:/pendrive/dados.json": outro})
    a.page.click("#bOpen")
    a.page.wait_for_function("document.getElementById('recent').innerText.includes('Do outro arquivo')")
    assert a.mock()["arquivo"] == "E:/pendrive/dados.json"


def test_restaurar_backup_pela_tela(app_tauri):
    a = app_tauri(estado([lanc("Atual", 1)]), backups={"dados-2026-12-09.json": estado(), "dados-2026-12-10.json": estado([lanc("Backup de ontem", 9)])})
    a.ir("config")
    assert a.page.is_visible("#bkBox")
    a.page.wait_for_function("document.getElementById('bkSel').options.length===2")
    assert a.page.input_value("#bkSel") == "dados-2026-12-10.json"
    a.page.click("#bkBtn")
    a.page.click("#dYes")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Backup de ontem')")
    a.page.click("#tUndo")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Atual')")


def test_navegador_nao_mostra_recursos_do_app_instalado(app):
    app.abrir(estado())
    app.ir("config")
    assert not app.page.is_visible("#bkBox")
    assert app.page.inner_text("#bSave") == "Salvar em arquivo"
