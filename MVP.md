# Meu Controle — Documento do MVP

App pessoal de **finanças, rotina e tarefas** para **Linux e Windows**, que guarda tudo num arquivo no computador da pessoa. Sem banco de dados e sem servidor.

Versão do documento: 1.1 · 14/12/2026

---

## 1. Resumo

| | |
|---|---|
| **Problema** | Apps de finanças e produtividade pedem conta online, guardam dados na nuvem de terceiros e ficam espalhados em vários apps. |
| **Proposta** | Um app só, instalável, que funciona offline e salva tudo num `.json` que a pessoa controla, com exportação em CSV e JSON. |
| **Público** | Usuário comum de Linux ou Windows, sem conhecimento técnico. |
| **Diferenciais** | Dados 100% locais · senha opcional no arquivo · personalizável (nome, foto, cor) · IA opcional (inclusive local, via Ollama) · importa extrato OFX e CSV do banco. |
| **Situação** | Fases 0 a 4 implementadas (Open Finance retirado do escopo). Instaladores Windows e Linux gerados pelo GitHub Actions. 95 testes da interface e os testes do núcleo Rust passando no CI. Falta o beta com pessoas reais (`BETA.md`). |

---

## 2. Escopo do MVP

### Dentro
| Módulo | Funcionalidades |
|---|---|
| **Visão geral** | Saldo do mês, receitas × despesas, evolução de 6 meses, medidor de orçamento, rotina e tarefas de hoje, últimas transações, gastos por categoria, metas. |
| **Lançamentos** | Adicionar, editar e remover (com desfazer) · busca e filtros por mês e categoria · categoria automática por regras · despesas e receitas fixas lançadas sozinhas todo mês · tabela carregada de 100 em 100. |
| **Orçamento** | Limite mensal por categoria · barra de quanto já foi usado na visão geral · aviso ao lançar um gasto que passa do limite. |
| **Metas** | Valor alvo, quanto já foi guardado, anel de progresso e quanto falta. |
| **Rotina** | Hábitos por período (manhã, tarde, noite) e dias da semana · marcar o dia · sequência de dias seguidos · últimos 7 dias · percentual em 30 dias. |
| **Tarefas** | Listas personalizáveis · grupos por prazo (atrasadas, hoje, 7 dias, depois, sem prazo) · adição rápida (`amanhã !alta #casa`) · subtarefas · notas · repetição diária, semanal ou mensal. |
| **Assistente IA (opcional)** | Claude, ChatGPT, Gemini ou Ollama · pedidos em linguagem natural viram ações que a pessoa **aprova antes** · resumo da semana · categorização automática · quebrar tarefa em passos. |
| **Regras sem IA** | Se a descrição contém uma palavra, o lançamento vai para a categoria definida (offline). |
| **Personalização** | Nome do app, foto (recortada e reduzida para 160 px), cor principal (6 opções prontas ou qualquer outra), tema sistema, claro ou escuro. |
| **Dados** | Arquivo `.json` com salvamento automático · gravação segura e backups diários · senha opcional (AES-256-GCM + Argon2id) · exportar JSON e CSV · importar JSON, CSV e OFX · migração de versões antigas do arquivo. |
| **Beta** | Sem telemetria · registro local de erros · exportar diagnóstico · botão de feedback. |

### Fora do MVP
- Open Finance automático: retirado do escopo (ver seção 6). O caminho é importar OFX e CSV.
- Sincronização entre dispositivos. Alternativa simples: salvar o `.json` numa pasta do Google Drive ou Dropbox.
- App para celular.
- Assinatura digital dos instaladores e atualização automática.

---

## 3. Arquitetura

```
┌──────────────────────── App instalado (Tauri 2) ────────────────────────┐
│  Interface: HTML + CSS + JavaScript (o protótipo atual)                  │
│        │  invoke("salvar", dados)          ▲ dados                       │
│        ▼                                   │                             │
│  Núcleo Rust (pequeno):                                                  │
│   • ler/gravar o .json com gravação segura (temporário → renomear)       │
│   • backups automáticos (últimos 7 dias)                                 │
│   • senha opcional: cifra o arquivo (AES-256-GCM, chave por Argon2id)   │
│   • guardar a chave da IA no cofre do sistema (keyring)                  │
│   • chamadas HTTP para a IA (endereços fixos, timeout, limite de tamanho)│
│   • registro local de erros (nada sai do computador)                     │
└──────────────────────────────────────────────────────────────────────────┘
        │
        ▼
  Windows: %APPDATA%\MeuControle\dados.json
  Linux:   ~/.local/share/meu-controle/dados.json
  (ou outra pasta escolhida pela pessoa, como Drive ou Dropbox)
```

### Modelo de dados (`dados.json`, versão 2)
```json
{
  "versao": 2,
  "config": {
    "nome": "", "moeda": "BRL",
    "categorias": ["Salário", "Moradia", "Alimentação", "..."],
    "listas": ["Pessoal", "Trabalho", "Estudos", "Casa"],
    "regras": [{ "p": "uber", "c": "Transporte" }],
    "auto": { "cat": false, "sub": true, "rot": true },
    "tema": { "app": "Meu Controle", "cor": "#6d4aff", "modo": "", "foto": "data:image/jpeg;base64,..." },
    "orcamentos": { "Alimentação": 900 }
  },
  "lancamentos": [{ "id": "", "data": "2026-12-10", "descricao": "Mercado", "categoria": "Alimentação", "tipo": "despesa", "valor": 560 }],
  "fixas":       [{ "id": "", "descricao": "Aluguel", "categoria": "Moradia", "tipo": "despesa", "valor": 1450, "dia": 8, "inicio": "2026-12", "gerado": "2026-12", "ativa": true }],
  "rotina":      [{ "id": "", "nome": "Ler 20 páginas", "periodo": "noite", "dias": [0,1,2,3,4,5,6], "feitos": ["2026-12-10"] }],
  "tarefas":     [{ "id": "", "titulo": "", "notas": "", "lista": "Pessoal", "prazo": "", "prioridade": "normal", "recorrencia": "", "sub": [{ "t": "", "f": false }], "feito": false, "feitoEm": "" }],
  "metas":       [{ "id": "", "nome": "Reserva", "alvo": 15000, "atual": 6200 }]
}
```
- A chave da IA **nunca** entra nesse arquivo.
- Com senha ativada, o arquivo vira um envelope JSON `{"formato":"meu-controle-protegido","versao":1,"kdf":{...},"nonce":"...","dados":"..."}` com o conteúdo acima cifrado.
- Lançamentos gerados por uma fixa levam `"fixa": "<id>"`; tarefas mensais guardam o dia original em `"diaMes"`.
- CSV de lançamentos: `data;descricao;categoria;tipo;valor`, separador `;`, vírgula decimal e BOM. Abre direto no Excel em português.

---

## 4. Validação do protótipo

Testes automáticos em `testes/` (pytest + Playwright + Chromium, data fixa e dados próprios por teste): **52 de 52 passaram**. Rodam no GitHub Actions a cada push.

| Área | Verificado |
|---|---|
| Finanças | adicionar · editar · remover + desfazer · busca · regra automática (uber → Transporte) · saldo |
| Tarefas | adição rápida (prazo, prioridade, lista) · repetição gera a próxima · subtarefas · filtro por lista |
| Rotina | criar hábito · marcar o dia · sequência de dias seguidos |
| Personalização | nome do app · cor · foto (~3 KB) · tema escuro |
| Dados | sobrevivem ao recarregar · exportar JSON e CSV · ida e volta do CSV (37/37) · OFX · restaurar backup · abrir arquivo da versão 1 |
| IA | sem conexão, avisa e não quebra |
| Volume | 20 mil lançamentos (≈5 anos): arquivo de 2 MB, abre em 0,1 s, busca em 0,06 s |
| Layout | celular com 360 px sem rolagem lateral · sem erros de JavaScript |

**Conclusão:** guardar tudo em JSON sem banco de dados atende com folga ao uso pessoal.

**Bugs encontrados e corrigidos na validação:** clique na cor perdido logo depois de editar o nome do app · formulário de metas estourando a tela no celular · blocos de importação apertados no celular.

**Ainda não validado:**
- Chamada real à IA com chave (só foi testado o caso sem conexão).
- Gravação direta no arquivo pelo seletor do Chrome ou Edge. No app Tauri isso é substituído pelo núcleo Rust.

---

## 5. Stack recomendada para Linux e Windows

### Recomendação: **Tauri 2** (interface web + núcleo em Rust)

| Critério | Tauri 2 | Wails v3 (Go) | Flutter Desktop | Electron |
|---|---|---|---|---|
| Reaproveita o protótipo HTML | ✅ quase inteiro | ✅ quase inteiro | ❌ reescrever em Dart | ✅ inteiro |
| Tamanho do instalador | ~3–10 MB | pequeno | ~20–140 MB | ~80–250 MB |
| Memória parada | ~30–50 MB | baixa | maior (VM do Dart) | ~120–400 MB |
| Maturidade | estável desde fim de 2024 | 3.0 acabou de sair | estável | muito madura |
| Linguagem do núcleo | Rust (pouco código) | Go | Dart | JavaScript |
| Instaladores | `.msi`, `.exe`, `.AppImage`, `.deb`, `.rpm` | NSIS, MSIX, AppImage, deb, rpm | exe, deb, AppImage | todos |

**Por que Tauri:**
1. **Reaproveita a interface pronta.** O protótipo vira o front do app quase sem mudanças.
2. **Instaladores pequenos e leves**, bons para usuário comum e máquinas simples.
3. **Seguro por padrão:** a interface só acessa o que o núcleo libera, como ler e gravar o arquivo de dados.
4. **O núcleo em Rust é pequeno** (gravar arquivo, backup, cofre, HTTP). Não é preciso dominar Rust para isso.

**Alternativas:**
- **Wails v3 (Go)**, se preferir Go a Rust. A 3.0 acabou de sair, então é menos testada que o Tauri 2.
- **Flutter**, se o plano incluir celular com a mesma base. Exige reescrever a interface em Dart.
- **Electron** não é recomendado aqui: é muito pesado para um app de anotações e finanças.

**Pontos de atenção do Tauri:**
- Windows: usa o WebView2, que já vem no Windows 10 (1803+) e 11.
- Linux: usa o WebKitGTK. **Testar a interface nas distribuições-alvo** (Ubuntu LTS, Mint, Fedora), porque o CSS moderno (`light-dark()`, `color-mix()`) depende da versão do WebKitGTK instalada.
- Instaladores de cada sistema são gerados no próprio sistema. Usar **GitHub Actions** com uma máquina Windows e uma Linux.
- `.msi` exige o recurso VBSCRIPT ligado no Windows de build. O `.exe` (NSIS) não tem essa exigência.

---

## 6. Open Finance — retirado do escopo

O app não pode se conectar direto ao Open Finance (só instituições autorizadas pelo Banco Central participam) e os agregadores exigem conta de terceiros por pessoa ou planos caros. **Decisão (14/12/2026):** fica fora do produto. O caminho para trazer os dados do banco é importar o extrato **OFX ou CSV**, que é tolerante aos formatos dos bancos e não duplica lançamentos.

---

## 7. Roteiro

| Fase | Entregas | Critério de pronto |
|---|---|---|
| **0. Protótipo** ✅ | Interface completa, testes automáticos, endurecimento T1–T10 | 52 testes passando |
| **1. App instalável** ✅ | Projeto Tauri 2 · gravação segura · backups · pasta de dados configurável · instaladores Windows e Linux via GitHub Actions | Instaladores gerados no CI; falta abrir nas máquinas-alvo (beta) |
| **2. IA de verdade** ✅ | Chamadas pelo núcleo Rust · chave no cofre · resposta validada · testes de contrato por provedor | Testes com respostas gravadas passando; chamada com chave real fica para o beta |
| **3. Beta fechado** 🟡 | Ferramentas prontas (diagnóstico, feedback, guia `BETA.md`) · falta rodar com 5–10 pessoas | 2 semanas de uso sem perda de dados |
| **4. Extras** ✅ | Senha no arquivo · despesas fixas · orçamento por categoria · tabela paginada · acessibilidade | Testes automáticos passando |

---

## 8. Riscos

| Risco | Mitigação |
|---|---|
| Arquivo corrompido (queda de energia, disco cheio) | Gravar em arquivo temporário e renomear · backups diários · validar o JSON ao abrir |
| Pessoa perde o computador | Opção de salvar na pasta do Drive ou Dropbox · lembrete de exportar o backup |
| Diferenças de renderização no Linux | Testar no WebKitGTK das distros-alvo · ter um CSS alternativo |
| Custo e privacidade da IA | IA opcional · Ollama local · enviar só totais e o pedido, nunca o arquivo inteiro |
| Esquecer a senha do arquivo | Aviso claro antes de ativar; exportar JSON aberto de tempos em tempos |
| Cofre de senhas ausente no Linux (sem GNOME Keyring/KWallet) | O app avisa; a IA fica sem chave, o resto funciona |

---

## 9. Conteúdo deste pacote

```
meu-controle/
├── MVP.md                       este documento
├── LEIA-ME.md                   como instalar, abrir e testar
├── BETA.md                      guia do beta fechado
├── PLANO-IMPLEMENTACAO.md       validação e plano por fases
├── app/                         interface (index.html, css/, js/)
├── src-tauri/                   núcleo Rust do app instalado (Tauri 2)
├── .github/workflows/           testes e instaladores (GitHub Actions)
├── .github/ISSUE_TEMPLATE/      formulários de feedback e de problema do beta
├── testes/                      95 testes da interface (pytest) + testes do núcleo em src-tauri
└── exemplos/
    ├── dados-exemplo.json       arquivo de dados de exemplo para importar
    └── extrato-exemplo.ofx      extrato bancário de exemplo
```
