# Meu Controle — Validação do MVP e plano de implementação

Data: 11/12/2026

---

## 1. Resultado da validação

### 1.1 Testes automáticos
`python testes/test_mvp.py` (Playwright + Chromium, rodado em ambiente limpo): **29 / 29 passaram**.
20 mil lançamentos: arquivo de 2 MB, abre em 0,1 s, busca em 0,09 s. Nenhum erro de JavaScript no fluxo coberto.

### 1.2 Problemas encontrados fora dos testes (reproduzidos)

| # | Severidade | Problema | Reprodução | Onde |
|---|---|---|---|---|
| 1 | **Alta (segurança)** | XSS ao importar JSON: `config.tema.cor` entra sem escape em `innerHTML` (anel, gráfico, metas). | Importar JSON com `cor = '#000"/><img src=x onerror=...>'` executa script. No Tauri isso daria acesso às funções do núcleo (gravar arquivo, cofre). | `ring()`, `drawArea()`, `renderV()` (`AC()`) |
| 2 | **Alta (dados)** | Valor com ponto de milhar vira decimal: `1.234` → 1,234 e `R$ 1.500` → 1,50. | Digitar `1.500` no lançamento. | `num()` |
| 3 | **Alta (dados)** | Importar o mesmo extrato OFX duas vezes duplica tudo (sem uso do `FITID`). | 39 → 43 → 47 lançamentos. | `lerOfx()` / `importarLanc()` |
| 4 | **Alta (dados)** | CSV de banco real não importa direito: cabeçalho com acento (`Descrição`) fica vazio, data `dd/mm/aaaa` é gravada crua (quebra filtros por mês), valor negativo sem coluna `tipo` vira despesa (receita perdida). | CSV `Data;Descrição;Valor` com `10/12/2026;PADARIA;-12,50`. | `lerCsv()` |
| 5 | **Média** | Validação do arquivo é rasa: `sub: null`, `feitos` não-array, `metas` com texto etc. derrubam a renderização. | Importar JSON com `tarefas[0].sub = null` → erro `Cannot read properties of null`. | `valida()` |
| 6 | Média | `localStorage` cheio (~5 MB) falha em silêncio (`catch(e){}`); sem arquivo aberto, a mudança se perde ao recarregar. | Volume alto + foto. | `persist()` |
| 7 | Média | Duas fontes de verdade: ao recarregar, o app lê o `localStorage`, não o arquivo. Se o `.json` foi alterado em outro PC (Drive/Dropbox), o app sobrescreve com dado velho. | Abrir arquivo, editar em outra máquina, voltar. | `persist()`, início do script |
| 8 | Média | Recorrência mensal estoura o mês: 31/01 → 03/03. Data rápida `31/02` é aceita como `2026-02-31`. | Tarefa mensal com prazo dia 31. | `addM()`, `parseRapido()` |
| 9 | Média | Fonte vem do Google Fonts: contradiz "100% local", falha offline e será bloqueada pela CSP do Tauri. | Abrir sem internet. | `<link>` no `<head>` |
| 10 | Baixa | Chave da IA em texto puro no `localStorage` (planejado ir para o cofre). | — | `KEYIA` |
| 11 | Baixa | CSV exportado sem proteção contra fórmula (`=`, `+`, `-`, `@` no início da descrição vindo de OFX). | — | `csvCel()` |
| 12 | Baixa | Excluir categoria deixa lançamentos e regras apontando para ela; meta aceita alvo 0. | — | `delC`, `fM` |
| 13 | Baixa | Modelos padrão `gpt-4o-mini` e `gemini-2.0-flash` provavelmente desatualizados; conferir na fase 2. | — | `PROV` |
| 14 | Baixa | `render()` refaz a tabela inteira (20 mil linhas) a cada mudança; ok no Chromium, pode pesar no WebKitGTK. | — | `renderL()` |
| 15 | Baixa | Acessibilidade: diálogos sem foco preso, toast sem `aria-live`. | — | `#dlg`, `#tdlg`, `#toast` |
| 16 | Baixa | Resto do runtime de artifact (`window.claude.use('downloads')`) e `anthropic-dangerous-direct-browser-access` devem sair no app. | — | fim do script, `chamarIA()` |

### 1.3 Lacunas dos testes
- Os testes dependem dos dados de exemplo (ex.: procuram uma tarefa mensal pronta) e de `wait_for_timeout` fixo.
- Não cobrem: valor com milhar, CSV de banco, OFX duplicado, arquivo malformado/malicioso, recorrência no fim do mês, cota do `localStorage`.
- Script único sem framework (sem `pytest`), sem CI.

### 1.4 Veredito
O escopo funcional do MVP está **atendido e estável no caminho feliz**. Antes de empacotar no Tauri é preciso corrigir os itens 1–5 (segurança e integridade de dados), porque no app instalado o XSS ganha acesso ao disco e os erros de importação viram perda de dado real.

---

## 2. Plano de implementação

Ordem: endurecer o protótipo → modularizar → Tauri → IA real → beta. Cada tarefa tem critério de pronto verificável.

### Fase 0.5 — Endurecimento do protótipo (≈ 1 semana)

**Status (11/12/2026):** Fase 0.5 concluída (T1–T10). Itens 1–6, 8, 9 e 11 da seção 1.2 resolvidos (o 7, duas fontes de verdade, fica para a T13). Suíte migrada para pytest: 52 testes, data fixa, dados próprios por teste, CI no GitHub Actions. Fonte: ficou a pilha do sistema (Plus Jakarta Sans só se instalada); embutir o `.woff2` fica para o pacote Tauri.

| Tarefa | Critério de pronto |
|---|---|
| ✅ T1. Escapar/validar cor: aceitar só `#rrggbb` em `valida()` e no seletor; usar `esc()` em todo atributo montado em string. | Teste de import malicioso não executa script; cor inválida volta para `#6d4aff`. |
| ✅ T2. Reescrever `num()` para pt-BR: ponto como milhar quando seguido de 3 dígitos, vírgula decimal, aceitar `R$`. | Testes: `1.234`→1234, `1.234,56`→1234.56, `37,80`→37.8, `R$ 1.500`→1500, `10.5`→10.5. |
| ✅ T3. Dedup de OFX por `FITID` (guardar `fitid` no lançamento) e, sem `FITID`, por data+valor+descrição. Toast diz "N novos, M ignorados". | Importar o exemplo duas vezes: segunda vez 0 novos. |
| ✅ T4. CSV tolerante: normalizar cabeçalho (sem acento, minúsculo, sinônimos `historico`/`descrição`/`valor (r$)`), aceitar `dd/mm/aaaa`, deduzir tipo pelo sinal quando não há coluna `tipo`, decodificar Latin-1 quando houver bytes inválidos em UTF-8 (vale para OFX também). | CSV de banco do item 4 importa com data ISO, descrição e receita corretas. |
| ✅ T5. `valida()` completo: tipar e corrigir cada campo (arrays, datas `AAAA-MM-DD`, números, enums), descartar item irrecuperável e informar quantos foram descartados. | Arquivo com `sub:null`, `feitos:"x"`, `alvo:"abc"` abre sem erro. |
| ✅ T6. Avisar quando `localStorage` falhar e sugerir salvar em arquivo. | Simular `QuotaExceededError` mostra aviso. |
| ✅ T7. Datas: `addM` limita ao último dia do mês; `parseRapido` rejeita data inexistente. | 31/01 mensal → 28/02 (ou 29); `31/02` não vira prazo. |
| ✅ T8. Fonte local (woff2 embutida) ou pilha do sistema. | App abre offline sem requisição externa. |
| ✅ T9. CSV export: prefixar `'` em células iniciadas por `= + - @`. | Teste de célula com `=1+1`. |
| ✅ T10. Migrar testes para `pytest`, um arquivo por área, fixtures que criam os próprios dados, e adicionar os casos acima. Rodar em GitHub Actions. | CI verde; ≥ 40 casos. |

### Fase 1 — App instalável Tauri 2 (≈ 2–3 semanas)

**Status (11/12/2026):** código da Fase 1 escrito (T11–T18). ✅ = feito e testado; 🟡 = escrito, falta compilar e testar no app real. **Ainda não compilado:** esta máquina não tem Rust nem as Build Tools do Visual Studio; a compilação e os instaladores saem pelo GitHub Actions. Decisões e diferenças em relação ao plano:
- T11 sem Vite: a interface virou `app/index.html` + `css/app.css` + `js/armazenamento.js` + `js/app.js`, servida direto pelo Tauri. Sem etapa de build no front, sem dependências de npm além do CLI do Tauri.
- T13: o núcleo simulado em JavaScript (`testes/test_app_instalado.py`) cobre a conversa interface ↔ núcleo; 12 testes.
- T14: o teste de "matar o processo 100 vezes" foi trocado por testes do núcleo que simulam o `.tmp` esquecido e 200 gravações seguidas sempre com JSON inteiro (`cargo test`). O teste real de queda de energia fica para a verificação dos instaladores.
- Segurança extra: os comandos que leem ou gravam fora do arquivo de dados só aceitam caminhos escolhidos no seletor nativo; CSP sem script inline.
- T17: workflow `instaladores.yml` escrito; ainda não executado. Teste nas distros-alvo (Ubuntu 22.04/24.04, Mint, Fedora) continua pendente.

| Tarefa | Critério de pronto |
|---|---|
| ✅ T11. Separar o HTML em `index.html` + `css/` + `js/` (módulos: `dados`, `importar`, `ia`, `ui/*`) e adotar Vite só como bundler. Sem mudar comportamento. | Testes da fase 0.5 continuam verdes contra o build. |
| 🟡 T12. Criar projeto Tauri 2 (`src-tauri`), CSP estrita (`default-src 'self'`), sem `withGlobalTauri` além do necessário, capabilities mínimas. | Janela abre no Windows 11 e Ubuntu LTS. |
| ✅ T13. Camada de armazenamento: interface `Armazenamento { carregar, salvar }` com duas implementações (navegador = `localStorage`/File System Access; Tauri = comandos Rust). O arquivo passa a ser a **única** fonte de verdade no app. | Editar o `.json` fora do app e reabrir mostra a versão do arquivo. |
| 🟡 T14. Núcleo Rust: `carregar()`, `salvar(dados)` com gravação segura (temporário + `fsync` + `rename`), lock simples, validação de JSON antes de gravar, debounce de 500 ms do lado JS. | Teste que mata o processo durante a gravação 100 vezes: arquivo sempre íntegro. |
| 🟡 T15. Backups: 1 por dia, mantém 7, pasta `backups/` ao lado do arquivo; tela para restaurar. | 8º dia apaga o mais antigo; restaurar funciona. |
| 🟡 T16. Pasta de dados configurável (padrão `%APPDATA%\MeuControle` / `~/.local/share/meu-controle`), detecção de alteração externa (mtime) com aviso. | Mover para pasta do Drive e voltar sem perda. |
| 🟡 T17. Instaladores via GitHub Actions: `windows-latest` (NSIS `.exe`; `.msi` opcional) e `ubuntu-22.04` (`.AppImage`, `.deb`). Testar WebKitGTK no Ubuntu 22.04/24.04, Mint e Fedora; fallback CSS para `light-dark()`/`color-mix()` se preciso. | Instala e abre nas 4 distros-alvo + Windows 10/11. |
| 🟡 T18. Remover `claude.use`, trocar downloads por diálogo nativo de salvar (`tauri-plugin-dialog`). | Exportar JSON/CSV grava onde o usuário escolhe. |

### Fase 2 — IA de verdade (≈ 1–2 semanas)

| Tarefa | Critério de pronto |
|---|---|
| T19. Chave no cofre do sistema (`keyring` crate); migrar e apagar a chave do `localStorage`. | Chave não aparece em nenhum arquivo do usuário. |
| T20. Chamadas HTTP pelo Rust (`reqwest`), com timeout, limite de tamanho e lista fixa de hosts permitidos. | Front não faz `fetch` externo; CSP bloqueia. |
| T21. Atualizar modelos padrão de cada provedor e permitir escolher na lista. | Teste manual com Claude, OpenAI, Gemini e Ollama. |
| T22. Validar a resposta da IA com esquema (tipos, datas, enums, limite de 10 ações) antes de mostrar; manter aprovação manual. | Resposta malformada mostra erro amigável, nada é aplicado. |
| T23. Testes de contrato com respostas gravadas (fixtures) por provedor. | CI cobre parse de cada provedor sem chave real. |

### Fase 3 — Beta fechado (2 semanas)
- T24. Telemetria zero; coletar feedback por formulário externo e log local exportável.
- T25. 5–10 usuários (Windows e Linux), checklist de instalação, canal de suporte.
- Critério: 2 semanas sem perda de dados; bugs críticos zerados.

### Fase 4 — Extras (depois do beta)
Senha/criptografia do arquivo (`age` ou AES-GCM com chave derivada por Argon2) · despesas fixas recorrentes · orçamento por categoria · paginação/virtualização da tabela (item 14) · acessibilidade completa (item 15) · Open Finance via Meu Pluggy opcional.

---

## 3. Ordem sugerida e dependências

```
T1–T9 (paralelas) ──► T10 (testes/CI) ──► T11 (modularizar) ──► T12 ──► T13 ──► T14 ──► T15/T16 ──► T17/T18
                                                                     └──► T19 ──► T20 ──► T21/T22/T23
```

- T1–T5 são bloqueantes para qualquer distribuição.
- T19/T20 dependem só do esqueleto Tauri (T12) e podem correr em paralelo com T14–T16.

## 4. Riscos novos identificados
| Risco | Mitigação |
|---|---|
| Arquivo importado/sincronizado malicioso executando script no app | T1 + T5 + CSP estrita (T12) |
| Extratos com formatos variados por banco | T4 + coleção de arquivos de exemplo reais (anonimizados) nos testes |
| Arquivo alterado por sincronização enquanto o app está aberto | T16 (detecção por mtime + aviso antes de sobrescrever) |
