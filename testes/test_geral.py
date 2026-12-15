"""IA sem conexão, funcionamento offline, volume, layout no celular e ausência de erros."""
import time

from conftest import estado, lanc

VISTAS = ["visao", "lancamentos", "orcamento", "metas", "rotina", "tarefas", "assistente", "config"]


def test_sem_ia_avisa_e_nao_quebra(app):
    app.abrir(estado())
    app.ir("assistente")
    app.page.fill("#iaCmd", "gastei 10")
    app.page.click("#iaEnviar")
    app.page.wait_for_function("document.getElementById('iaOut').innerText.includes('Conecte uma IA')")


def test_nao_faz_nenhuma_requisicao_externa(app):
    app.abrir()  # primeira abertura, com os dados de exemplo
    for v in VISTAS:
        app.ir(v)
    externas = [u for u in app.requisicoes if not u.startswith(("file:", "data:", "blob:"))]
    assert not externas, externas


def test_todas_as_telas_abrem_sem_erro(app):
    app.abrir()
    for v in VISTAS:
        app.ir(v)
        assert app.page.locator(f"#v-{v}").is_visible()
    # a fixture `app` falha o teste se algum erro de JavaScript aconteceu


def test_vinte_mil_lancamentos_sem_banco(app):
    cats = ["Moradia", "Alimentação", "Transporte", "Lazer"]
    L = [lanc(f"Item {i}", 10 + i % 300, data=f"{2022 + i // 4000}-{1 + (i // 340) % 12:02d}-{1 + i % 28:02d}",
              categoria=cats[i % 4], tipo="receita" if i % 9 == 0 else "despesa") for i in range(20000)]
    app.abrir(estado())
    app.page.evaluate("([k,v])=>localStorage.setItem(k,v)", ["meu-controle.v1", __import__("json").dumps(estado(L))])
    t0 = time.time()
    app.page.reload()
    app.page.wait_for_selector("#kSaldo", state="visible")
    abrir = time.time() - t0
    app.ir("lancamentos")
    t1 = time.time()
    app.page.fill("#q", "Item 1999")
    app.page.wait_for_function("document.querySelectorAll('#tL tr').length<=11")
    busca = time.time() - t1
    assert abrir < 4 and busca < 2, f"abre em {abrir:.2f}s, busca em {busca:.2f}s"


def test_celular_360px_sem_rolagem_lateral(app_celular):
    app_celular.abrir()
    largas = []
    for v in VISTAS:
        app_celular.ir(v)
        if app_celular.page.evaluate("document.documentElement.scrollWidth>window.innerWidth+1"):
            largas.append(v)
    assert not largas, largas
