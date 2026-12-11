# Meu Controle — protótipo do MVP

## Abrir o protótipo
1. Abra `prototipo/meu-controle.html` no **Chrome** ou no **Edge** (Windows ou Linux).
2. Para guardar os dados num arquivo do computador, clique em **Salvar em arquivo** e escolha onde salvar. A partir daí, cada mudança é gravada automaticamente nesse `.json`.
3. Para reabrir depois, use **Abrir arquivo**.

No Firefox o app funciona, mas salvar vira um download manual, porque o Firefox não permite gravar direto num arquivo. O app instalável (Tauri) resolve isso.

## Experimentar com dados de exemplo
- Configurações › Importar JSON › `exemplos/dados-exemplo.json`
- Configurações › Conectar bancos › Importar › `exemplos/extrato-exemplo.ofx`

## Conectar uma IA (opcional)
Assistente IA › escolha o provedor › cole a chave › Salvar conexão › Testar.
O Ollama roda localmente: instale o Ollama, rode `ollama pull llama3.2` e libere o acesso pelo navegador com `OLLAMA_ORIGINS=*`.

## Rodar os testes
```bash
pip install -r testes/requirements.txt
python -m playwright install chromium
python -m pytest
```
Resultado esperado: `52 passed`. Cada teste monta os próprios dados e usa a data fixa de 11/12/2026, então o resultado não depende do dia em que roda.

| Arquivo | O que cobre |
|---|---|
| `testes/conftest.py` | navegador, data fixa, fábricas de dados (`estado`, `lanc`, `tarefa`, `habito`, `meta`) e checagem de erros de JavaScript em todo teste |
| `testes/test_financas.py` | lançamentos, regras, saldo, formatos de valor, metas |
| `testes/test_tarefas.py` | adição rápida, datas, recorrência, subtarefas, listas |
| `testes/test_rotina_aparencia.py` | hábitos, sequência, nome, cor, foto, tema |
| `testes/test_dados.py` | exportar/importar JSON, CSV e OFX, duplicados, migração, arquivos malformados ou maliciosos, falha ao salvar |
| `testes/test_geral.py` | IA desligada, nenhuma requisição externa, volume de 20 mil lançamentos, celular 360 px |

No GitHub os testes rodam sozinhos a cada push (`.github/workflows/testes.yml`).

O documento completo do MVP (escopo, arquitetura, stack recomendada, Open Finance e roteiro) está em `MVP.md`.
