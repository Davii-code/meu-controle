"""Tarefas: adição rápida, recorrência, subtarefas e listas. Data fixa: sexta, 11/12/2026."""
import pytest

from conftest import estado, tarefa


def _rapida(app, texto):
    app.ir("tarefas")
    n = len(app.S()["tarefas"])
    app.page.fill("#qTit", texto)
    app.page.click("#fQ button.pri")
    app.page.wait_for_function(f"JSON.parse(localStorage.getItem('meu-controle.v1')).tarefas.length>{n}")
    return app.S()["tarefas"][-1]


def test_adicao_rapida_entende_prazo_prioridade_e_lista(app):
    app.abrir(estado())
    t = _rapida(app, "Comprar presente amanhã !alta #Casa")
    assert (t["titulo"], t["prazo"], t["prioridade"], t["lista"]) == ("Comprar presente", "2026-12-12", "alta", "Casa")


@pytest.mark.parametrize("texto,prazo,titulo", [
    ("Natal 25/12", "2026-12-25", "Natal"),
    ("Aniversário 10/12", "2027-12-10", "Aniversário"),   # já passou este ano: vai para o próximo
    ("Pagar luz segunda", "2026-12-14", "Pagar luz"),
    ("Revisar 31/02", "", "Revisar 31/02"),               # data inexistente fica no título
    ("Ano bissexto 29/02", "2028-02-29", "Ano bissexto"),
])
def test_adicao_rapida_datas(app, texto, prazo, titulo):
    app.abrir(estado())
    t = _rapida(app, texto)
    assert (t["prazo"], t["titulo"]) == (prazo, titulo)


def test_recorrente_gera_a_proxima(app):
    t = tarefa("Pagar fatura", prazo="2026-12-11", recorrencia="mensal")
    app.abrir(estado(tarefas=[t]))
    app.ir("tarefas")
    app.page.click(f"#v-tarefas input[data-id='{t['id']}']")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).tarefas.length===2")
    nova = [x for x in app.S()["tarefas"] if not x["feito"]][0]
    assert nova["prazo"] == "2027-01-11" and nova["recorrencia"] == "mensal"


def test_recorrencia_mensal_nao_estoura_o_mes(app):
    t = tarefa("Aluguel", prazo="2027-01-31", recorrencia="mensal")
    app.abrir(estado(tarefas=[t]))
    app.ir("tarefas")
    app.page.click(f"#v-tarefas input[data-id='{t['id']}']")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).tarefas.length===2")
    assert [x for x in app.S()["tarefas"] if not x["feito"]][0]["prazo"] == "2027-02-28"


def test_recorrencia_mensal_volta_ao_dia_original(app):
    # 31/01 → 28/02 → 31/03: o dia 31 não se perde depois de fevereiro
    t = tarefa("Aluguel", prazo="2027-01-31", recorrencia="mensal")
    app.abrir(estado(tarefas=[t]))
    app.ir("tarefas")
    prazos = []
    for n in (2, 3):
        aberta = [x for x in app.S()["tarefas"] if not x["feito"]][0]
        app.page.click(f"#v-tarefas input[data-id='{aberta['id']}']")
        app.page.wait_for_function(f"JSON.parse(localStorage.getItem('meu-controle.v1')).tarefas.length==={n}")
        prazos.append([x for x in app.S()["tarefas"] if not x["feito"]][0]["prazo"])
    assert prazos == ["2027-02-28", "2027-03-31"]


def test_editar_tarefa_com_subtarefa(app):
    app.abrir(estado(tarefas=[tarefa("Mudar de casa")]))
    app.ir("tarefas")
    app.page.click("#v-tarefas .tbody >> nth=0")
    app.page.fill("#tdSubN", "Passo teste")
    app.page.click("#tdSubF button")
    app.page.click("#tdOk")
    app.page.wait_for_function("JSON.parse(localStorage.getItem('meu-controle.v1')).tarefas[0].sub.length===1")
    assert app.S()["tarefas"][0]["sub"] == [{"t": "Passo teste", "f": False}]


def test_filtro_por_lista(app):
    app.abrir(estado(tarefas=[tarefa("A", lista="Casa"), tarefa("B", lista="Casa"), tarefa("C"),
                              tarefa("D", lista="Casa", feito=True, feitoEm="2026-12-10")]))
    app.ir("tarefas")
    app.page.click("#tLists [data-lista='Casa']")
    assert app.page.locator("#tGrupos .task").count() == 2


def test_grupos_por_prazo(app):
    app.abrir(estado(tarefas=[tarefa("Atrasada", prazo="2026-12-01"), tarefa("Hoje", prazo="2026-12-11"),
                              tarefa("Semana", prazo="2026-12-15"), tarefa("Sem prazo")]))
    app.ir("tarefas")
    grupos = app.page.locator("#tGrupos .grp h4").all_inner_texts()
    assert [g.split()[0] for g in grupos] == ["Atrasadas", "Hoje", "Próximos", "Sem"]
