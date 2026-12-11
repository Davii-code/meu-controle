# Meu Controle

App pessoal de finanças, rotina e tarefas para Windows e Linux. Guarda tudo num arquivo `.json` no seu computador.

## App instalado (Tauri)
- **Instaladores:** aba *Actions* do GitHub › *Instaladores* › *Run workflow*. Ao terminar, baixe em *Artifacts* o `.exe`/`.msi` (Windows) ou `.AppImage`/`.deb`/`.rpm` (Linux). Criar uma tag `vX.Y.Z` gera um rascunho de Release com os mesmos arquivos.
- **Onde ficam os dados:** `%APPDATA%\MeuControle\dados.json` (Windows) ou `~/.local/share/meu-controle/dados.json` (Linux). Em *Salvar como…* dá para mudar para outra pasta, como a do Google Drive ou do Dropbox.
- **Segurança dos dados:** cada gravação vai para um arquivo temporário e só depois substitui o original, então uma queda de energia não deixa o arquivo pela metade. Há um backup por dia na pasta `backups/` ao lado (os últimos 7), que dá para restaurar em *Configurações › Seus dados*. Se o arquivo for alterado fora do app (por exemplo, pelo Drive em outro computador), o app pergunta qual versão manter.
- **Rodar a partir do código:** precisa de [Rust](https://rustup.rs) e, no Windows, das *Build Tools* do Visual Studio (C++). Depois:
  ```bash
  npm install
  npm run dev      # abre o app
  npm run build    # gera o instalador do sistema atual
  ```

## Abrir no navegador (sem instalar)
1. Abra `app/index.html` no **Chrome** ou no **Edge** (Windows ou Linux).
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
Resultado esperado: `64 passed`. Cada teste monta os próprios dados e usa a data fixa de 11/12/2026, então o resultado não depende do dia em que roda.

| Arquivo | O que cobre |
|---|---|
| `testes/conftest.py` | navegador, data fixa, fábricas de dados (`estado`, `lanc`, `tarefa`, `habito`, `meta`) e checagem de erros de JavaScript em todo teste |
| `testes/test_financas.py` | lançamentos, regras, saldo, formatos de valor, metas |
| `testes/test_tarefas.py` | adição rápida, datas, recorrência, subtarefas, listas |
| `testes/test_rotina_aparencia.py` | hábitos, sequência, nome, cor, foto, tema |
| `testes/test_dados.py` | exportar/importar JSON, CSV e OFX, duplicados, migração, arquivos malformados ou maliciosos, falha ao salvar |
| `testes/test_geral.py` | IA desligada, nenhuma requisição externa, volume de 20 mil lançamentos, celular 360 px |
| `testes/test_app_instalado.py` | app instalado com o núcleo simulado: arquivo como única fonte, fila de gravação, arquivo danificado, alteração externa, Salvar como, Abrir, exportar, backups |

Testes do núcleo Rust (gravação segura, backups, alteração externa): `cd src-tauri && cargo test --lib`.

No GitHub os dois conjuntos de testes rodam sozinhos a cada push (`.github/workflows/testes.yml`).

O documento completo do MVP (escopo, arquitetura, stack recomendada, Open Finance e roteiro) está em `MVP.md`.
