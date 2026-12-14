/* Onde os dados ficam.
   - App instalado (Tauri): o arquivo .json no disco é a ÚNICA fonte. Quem lê e grava é o núcleo Rust
     (gravação segura, backups diários e aviso de alteração feita fora do app).
   - Navegador (protótipo): localStorage, mais um arquivo opcional escolhido pela pessoa.
   Este arquivo só fala com o núcleo; as regras de negócio continuam em app.js. */
window.Armazenamento = (() => {
  const T = window.__TAURI__;
  if (!T || !T.core || typeof T.core.invoke !== 'function') return { tauri: false };
  const inv = (cmd, args) => T.core.invoke(cmd, args || {});

  /* Gravações em fila: se chegar uma mudança enquanto outra está sendo gravada,
     grava só a mais recente depois. Nada se perde e nunca há duas gravações ao mesmo tempo. */
  let pendente = null, forcarPendente = false, gravando = null;
  async function laco(aviso) {
    while (pendente !== null) {
      const conteudo = pendente, forcar = forcarPendente;
      pendente = null; forcarPendente = false;
      try { aviso({ ok: true, info: await inv('salvar', { conteudo, forcar }) }); }
      catch (e) { aviso({ ok: false, erro: String(e && e.message || e), conteudo }); }
    }
    gravando = null;
  }

  return {
    tauri: true,
    /** {conteudo: string|null, caminho: string} */
    carregar: () => inv('carregar'),
    /** Agenda a gravação. `aviso` recebe {ok, info|erro}. */
    salvar(conteudo, aviso, forcar = false) {
      pendente = conteudo; forcarPendente = forcarPendente || forcar;
      if (!gravando) gravando = laco(aviso);
      return gravando;
    },
    /** true se o arquivo mudou no disco desde a última leitura/gravação deste app. */
    alteradoFora: () => inv('alterado_fora'),
    /** Abre o seletor nativo. modo: 'abrir' | 'salvar'; tipo: 'json' | 'csv' | 'txt'. Devolve o caminho ou null. */
    escolher: (modo, tipo, sugestao) => inv('escolher_arquivo', { modo, tipo, sugestao: sugestao || null }),
    lerArquivo: (caminho) => inv('ler_arquivo', { caminho }),
    /** Passa a usar `caminho` como arquivo de dados (já lido e validado pelo app). */
    usarArquivo: (caminho) => inv('usar_arquivo', { caminho }),
    /** Grava os dados atuais em `caminho` e passa a usar esse arquivo. */
    moverPara: (caminho, conteudo) => inv('mover_para', { caminho, conteudo }),
    gravarTexto: (caminho, conteudo) => inv('gravar_texto', { caminho, conteudo }),
    listarBackups: () => inv('listar_backups'),
    /** `senha` só para backup protegido com uma senha antiga. */
    lerBackup: (nome, senha) => inv('ler_backup', { nome, senha: senha || null }),
    /** Senha do arquivo: desbloquear ao abrir; definir (texto) ou tirar (null) regravando os dados. */
    desbloquear: (senha) => inv('desbloquear', { senha }),
    definirSenha: (senha, conteudo) => inv('definir_senha', { senha, conteudo }),
    /** IA: a chave vai para o cofre do sistema e a chamada é feita pelo núcleo (a interface nunca vê a chave). */
    iaSalvarChave: (prov, chave) => inv('ia_salvar_chave', { prov, chave }),
    iaTemChave: (prov) => inv('ia_tem_chave', { prov }),
    iaApagarChave: (prov) => inv('ia_apagar_chave', { prov }),
    iaChamar: (prov, modelo, url, sistema, texto) => inv('ia_chamar', { prov, modelo, url, sistema, texto }),
    /** Beta: registro local de erros, versão e formulário de feedback. */
    registrar: (nivel, mensagem) => inv('registrar', { nivel, mensagem }),
    lerRegistro: () => inv('ler_registro'),
    versao: () => inv('versao'),
    abrirFeedback: () => inv('abrir_feedback'),
  };
})();
