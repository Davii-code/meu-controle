"""App instalado (Tauri), com o núcleo Rust simulado: o arquivo é a única fonte dos dados."""
import json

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


# ---------- senha do arquivo (Fase 4) ----------
def _destravar(a, senha):
    a.page.wait_for_selector("#pwDlg:not([hidden])")
    a.page.fill("#pwSenha", senha)
    a.page.click("#pwOk")


def test_arquivo_protegido_pede_senha_e_nao_grava_antes(app_tauri):
    a = app_tauri(estado([lanc("Segredo", 10)]), senha="senha-forte-1")
    assert a.page.is_visible("#pwDlg")
    assert a.page.inner_text("#stt") == "Protegido por senha"
    assert "Segredo" not in a.page.inner_text("#recent")
    _destravar(a, "errada-123")
    a.page.wait_for_function("!document.getElementById('pwErro').hidden")
    assert "Senha incorreta" in a.page.inner_text("#pwErro")
    assert "salvar" not in a.mock()["chamadas"]
    _destravar(a, "senha-forte-1")
    a.page.wait_for_selector("#pwDlg", state="hidden")
    assert "Segredo" in a.page.inner_text("#recent")
    assert "protegido por senha" in a.page.inner_text("#sts")
    _novo(a, "Depois")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Depois')")


def test_ativar_trocar_e_tirar_a_senha(app_tauri):
    a = app_tauri(estado([lanc("Conta", 10)]))
    a.ir("config")
    assert a.page.inner_text("#pwAtivar") == "Ativar senha"
    a.page.fill("#pwNova", "curta")
    a.page.fill("#pwConf", "curta")
    a.page.click("#pwAtivar")
    assert "pelo menos 8" in a.msg()
    a.page.fill("#pwNova", "senha-forte-1")
    a.page.fill("#pwConf", "senha-forte-2")
    a.page.click("#pwAtivar")
    assert "não são iguais" in a.msg()
    a.page.fill("#pwConf", "senha-forte-1")
    a.page.click("#pwAtivar")
    a.page.click("#dYes")
    a.page.wait_for_function("window.__MOCK.senha==='senha-forte-1'")
    assert a.page.inner_text("#pwAtivar") == "Trocar senha" and a.page.is_visible("#pwTirar")
    assert a.page.input_value("#pwNova") == ""
    a.page.click("#pwTirar")
    a.page.click("#dYes")
    a.page.wait_for_function("window.__MOCK.senha===null")
    assert a.page.inner_text("#pwAtivar") == "Ativar senha"


def test_backup_com_senha_antiga_pede_a_senha(app_tauri):
    velho = estado([lanc("Do backup antigo", 7)])
    a = app_tauri(estado([lanc("Atual", 1)]), backups={"dados-2026-12-01.json": velho},
                  backupSenha={"dados-2026-12-01.json": "senha-de-antes"})
    a.ir("config")
    a.page.wait_for_function("document.querySelectorAll('#bkSel option[value]').length>0 && !document.getElementById('bkBtn').disabled")
    a.page.click("#bkBtn")
    a.page.click("#dYes")
    _destravar(a, "senha-de-antes")
    a.page.wait_for_function("window.__MOCK.disco[window.__MOCK.arquivo].includes('Do backup antigo')")


def test_abrir_outro_arquivo_protegido(app_tauri):
    outro = "D:/Drive/meu-controle.json"
    a = app_tauri(estado([lanc("Daqui", 1)]), escolher=outro)
    a.page.evaluate(f"""(()=>{{const M=window.__MOCK;M.disco['{outro}']=JSON.stringify({{formato:'meu-controle-protegido',versao:1}});M.mtime['{outro}']=1;
      const orig=window.__TAURI__.core.invoke;window.__TAURI__.core.invoke=async(c,x)=>{{if(c==='usar_arquivo'){{M.senha='senha-forte-9';M.desbloqueado=false;M.disco['{outro}']={json.dumps(json.dumps(estado([lanc('Do Drive', 3)])))};}}return orig(c,x)}}}})()""")
    a.page.click("#bOpen")
    _destravar(a, "senha-forte-9")
    a.page.wait_for_function("document.getElementById('recent').textContent.includes('Do Drive')")
    assert a.mock()["arquivo"] == outro


# ---------- beta: diagnóstico, feedback e versão (Fase 3) ----------
def test_versao_e_feedback(app_tauri):
    a = app_tauri(estado())
    a.ir("config")
    a.page.wait_for_function("document.getElementById('versao').textContent==='Versão 0.9.0'")
    a.page.click("#fbBtn")
    a.page.wait_for_function("window.__MOCK.feedback===1")


def test_exportar_diagnostico_sem_dados_pessoais(app_tauri):
    a = app_tauri(estado([lanc("Farmácia do bairro", 33)]), escolher="C:/Users/teste/diag.txt",
                  registro=["[erro] gravar: disco cheio"])
    a.ir("config")
    a.page.click("#diagBtn")
    a.page.wait_for_function("'C:/Users/teste/diag.txt' in window.__MOCK.disco")
    t = a.mock()["disco"]["C:/Users/teste/diag.txt"]
    assert "Versão: 0.9.0" in t and "disco cheio" in t and "1 lançamentos" in t
    assert "Farmácia" not in t
