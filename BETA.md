# Meu Controle — Guia do beta fechado

Este guia é para quem conduz o beta e para quem participa dele. O objetivo do beta é confirmar que o app instalado
funciona no dia a dia de pessoas reais, no Windows e no Linux, **sem perder dados**.

---

## 1. Como o beta funciona

| | |
|---|---|
| **Quem** | 5 a 10 pessoas, misturando Windows 10/11 e Linux (Ubuntu 22.04/24.04, Mint, Fedora). Pelo menos 2 sem conhecimento técnico. |
| **Quanto tempo** | 2 semanas de uso real (lançar gastos, marcar hábitos, usar tarefas). |
| **Critério para encerrar** | 2 semanas seguidas sem perda de dados e sem bugs críticos abertos. |
| **Feedback** | Botão **Configurações › Ajuda e feedback › Enviar feedback**, que abre o formulário no GitHub. |
| **Telemetria** | Nenhuma. O app não envia nada sozinho. O participante decide se manda o diagnóstico. |

**Bug crítico** = perda ou corrupção de dados, app que não abre, senha que não abre o próprio arquivo, valor gravado errado.

---

## 2. Para quem conduz o beta

1. Gere os instaladores: no GitHub, aba **Actions › Instaladores › Run workflow** (ou crie a tag `vX.Y.Z`, que também cria um rascunho de Release com os arquivos).
2. Baixe os arquivos em **Artifacts** (ou no rascunho da Release) e mande para cada participante o arquivo do sistema dele:
   - Windows: `Meu Controle_X.Y.Z_x64-setup.exe` (recomendado) ou o `.msi`.
   - Ubuntu, Mint, Debian: `.deb`. Fedora: `.rpm`. Qualquer distro: `.AppImage`.
3. Mande junto o link deste guia (seção 3) e combine o dia do fim do beta.
4. Toda semana, leia as issues com o rótulo `beta` e responda. Bug crítico tem prioridade sobre qualquer outra coisa.
5. Ao final, preencha a tabela da seção 5.

---

## 3. Para quem participa

### Instalar
- **Windows:** abra o `.exe`. Se aparecer “O Windows protegeu o computador” (o instalador ainda não tem assinatura digital), clique em **Mais informações › Executar assim mesmo**.
- **Ubuntu / Mint:** `sudo apt install ./meu-controle_X.Y.Z_amd64.deb`
- **Fedora:** `sudo dnf install ./meu-controle-X.Y.Z-1.x86_64.rpm`
- **AppImage:** `chmod +x Meu.Controle_X.Y.Z_amd64.AppImage` e abra com dois cliques.

### Roteiro da primeira semana (marque o que funcionou)
- [ ] Abrir o app. Ele começa com dados de exemplo. Apagar em **Configurações › Limpar tudo**.
- [ ] Lançar 5 gastos e 1 receita. Fechar e abrir o app: continuam lá.
- [ ] Cadastrar o aluguel (ou outra conta) em **Lançamentos › Fixas do mês**.
- [ ] Definir um orçamento para Alimentação em **Configurações › Orçamento por categoria** e ver o aviso ao passar dele.
- [ ] Importar o extrato do seu banco (OFX ou CSV) em **Configurações › Conectar bancos**. Importar de novo: nada duplica.
- [ ] Criar 3 hábitos e marcar o dia.
- [ ] Criar tarefas com a adição rápida: `Pagar luz sexta !alta #casa`.
- [ ] **Salvar como…** numa pasta do Google Drive ou Dropbox e continuar usando.
- [ ] Ativar a senha em **Configurações › Senha do arquivo**, fechar e abrir: o app pede a senha.
- [ ] (Opcional) Conectar uma IA em **Assistente IA** e pedir: “gastei 45 no ifood ontem”.
- [ ] Exportar CSV e abrir no Excel ou LibreOffice.

### Se algo der errado
1. **Configurações › Ajuda e feedback › Exportar diagnóstico.** O arquivo tem a versão, o sistema e as mensagens de erro, **não** os seus lançamentos. Abra e confira antes de enviar.
2. **Enviar feedback** e anexe o diagnóstico.
3. Se o arquivo de dados estragar, o app oferece o backup mais recente. Os backups ficam na pasta `backups/` ao lado do arquivo (um por dia, últimos 7).

---

## 4. Onde ficam os dados de cada participante

| Sistema | Arquivo de dados | Registro de erros |
|---|---|---|
| Windows | `%APPDATA%\MeuControle\dados.json` | `%LOCALAPPDATA%\app.meucontrole.desktop\logs\meu-controle.log` |
| Linux | `~/.local/share/meu-controle/dados.json` | `~/.local/share/app.meucontrole.desktop/logs/meu-controle.log` |

A chave de API da IA fica no cofre do sistema (Gerenciador de Credenciais no Windows; GNOME Keyring ou KWallet no Linux), com o nome `meu-controle`.

---

## 5. Resultado do beta (preencher ao final)

| Participante | Sistema | Dias de uso | Perdeu dados? | Bugs abertos | Observações |
|---|---|---|---|---|---|
| | | | | | |

**Decisão:** ☐ pronto para a versão 1.0 ☐ precisa de outra rodada.
