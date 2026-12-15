# Meu Controle

App pessoal de finanças, rotina e tarefas para Windows e Linux. Guarda tudo num arquivo `.json` no seu computador.

## App instalado (Tauri)
- **Instaladores:** aba *Actions* do GitHub › *Instaladores* › *Run workflow*. Ao terminar, baixe em *Artifacts* o `.exe`/`.msi` (Windows) ou `.AppImage`/`.deb`/`.rpm` (Linux). Criar uma tag `vX.Y.Z` gera um rascunho de Release com os mesmos arquivos.
- **Onde ficam os dados:** `%APPDATA%\MeuControle\dados.json` (Windows) ou `~/.local/share/meu-controle/dados.json` (Linux). Em *Salvar como…* dá para mudar para outra pasta, como a do Google Drive ou do Dropbox.
- **Senha (opcional):** em *Configurações › Senha do arquivo*. O arquivo passa a ser gravado cifrado (AES-256-GCM, chave derivada da senha com Argon2id) e o app pede a senha ao abrir. Sem a senha não há como recuperar os dados.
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
- Lançamentos: filtre por tipo, período, categoria, valor e origem; o resumo soma só o que está filtrado.
- Lançamentos › Fixas do mês: cadastre aluguel, assinaturas e salário; entram sozinhos todo mês. Dá para editar e escolher o mês em que começam.
- Orçamento: receitas, contas e limites de cada mês, quanto deve sobrar e a projeção do ano.
- Configurações › Orçamento por categoria: limite mensal, com aviso na visão geral quando passa.

## Conectar uma IA (opcional)
Assistente IA › escolha o provedor › cole a chave › Salvar conexão › Testar.
- **No app instalado** a chave vai para o cofre de senhas do sistema (Gerenciador de Credenciais no Windows, GNOME Keyring/KWallet no Linux) e a chamada é feita pelo núcleo Rust, só para os endereços oficiais de cada provedor. A interface nunca vê a chave.
- **No navegador** (protótipo) a chave fica no `localStorage` daquele navegador.
- **Ollama** roda no próprio computador: instale, rode `ollama pull llama3.2`. No app instalado só são aceitos endereços `localhost`. No navegador é preciso liberar o acesso com `OLLAMA_ORIGINS=*`.
- Modelos sugeridos: `claude-haiku-5-5`, `gpt-5-mini`, `gemini-2.5-flash`, `llama3.2` (dá para digitar outro).
- O que a IA propõe é conferido antes de aparecer (tipos, datas, no máximo 10 ações) e só é aplicado depois que você aprova.

## Beta, feedback e diagnóstico
- O app não envia nada sozinho (sem telemetria).
- *Configurações › Ajuda e feedback*: **Enviar feedback** abre o formulário no GitHub; **Exportar diagnóstico** gera um `.txt` com versão, sistema e mensagens de erro, sem os seus lançamentos.
- Como conduzir e participar do beta: `BETA.md`.

## Rodar os testes
```bash
pip install -r testes/requirements.txt
python -m playwright install chromium
python -m pytest
```
Resultado esperado: `121 passed`. Cada teste monta os próprios dados e usa a data fixa de 11/12/2026, então o resultado não depende do dia em que roda.

| Arquivo | O que cobre |
|---|---|
| `testes/conftest.py` | navegador, data fixa, fábricas de dados (`estado`, `lanc`, `tarefa`, `habito`, `meta`) e checagem de erros de JavaScript em todo teste |
| `testes/test_financas.py` | lançamentos, regras, saldo, formatos de valor, metas |
| `testes/test_tarefas.py` | adição rápida, datas, recorrência, subtarefas, listas |
| `testes/test_rotina_aparencia.py` | hábitos, sequência, nome, cor, foto, tema |
| `testes/test_dados.py` | exportar/importar JSON, CSV e OFX, duplicados, migração, arquivos malformados ou maliciosos, falha ao salvar |
| `testes/test_geral.py` | IA desligada, nenhuma requisição externa, volume de 20 mil lançamentos, celular 360 px |
| `testes/test_app_instalado.py` | app instalado com o núcleo simulado: arquivo como única fonte, fila de gravação, arquivo danificado, alteração externa, Salvar como, Abrir, exportar, backups, senha, diagnóstico, feedback |
| `testes/test_ia.py` | IA no app instalado: chave no cofre, migração da chave antiga, chamada pelo núcleo, validação das ações, erros dos provedores |
| `testes/test_orcamento_filtros.py` | filtros dos lançamentos, edição de fixas, tela de orçamento e projeção do ano |
| `testes/test_extras.py` | despesas fixas, orçamento por categoria, tabela paginada, foco nos diálogos e marcações para leitor de tela |

Testes do núcleo Rust: `cd src-tauri && cargo test --lib` (gravação segura, backups, alteração externa, criptografia, registro de erros e contrato com cada provedor de IA, usando respostas gravadas em `src-tauri/src/fixtures`). No Linux é preciso `libwebkit2gtk-4.1-dev` e `libdbus-1-dev`.

No GitHub os testes rodam sozinhos a cada push (`.github/workflows/testes.yml`): interface no Linux e núcleo Rust no Windows e no Linux.

O documento completo do MVP (escopo, arquitetura, stack e roteiro) está em `MVP.md`; o plano por fases, em `PLANO-IMPLEMENTACAO.md`.
