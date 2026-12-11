"""Arquivo de dados: exportar, importar (JSON, CSV, OFX), migração e robustez."""
import json

from conftest import KEY_IA, OFX, estado, lanc, tarefa


def _csv(caminho):
    return caminho.read_text(encoding="utf-8-sig")


def test_exportar_json_sem_chave_da_ia(app):
    app.abrir(estado([lanc("Mercado", 10)]))
    app.page.evaluate(f"localStorage.setItem('{KEY_IA}', JSON.stringify({{prov:'openai',key:'sk-segredo-123'}}))")
    app.page.reload()
    app.ir("config")
    texto = app.baixar("#eJson").read_text(encoding="utf-8")
    d = json.loads(texto)
    assert d["versao"] == 2 and "rotina" in d and len(d["lancamentos"]) == 1
    assert "sk-segredo-123" not in texto


def test_exportar_csv_formato_excel_brasileiro(app):
    app.abrir(estado([lanc("Mercado; centro", 1234.5)]))
    app.ir("config")
    linhas = _csv(app.baixar("#eCsv")).splitlines()
    assert linhas[0] == "data;descricao;categoria;tipo;valor"
    assert linhas[1] == '2026-12-10;"Mercado; centro";Outros;despesa;1234,50'


def test_csv_protege_contra_formula_e_volta_igual(app):
    descs = ['=HYPERLINK("http://x")', "+55 11 9999", "-taxa", "@soma", "Normal"]
    app.abrir(estado([lanc(d, 10) for d in descs]))
    app.ir("config")
    caminho = app.baixar("#eCsv")
    corpo = _csv(caminho)
    assert ";'+55 11 9999;" in corpo and ";'-taxa;" in corpo and ";'@soma;" in corpo and ";\"'=HYPERLINK" in corpo
    assert ";Normal;" in corpo
    app.page.click("#clr")
    app.page.click("#dYes")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===0")
    app.importar(caminho)
    assert sorted(x["descricao"] for x in app.S()["lancamentos"]) == sorted(descs)


def test_limpar_tudo_e_desfazer(app):
    app.abrir(estado([lanc("A", 1)], tarefas=[tarefa("T")]))
    app.ir("config")
    app.page.click("#clr")
    app.page.click("#dYes")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===0")
    assert app.S()["tarefas"] == []
    app.page.click("#tUndo")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===1")


def test_csv_ida_e_volta(app):
    L = [lanc(f"Item {i}", 10 + i * 1.11, data=f"2026-{1 + i % 12:02d}-{1 + i % 28:02d}", tipo="receita" if i % 5 == 0 else "despesa",
              categoria=["Moradia", "Lazer", "Outros"][i % 3]) for i in range(37)]
    app.abrir(estado(L))
    app.ir("config")
    caminho = app.baixar("#eCsv")
    app.page.click("#clr")
    app.page.click("#dYes")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).lancamentos.length===0")
    app.importar(caminho)
    chave = lambda x: (x["data"], x["descricao"], x["categoria"], x["tipo"], round(x["valor"], 2))
    assert sorted(map(chave, app.S()["lancamentos"])) == sorted(map(chave, L))


def test_importar_ofx(app):
    app.abrir(estado())
    app.ir("config")
    app.importar(OFX, "#impOfx")
    L = app.S()["lancamentos"]
    ifood = [x for x in L if x["descricao"].startswith("IFOOD")][0]
    pix = [x for x in L if x["descricao"] == "PIX recebido"][0]
    assert len(L) == 4 and ifood["categoria"] == "Alimentação" and ifood["data"] == "2026-12-09"
    assert pix["tipo"] == "receita" and pix["valor"] == 150


def test_ofx_importado_duas_vezes_nao_duplica(app):
    app.abrir(estado())
    app.ir("config")
    app.importar(OFX, "#impOfx")
    app.importar(OFX, "#impOfx")
    assert len(app.S()["lancamentos"]) == 4
    assert "4 já existiam" in app.msg()


def test_ofx_em_windows_1252(app):
    ofx = OFX.read_text(encoding="utf-8").replace("PIX recebido", "PIX DE JOÃO").encode("cp1252")
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("banco.ofx", ofx), "#impOfx")
    assert any(x["descricao"] == "PIX DE JOÃO" for x in app.S()["lancamentos"])


BANCO_CSV = ("Data;Descrição;Valor (R$)\n10/12/2026;PADARIA SÃO JOÃO;-12,50\n10/12/2026;CAFÉ;-5,00\n"
             "10/12/2026;CAFÉ;-5,00\n11/12/26;PIX RECEBIDO;1.100,00\n;linha quebrada;\n")


def test_csv_de_banco(app):
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("banco.csv", BANCO_CSV.encode("cp1252")))
    L = app.S()["lancamentos"]
    pad = [x for x in L if x["descricao"] == "PADARIA SÃO JOÃO"][0]
    pix = [x for x in L if x["descricao"] == "PIX RECEBIDO"][0]
    assert len(L) == 4 and sum(x["descricao"] == "CAFÉ" for x in L) == 2
    assert (pad["data"], pad["tipo"], pad["valor"]) == ("2026-12-10", "despesa", 12.5)
    assert (pix["data"], pix["tipo"], pix["valor"]) == ("2026-12-11", "receita", 1100)
    assert "1 linha ignorada" in app.msg()


def test_csv_com_colunas_de_credito_e_debito(app):
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("extrato.csv", "Data Lançamento,Histórico,Crédito,Débito\n2026-12-01,Salário,5000.00,\n2026-12-02,Aluguel,,1500.00\n"))
    L = {x["descricao"]: x for x in app.S()["lancamentos"]}
    assert (L["Salário"]["tipo"], L["Salário"]["valor"]) == ("receita", 5000)
    assert (L["Aluguel"]["tipo"], L["Aluguel"]["valor"]) == ("despesa", 1500)


def test_csv_importado_de_novo_nao_duplica(app):
    app.abrir(estado())
    app.ir("config")
    caminho = app.arquivo("banco.csv", BANCO_CSV)
    app.importar(caminho)
    app.importar(caminho)
    assert len(app.S()["lancamentos"]) == 4


def test_restaurar_backup_json(app):
    backup = estado([lanc("Do backup", 5)], tarefas=[tarefa("T1"), tarefa("T2")])
    app.abrir(estado([lanc("Atual", 1)]))
    app.ir("config")
    app.importar(app.arquivo("bk.json", backup))
    d = app.S()
    assert [x["descricao"] for x in d["lancamentos"]] == ["Do backup"] and len(d["tarefas"]) == 2


def test_abre_arquivo_da_versao_1(app):
    v1 = {"versao": 1, "config": {"nome": "", "moeda": "BRL", "categorias": ["Outros"]},
          "lancamentos": [{"data": "2026-01-02", "descricao": "x", "categoria": "Outros", "tipo": "despesa", "valor": "10,5"}],
          "tarefas": [{"titulo": "antiga", "feito": False}], "metas": []}
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("v1.json", v1))
    d = app.S()
    assert d["versao"] == 2 and d["tarefas"][0]["lista"] == "Pessoal" and d["rotina"] == [] and d["lancamentos"][0]["valor"] == 10.5


def test_json_malicioso_nao_executa_script(app):
    mal = estado(nome="Importado")
    mal["config"]["tema"]["cor"] = '#000"/><img src=x onerror="window.__xss=1">'
    mal["config"]["tema"]["foto"] = "javascript:alert(1)"
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("mal.json", mal))
    for v in ["visao", "metas", "rotina", "config"]:
        app.ir(v)
    d = app.S()["config"]
    assert d["nome"] == "Importado" and d["tema"]["cor"] == "#6d4aff" and d["tema"]["foto"] == ""
    assert not app.page.evaluate("window.__xss===1")


def test_arquivo_malformado_abre_sem_erro(app):
    ruim = estado([lanc("ok", 1)])
    ruim["tarefas"].append({"titulo": "quebrada", "sub": None, "prazo": "31/02", "prioridade": "urgente"})
    ruim["rotina"].append({"nome": "h", "feitos": "x", "dias": "todos", "periodo": "madrugada"})
    ruim["metas"].append({"nome": "m", "alvo": "abc", "atual": None})
    ruim["lancamentos"] += ["lixo", {"data": "2026-13-45", "valor": "oops", "tipo": "x"}]
    app.abrir(estado())
    app.ir("config")
    app.importar(app.arquivo("ruim.json", ruim))
    assert "1 item(ns) inválido(s) descartado(s)" in app.msg()
    for v in ["visao", "lancamentos", "metas", "rotina", "tarefas"]:
        app.ir(v)
    d = app.S()
    t = d["tarefas"][0]
    assert (t["sub"], t["prazo"], t["prioridade"]) == ([], "", "normal")
    assert d["rotina"][0]["feitos"] == [] and d["rotina"][0]["periodo"] == "manha"
    assert d["metas"][0]["alvo"] == 0 and len(d["lancamentos"]) == 2


def test_avisa_quando_o_navegador_nao_consegue_salvar(app):
    app.abrir(estado())
    # só a gravação dos dados do app falha; o resto do navegador continua normal
    app.page.evaluate("""() => { const o = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
            if (k === 'meu-controle.v1') throw new DOMException('cheio', 'QuotaExceededError');
            return o.call(this, k, v); }; }""")
    app.ir("lancamentos")
    app.page.fill("#lDesc", "Perdido?")
    app.page.fill("#lVal", "10")
    app.page.click("#lBtn")
    app.page.wait_for_function("document.getElementById('stt').textContent==='Não foi salvo'")
    app.page.wait_for_function("document.getElementById('tMsg').textContent.includes('Salvar em arquivo')")
