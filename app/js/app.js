{
const $=id=>document.getElementById(id);
const KEY='meu-controle.v1',KEYIA='meu-controle.ia',VERSAO=2;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const hoje=()=>iso(new Date());
const parte=s=>s.split('-').map(Number);
const addD=(s,n)=>{const[y,m,d]=parte(s);return iso(new Date(y,m-1,d+n))};
/* Soma meses sem estourar: 31/01 + 1 mês = 28/02 (ou 29), não 03/03. */
const addM=(s,n)=>{const[y,m,d]=parte(s),ult=new Date(y,m-1+n+1,0).getDate();return iso(new Date(y,m-1+n,Math.min(d,ult)))};
const dow=s=>{const[y,m,d]=parte(s);return new Date(y,m-1,d).getDay()};
const mesDe=(y,m)=>`${y}-${pad(m)}`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
/* Valor digitado ou importado → número. Entende pt-BR (1.234,56), milhar com ponto (1.500), "R$" e en-US (1,234.56). */
const num=v=>{
  if(typeof v==='number')return isFinite(v)?v:0;
  let s=String(v??'').trim().replace(/[^\d,.-]/g,'');const neg=s.startsWith('-');s=s.replace(/-/g,'');
  const c=s.lastIndexOf(','),p=s.lastIndexOf('.');
  if(c>=0&&p>=0)s=c>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else if(c>=0)s=(s.match(/,/g).length>1)?s.replace(/,/g,''):s.replace(',','.');
  else if(p>=0&&((s.match(/\./g).length>1)||/^\d{1,3}\.\d{3}$/.test(s)))s=s.replace(/\./g,'');
  const n=parseFloat(s);return isFinite(n)?(neg?-n:n):0};
const corOk=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():'#6d4aff';
const dataOk=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const[y,m,d]=s.split('-').map(Number),x=new Date(y,m-1,d);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d};
/* Data de extrato/CSV → AAAA-MM-DD ('' se inválida). Aceita ISO, AAAAMMDD (OFX), dd/mm/aaaa, dd/mm/aa, dd-mm-aaaa, dd.mm.aaaa. */
const lerData=v=>{const s=String(v??'').trim();let m,r='';
  if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/)))r=`${m[1]}-${m[2]}-${m[3]}`;
  else if((m=s.match(/^(\d{4})(\d{2})(\d{2})/)))r=`${m[1]}-${m[2]}-${m[3]}`;
  else if((m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})\b/)))r=`${m[3].length===2?'20'+m[3]:m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return dataOk(r)?r:''};
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DL=['D','S','T','Q','Q','S','S'],DN=['dom','seg','ter','qua','qui','sex','sáb'],DNL=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const PER={manha:'Manhã',tarde:'Tarde',noite:'Noite'};
const nomeMes=k=>{const[y,m]=k.split('-');return MESES[+m-1]+'/'+y.slice(2)};
const dBr=d=>d.split('-').reverse().join('/');
const AC=()=>corOk(S&&S.config.tema.cor);
const PAL=['#7c5cff','#ff9f43','#10b981','#3b82f6','#ec4899','#f59e0b','#14b8a6','#8b5cf6','#ef4444','#64748b'];
const corCat=c=>{let h=0;for(const ch of c)h=(h*31+ch.charCodeAt(0))>>>0;return PAL[h%PAL.length]};
const av=c=>{const k=corCat(c);return `<span class="av" style="background:${k}1f;color:${k}">${esc(c.slice(0,1).toUpperCase())}</span>`};
const tag=c=>{const k=corCat(c);return `<span class="tag" style="background:${k}1f;color:${k}">${esc(c)}</span>`};
const ring=(p,s=72,lbl)=>`<svg viewBox="0 0 72 72" width="${s}" height="${s}" role="img" aria-label="${esc(lbl??(p.toFixed(0)+'%'))}"><circle cx="36" cy="36" r="30" fill="none" stroke="var(--v2)" stroke-width="8"/><circle cx="36" cy="36" r="30" fill="none" stroke="${AC()}" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.min(100,p).toFixed(1)} 100" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">${esc(lbl??(p.toFixed(0)+'%'))}</text></svg>`;

function exemplo(){
  const d=new Date(),L=[],T=hoje();
  for(let k=5;k>=0;k--){const x=new Date(d.getFullYear(),d.getMonth()-k,1),p=mesDe(x.getFullYear(),x.getMonth()+1);
    L.push({id:uid(),data:p+'-05',descricao:'Salário',categoria:'Salário',tipo:'receita',valor:4800});
    L.push({id:uid(),data:p+'-08',descricao:'Aluguel',categoria:'Moradia',tipo:'despesa',valor:1450});
    L.push({id:uid(),data:p+'-10',descricao:'Mercado',categoria:'Alimentação',tipo:'despesa',valor:560+(k%3)*70});
    L.push({id:uid(),data:p+'-14',descricao:'Combustível',categoria:'Transporte',tipo:'despesa',valor:240+(k%2)*60});
    L.push({id:uid(),data:p+'-18',descricao:'Curso online',categoria:'Educação',tipo:'despesa',valor:89.9});
    L.push({id:uid(),data:p+'-22',descricao:'Cinema e lanche',categoria:'Lazer',tipo:'despesa',valor:120+k*25});
    if(k%2)L.push({id:uid(),data:p+'-25',descricao:'Freela site',categoria:'Extra',tipo:'receita',valor:600+k*100});}
  const todos=[0,1,2,3,4,5,6],util=[1,2,3,4,5];
  const H=[['Beber 2 litros de água','manha',todos],['Exercício 30 min','manha',util],['Meditar 10 min','manha',todos],['Estudar 1 hora','tarde',util],['Ler 20 páginas','noite',todos],['Revisar gastos do dia','noite',todos]].map(([nome,periodo,dias],i)=>{
    const feitos=[];for(let k=1;k<=20;k++){const dt=addD(T,-k);if(dias.includes(dow(dt))&&(k*7+i*3)%5!==0)feitos.push(dt)}
    if(i<2)feitos.push(T);return{id:uid(),nome,periodo,dias,feitos}});
  const tk=(titulo,lista,prazo,prioridade,extra)=>({id:uid(),titulo,notas:'',lista,prazo,prioridade,recorrencia:'',sub:[],feito:false,feitoEm:'',...extra});
  return{versao:VERSAO,exemplo:true,
    config:{nome:'',moeda:'BRL',categorias:['Salário','Extra','Moradia','Alimentação','Transporte','Educação','Lazer','Saúde','Outros'],listas:['Pessoal','Trabalho','Estudos','Casa'],
      regras:[{p:'ifood',c:'Alimentação'},{p:'uber',c:'Transporte'},{p:'netflix',c:'Lazer'},{p:'farmácia',c:'Saúde'}],auto:{cat:false,sub:true,rot:true},tema:{app:'Meu Controle',cor:'#6d4aff',modo:'',foto:''},orcamentos:{'Alimentação':900,'Lazer':400}},
    lancamentos:L.filter(l=>l.data<=T),rotina:H,fixas:[],
    tarefas:[tk('Pagar fatura do cartão','Pessoal',T,'alta',{recorrencia:'mensal'}),tk('Enviar relatório semanal','Trabalho',addD(T,-1),'alta',{recorrencia:'semanal'}),
      tk('Revisar assinaturas','Pessoal',addD(T,2),'normal',{sub:[{t:'Listar serviços',f:true},{t:'Cancelar o que não uso',f:false},{t:'Anotar economia',f:false}]}),
      tk('Lista do capítulo 4','Estudos',addD(T,1),'normal'),tk('Trocar lâmpada da sala','Casa','','baixa'),
      tk('Agendar revisão do carro','Pessoal',addD(T,9),'normal',{notas:'Pedir orçamento em 2 oficinas'}),
      tk('Separar notas para o IR','Pessoal','','baixa',{feito:true,feitoEm:addD(T,-2)})],
    metas:[{id:uid(),nome:'Reserva de emergência',alvo:15000,atual:6200},{id:uid(),nome:'Notebook novo',alvo:5500,atual:1800},{id:uid(),nome:'Viagem de férias',alvo:4000,atual:3100}]};
}
/* Normaliza qualquer arquivo (atual, versão antiga ou editado à mão) para o formato da versão atual.
   Corrige tipos campo a campo, descarta o que não dá para aproveitar e conta em info.descartados. */
const ehObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const arr=x=>Array.isArray(x)?x:[];
const txt=(x,d='')=>typeof x==='string'?x:(typeof x==='number'||typeof x==='boolean')?String(x):d;
const umDe=(x,lista,d)=>lista.includes(x)?x:d;
const nomes=(x,d)=>{const L=[...new Set(arr(x).map(v=>txt(v).trim()).filter(Boolean))];return L.length?L:d};
function valida(o,info={}){
  if(!ehObj(o)||!Array.isArray(o.lancamentos))throw new Error('arquivo não parece ser do Meu Controle');
  const b=exemplo().config,c=ehObj(o.config)?o.config:{},a=ehObj(c.auto)?c.auto:{},t=ehObj(c.tema)?c.tema:{};
  let desc=0;const ids=new Set(),idNovo=x=>{let id=txt(x).trim();if(!id||ids.has(id))id=uid();ids.add(id);return id};
  const objs=L=>{const A=arr(L),B=A.filter(ehObj);desc+=A.length-B.length;return B};
  const foto=txt(t.foto);
  const config={nome:txt(c.nome).trim(),moeda:umDe(c.moeda,['BRL','USD','EUR'],'BRL'),
    categorias:nomes(c.categorias,b.categorias),listas:nomes(c.listas,b.listas),
    regras:objs(c.regras).map(r=>({p:txt(r.p).trim(),c:txt(r.c).trim()})).filter(r=>r.p&&r.c),
    auto:{cat:typeof a.cat==='boolean'?a.cat:b.auto.cat,sub:typeof a.sub==='boolean'?a.sub:b.auto.sub,rot:typeof a.rot==='boolean'?a.rot:b.auto.rot},
    tema:{app:txt(t.app).trim().slice(0,28)||'Meu Controle',cor:corOk(t.cor),modo:umDe(t.modo,['','light','dark'],''),foto:/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(foto)?foto:''},
    orcamentos:Object.fromEntries(Object.entries(ehObj(c.orcamentos)?c.orcamentos:{}).map(([k,v])=>[k.trim().slice(0,60),Math.abs(num(v))]).filter(([k,v])=>k&&v>0&&v<1e10))};
  const r={versao:VERSAO,config};if(o.exemplo===true)r.exemplo=true;if(typeof o.atualizadoEm==='string')r.atualizadoEm=o.atualizadoEm;
  r.lancamentos=objs(o.lancamentos).map(l=>{const x={id:idNovo(l.id),data:dataOk(l.data)?l.data:(lerData(l.data)||hoje()),descricao:txt(l.descricao).trim(),categoria:txt(l.categoria).trim()||'Outros',tipo:l.tipo==='receita'?'receita':'despesa',valor:Math.abs(num(l.valor))};if(l.fitid)x.fitid=txt(l.fitid);if(l.fixa)x.fixa=txt(l.fixa);return x});
  const mesOk=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
  r.fixas=objs(o.fixas).map(f=>({id:idNovo(f.id),descricao:txt(f.descricao).trim().slice(0,120),categoria:txt(f.categoria).trim()||'Outros',tipo:f.tipo==='receita'?'receita':'despesa',valor:Math.abs(num(f.valor)),
    dia:Number.isInteger(f.dia)&&f.dia>=1&&f.dia<=31?f.dia:1,inicio:mesOk(f.inicio)?f.inicio:hoje().slice(0,7),gerado:mesOk(f.gerado)?f.gerado:'',ativa:f.ativa!==false})).filter(f=>f.descricao&&f.valor>0);
  r.tarefas=objs(o.tarefas).map(k=>({id:idNovo(k.id),titulo:txt(k.titulo).trim()||'Tarefa sem título',notas:txt(k.notas),lista:txt(k.lista).trim()||'Pessoal',prazo:dataOk(k.prazo)?k.prazo:'',
    prioridade:umDe(k.prioridade,['alta','normal','baixa'],'normal'),recorrencia:umDe(k.recorrencia,['','diaria','semanal','mensal'],''),
    sub:objs(k.sub).map(s=>({t:txt(s.t),f:s.f===true})),feito:k.feito===true,feitoEm:dataOk(k.feitoEm)?k.feitoEm:'',
    ...(Number.isInteger(k.diaMes)&&k.diaMes>=1&&k.diaMes<=31&&k.recorrencia==='mensal'?{diaMes:k.diaMes}:{})}));
  r.rotina=objs(o.rotina).map(h=>{const dias=[...new Set(arr(h.dias).map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<7))].sort();
    return{id:idNovo(h.id),nome:txt(h.nome).trim()||'Hábito',periodo:umDe(h.periodo,Object.keys(PER),'manha'),dias:dias.length?dias:[0,1,2,3,4,5,6],feitos:[...new Set(arr(h.feitos).filter(dataOk))]}});
  r.metas=objs(o.metas).map(m=>({id:idNovo(m.id),nome:txt(m.nome).trim()||'Meta',alvo:Math.abs(num(m.alvo)),atual:Math.max(0,num(m.atual))}));
  [...r.lancamentos,...r.fixas].forEach(l=>{if(!config.categorias.includes(l.categoria))config.categorias.push(l.categoria)});
  r.tarefas.forEach(k=>{if(!config.listas.includes(k.lista))config.listas.push(k.lista)});
  info.descartados=desc;return r;
}
const A=window.Armazenamento||{tauri:false};
/* No navegador os dados vêm do localStorage; no app instalado, do arquivo (carregado em iniciar()). */
let S;if(A.tauri)S=exemplo();else try{S=valida(JSON.parse(localStorage.getItem(KEY)))}catch(e){S=exemplo()}
let bloqueado=A.tauri;/* no app, não grava nada até o arquivo ter sido lido com sucesso */
let IA={prov:'',model:'',key:'',url:''};try{IA={...IA,...JSON.parse(localStorage.getItem(KEYIA)||'{}')}}catch(e){}
let editL=null,handle=null,dl=null,undo=null,mesSel=hoje().slice(0,7),listaSel='',vista='visao',edId=null,edSubs=[],limL=100,protegido=false;
const FEEDBACK='https://github.com/Davii-code/meu-controle/issues/new/choose';
/* Registro local de erros (telemetria zero: nada sai do computador sozinho). Sem dados pessoais, só a mensagem do erro. */
const LOG=[];
function registrar(nivel,msg){const m=String(msg).slice(0,500);LOG.push(new Date().toISOString()+' ['+nivel+'] '+m);if(LOG.length>200)LOG.shift();if(A.tauri)A.registrar(nivel,m).catch(()=>{})}
window.addEventListener('error',e=>registrar('erro',(e.message||'erro')+' @'+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)));
window.addEventListener('unhandledrejection',e=>registrar('erro','promessa: '+(e.reason&&e.reason.message||e.reason)));
const fmt=v=>{try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:S.config.moeda}).format(v)}catch(e){return v.toFixed(2)}};

function status(t,s,ok){$('stt').textContent=t;$('sts').textContent=s;$('st').classList.toggle('ok',!!ok)}
const nomeArq=c=>String(c||'').split(/[\\/]/).pop();
function avisoGravacao(r){
  if(r.ok){protegido=!!r.info.protegido;status('Salvo no computador',nomeArq(r.info.caminho)+(protegido?' · protegido por senha':' · salvamento automático'),true);return}
  if(r.erro.includes('ALTERADO_FORA')){conflito();return}
  status('Erro ao gravar',r.erro,false);toast('Não consegui gravar o arquivo: '+r.erro);
}
/* O arquivo mudou no disco por fora (ex.: Drive/Dropbox de outro computador). A pessoa escolhe qual versão fica. */
async function conflito(){
  if(conflito.aberto)return;conflito.aberto=true;
  const usarDoArquivo=await confirma('O arquivo de dados foi alterado fora do app (por exemplo, pelo Drive em outro computador). Confirmar carrega a versão do arquivo e descarta as mudanças feitas aqui desde a última gravação. Cancelar mantém as mudanças daqui e sobrescreve o arquivo.');
  conflito.aberto=false;
  if(usarDoArquivo)await carregarDoArquivo();else A.salvar(JSON.stringify(S,null,2),avisoGravacao,true);
}
async function persist(){
  S.atualizadoEm=new Date().toISOString();
  if(A.tauri){if(!bloqueado)A.salvar(JSON.stringify(S,null,2),avisoGravacao);render();return}
  /* Sem arquivo aberto, o localStorage é a única cópia: se falhar (cota cheia, modo privado), avisar. */
  try{localStorage.setItem(KEY,JSON.stringify(S));if(persist.falhou&&!handle)status('Só neste navegador','Salve num arquivo para guardar no computador.',false);persist.falhou=false}
  catch(e){registrar('erro','localStorage: '+e.name);if(!handle){status('Não foi salvo','O espaço do navegador acabou. Use “Salvar em arquivo” agora.',false);if(!persist.falhou)setTimeout(()=>toast('Não consegui salvar no navegador. Clique em “Salvar em arquivo” para não perder dados.'),0)}persist.falhou=true}
  if(handle){try{const w=await handle.createWritable();await w.write(JSON.stringify(S,null,2));await w.close();status('Salvo no computador',handle.name+' · salvamento automático',true)}catch(e){status('Erro ao gravar','Não consegui gravar em '+handle.name,false)}}
  render();
}
function toast(msg,u){$('tMsg').textContent=msg;undo=u||null;$('tUndo').hidden=!u;$('toast').hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').hidden=true,5000)}
$('tUndo').onclick=()=>{if(undo){S=undo;undo=null;persist();$('toast').hidden=true}};
/* Diálogos: foco vai para dentro ao abrir, fica preso nele (Tab) e volta para onde estava ao fechar. */
const pilhaFoco=[];
function abrirDlg(id,foco){const d=$(id);if(d.hidden){pilhaFoco.push(document.activeElement);d.hidden=false}(foco?$(foco):d.querySelector('input,select,textarea,button'))?.focus()}
function fecharDlg(id){const d=$(id);if(d.hidden)return;d.hidden=true;const f=pilhaFoco.pop();if(f&&f.focus&&document.contains(f))f.focus()}
document.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const d=[...document.querySelectorAll('.dlg')].reverse().find(x=>!x.hidden);if(!d)return;
  const F=[...d.querySelectorAll('button,input,select,textarea,a[href]')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!F.length)return;const a=F[0],z=F.at(-1);
  if(!d.contains(document.activeElement)){e.preventDefault();a.focus()}else if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});
function confirma(msg){return new Promise(r=>{$('dMsg').textContent=msg;abrirDlg('dlg','dNo');$('dYes').onclick=()=>{fecharDlg('dlg');r(true)};$('dNo').onclick=()=>{fecharDlg('dlg');r(false)}})}
/* Pede uma senha. Resolve com o texto digitado (o diálogo continua aberto: quem chamou fecha) ou null se cancelar. */
function pedirSenha(o){return new Promise(res=>{
  $('pwH').textContent=o.titulo;$('pwMsg').textContent=o.msg;$('pwSenha').value='';$('pwErro').textContent=o.erro||'';$('pwErro').hidden=!o.erro;
  $('pwNo').hidden=!o.cancelar;$('pwOutro').hidden=!o.outro;$('pwOk').textContent=o.botao||'Desbloquear';abrirDlg('pwDlg','pwSenha');
  $('pwF').onsubmit=e=>{e.preventDefault();const v=$('pwSenha').value;if(v)res(v)};
  $('pwNo').onclick=()=>{fecharDlg('pwDlg');res(null)};
  $('pwOutro').onclick=()=>{fecharDlg('pwDlg');res(null);$('bOpen').click()}})}
const snap=()=>JSON.parse(JSON.stringify(S));

/* ---------- arquivos ---------- */
async function baixar(nome,txt,mime){
  if(A.tauri){try{const c=await A.escolher('salvar',nome.split('.').pop(),nome);if(!c)return;await A.gravarTexto(c,txt);toast('Arquivo salvo: '+nomeArq(c))}catch(e){toast('Não consegui salvar: '+e)}return}
  if(dl){try{await dl.save({filename:nome,data:txt});toast('Arquivo '+nome+' gerado');return}catch(e){toast('Download cancelado ou bloqueado');return}}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:mime}));a.download=nome;document.body.append(a);a.click();a.remove();toast('Arquivo '+nome+' gerado')}catch(e){toast('Este ambiente não permite download')}
}
const csvCel=v=>{v=String(v);return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
/* Texto que começa com = + - @ vira fórmula no Excel: prefixar apóstrofo (removido de volta ao importar). */
const csvTxt=v=>{v=String(v);return /^[=+\-@\t\r]/.test(v)?"'"+v:v};
const csvDesTxt=v=>String(v??'').replace(/^'(?=[=+\-@\t\r])/,'');
function paraCsv(){return '﻿data;descricao;categoria;tipo;valor\n'+S.lancamentos.map(l=>[l.data,csvTxt(l.descricao),csvTxt(l.categoria),l.tipo,l.valor.toFixed(2).replace('.',',')].map(csvCel).join(';')).join('\n')}
function lerCsv(t){
  t=t.replace(/^﻿/,'');const sep=t.split('\n')[0].includes(';')?';':',';const rows=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"')q=true;else if(ch===sep){r.push(c);c=''}else if(ch==='\n'){r.push(c.replace(/\r$/,''));rows.push(r);r=[];c=''}else c+=ch}
  if(c||r.length){r.push(c);rows.push(r)}
  if(!rows.length)throw new Error('arquivo vazio');
  /* Cabeçalho sem acento e em minúsculas; aceita os nomes que os bancos costumam usar. */
  const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\(.*?\)|r\$/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
  const h=rows.shift().map(norm);
  const col=(...nomes)=>{let i=h.findIndex(x=>nomes.includes(x));if(i<0)i=h.findIndex(x=>nomes.some(n=>x.startsWith(n+' ')));return i};
  const iD=col('data','date','dt','data lancamento','data do lancamento','data movimento'),iDesc=col('descricao','historico','description','title','titulo','memo','estabelecimento','lancamento','detalhes'),
    iC=col('categoria','category'),iT=col('tipo','type','natureza'),iV=col('valor','amount','value','quantia'),iCr=col('credito','entrada','entradas'),iDb=col('debito','saida','saidas');
  if(iD<0||(iV<0&&iCr<0&&iDb<0))throw new Error('o CSV precisa ter colunas de data e valor');
  const out=[];let ign=0;
  for(const x of rows){if(x.every(c=>!String(c).trim()))continue;
    const data=lerData(x[iD]);let v=iV>=0?num(x[iV]):(num(x[iCr])||0)-Math.abs(num(x[iDb])||0);
    if(!data||!v){ign++;continue}
    const tp=iT>=0?norm(x[iT]):'',desc=csvDesTxt(iDesc>=0?String(x[iDesc]||'').trim():'')||'Sem descrição';
    const tipo=/^(receita|credito|entrada|c)$/.test(tp)?'receita':/^(despesa|debito|saida|d)$/.test(tp)?'despesa':(v<0?'despesa':'receita');
    out.push({data,descricao:desc,categoria:(iC>=0&&csvDesTxt(String(x[iC]||'').trim()))||regra(desc)||'Outros',tipo,valor:Math.abs(v)})}
  out.ignoradas=ign;return out;
}
function lerOfx(t){
  const out=[];let ign=0;const tg=(b,n)=>{const m=b.match(new RegExp('<'+n+'>([^<\\r\\n]*)','i'));return m?m[1].trim():''};
  const conta=tg(t,'ACCTID');
  for(const b of t.split(/<STMTTRN>/i).slice(1)){const v=parseFloat(tg(b,'TRNAMT').replace(',','.')),data=lerData(tg(b,'DTPOSTED'));if(!isFinite(v)||!v||!data){ign++;continue}
    const desc=tg(b,'MEMO')||tg(b,'NAME')||'Sem descrição',fit=tg(b,'FITID');
    const l={data,descricao:desc,categoria:regra(desc)||'Outros',tipo:v<0?'despesa':'receita',valor:Math.abs(v)};if(fit)l.fitid=(conta?conta+':':'')+fit;out.push(l)}
  out.ignoradas=ign;return out;
}
/* Assinatura para achar o mesmo lançamento importado de novo (extrato sem FITID ou CSV). */
const assinatura=l=>[l.data,l.tipo,l.valor.toFixed(2),l.descricao.trim().toLowerCase()].join('|');
function importarLanc(L,u,origem){
  const V=valida({lancamentos:L}).lancamentos,fits=new Set(),conta=new Map();
  S.lancamentos.forEach(l=>{if(l.fitid)fits.add(l.fitid);const k=assinatura(l);conta.set(k,(conta.get(k)||0)+1)});
  const novos=V.filter(l=>{
    if(l.fitid&&fits.has(l.fitid))return false;
    const k=assinatura(l),n=conta.get(k)||0;if(!l.fitid&&n>0){conta.set(k,n-1);return false}
    if(l.fitid)fits.add(l.fitid);return true});
  const rep=V.length-novos.length,ign=L.ignoradas||0;
  S.lancamentos.push(...novos);novos.forEach(l=>{if(!S.config.categorias.includes(l.categoria))S.config.categorias.push(l.categoria)});if(novos.length)delete S.exemplo;
  toast(`${novos.length} lançamento${novos.length===1?'':'s'} importado${novos.length===1?'':'s'} de ${origem}`+(rep?` · ${rep} já existia${rep===1?'':'m'}`:'')+(ign?` · ${ign} linha${ign===1?'':'s'} ignorada${ign===1?'':'s'}`:''),novos.length?u:null);persist()}
/* Bancos ainda exportam em Windows-1252: tenta UTF-8 e cai para 1252 se os bytes não forem UTF-8 válido. */
async function textoDe(f){const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(e){return new TextDecoder('windows-1252').decode(b)}}

$('bOpen').onclick=async()=>{
  if(A.tauri){try{const c=await A.escolher('abrir','json');if(!c)return;const info={},bruto=JSON.parse(await A.lerArquivo(c));
    if(bruto&&bruto.formato==='meu-controle-protegido'){await A.usarArquivo(c);await carregarDoArquivo();return}
    S=valida(bruto,info);delete S.exemplo;await A.usarArquivo(c);bloqueado=false;protegido=false;status('Salvo no computador',nomeArq(c)+' · salvamento automático',true);render();toast('Arquivo aberto: '+nomeArq(c))}catch(e){toast('Não deu para abrir: '+(e.message||e))}return}
  if(window.showOpenFilePicker){try{const[h]=await showOpenFilePicker({types:[{description:'Dados',accept:{'application/json':['.json']}}]});S=valida(JSON.parse(await (await h.getFile()).text()));delete S.exemplo;handle=h;await persist();toast('Arquivo aberto: '+h.name);return}catch(e){if(e.name==='AbortError')return}}
  $('imp').click();
};
$('bSave').onclick=async()=>{
  if(A.tauri){try{const c=await A.escolher('salvar','json','meu-controle.json');if(!c)return;const r=await A.moverPara(c,JSON.stringify(S,null,2));bloqueado=false;protegido=!!r.protegido;status('Salvo no computador',nomeArq(r.caminho)+(protegido?' · protegido por senha':' · salvamento automático'),true);toast('Agora os dados ficam em '+r.caminho)}catch(e){toast('Não consegui salvar: '+(e.message||e))}return}
  if(window.showSaveFilePicker){try{handle=await showSaveFilePicker({suggestedName:'meu-controle.json',types:[{description:'Dados',accept:{'application/json':['.json']}}]});await persist();toast('Salvando automaticamente em '+handle.name);return}catch(e){if(e.name==='AbortError')return}}
  baixar('meu-controle.json',JSON.stringify(S,null,2),'application/json');
};
$('eJson').onclick=()=>baixar('meu-controle-backup-'+hoje()+'.json',JSON.stringify(S,null,2),'application/json');
$('eCsv').onclick=()=>baixar('lancamentos-'+hoje()+'.csv',paraCsv(),'text/csv');
async function lerArquivo(e){
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const t=await textoDe(f),u=snap(),n=f.name.toLowerCase();
    if(n.endsWith('.ofx'))importarLanc(lerOfx(t),u,'extrato OFX');
    else if(n.endsWith('.csv'))importarLanc(lerCsv(t),u,'CSV');
    else{const info={};S=valida(JSON.parse(t),info);delete S.exemplo;toast('Dados importados de '+f.name+(info.descartados?` · ${info.descartados} item(ns) inválido(s) descartado(s)`:''),u);persist()}}catch(err){toast('Não deu para importar: '+err.message)}
}
$('imp').onchange=lerArquivo;$('impOfx').onchange=lerArquivo;
$('clr').onclick=async()=>{if(await confirma('Apagar todos os lançamentos, hábitos, tarefas e metas? Você pode desfazer logo em seguida.')){const u=snap();S={...S,lancamentos:[],tarefas:[],metas:[],rotina:[]};delete S.exemplo;persist();toast('Tudo limpo',u)}};

/* ---------- regras e IA ---------- */
const regra=desc=>{const d=String(desc||'').toLowerCase();return (S?.config.regras||[]).find(r=>r.p&&d.includes(r.p.toLowerCase()))?.c||''};
/* Provedores: nome, descrição, modelo padrão e sugestões (a pessoa pode digitar outro). */
const PROV={anthropic:['Claude','Anthropic','claude-haiku-5-5',['claude-haiku-5-5','claude-sonnet-5-5','claude-opus-5-5']],
  openai:['ChatGPT','OpenAI','gpt-5-mini',['gpt-5-mini','gpt-5','gpt-5-nano','gpt-4.1-mini']],
  gemini:['Gemini','Google','gemini-2.5-flash',['gemini-2.5-flash','gemini-2.5-flash-lite','gemini-2.5-pro']],
  ollama:['Ollama','Local, sem internet','llama3.2',['llama3.2','qwen3','gemma3','mistral']]};
const IAERRO='A IA respondeu num formato inesperado. Nada foi aplicado.';
async function chamarIA(system,user){
  if(!IA.prov)throw new Error('Conecte uma IA na aba Assistente IA');
  const m=IA.model||PROV[IA.prov][2];
  /* App instalado: o núcleo Rust busca a chave no cofre do sistema e faz a chamada (endereços fixos, timeout, limite de tamanho). */
  if(A.tauri){try{return await A.iaChamar(IA.prov,m,IA.url||'',system,user)}catch(e){const t=String(e&&e.message||e);throw new Error(t==='SEM_CHAVE'?'falta a chave de API: cole na aba Assistente IA':t)}}
  let r,j;
  try{
    if(IA.prov==='anthropic'){r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':IA.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:m,max_tokens:1200,system,messages:[{role:'user',content:user}]})});j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.content.map(c=>c.text||'').join('')}
    if(IA.prov==='openai'){r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+IA.key},body:JSON.stringify({model:m,messages:[{role:'system',content:system},{role:'user',content:user}]})});j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.choices[0].message.content}
    if(IA.prov==='gemini'){r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(m)+':generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':IA.key},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:user}]}]})});j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.candidates[0].content.parts.map(p=>p.text).join('')}
    r=await fetch((IA.url||'http://localhost:11434').replace(/\/$/,'')+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:m,stream:false,messages:[{role:'system',content:system},{role:'user',content:user}]})});j=await r.json();if(!r.ok)throw new Error(j.error||r.status);return j.message.content;
  }catch(e){if(e instanceof TypeError)throw new Error('sem acesso à rede daqui. Na página publicada a conexão externa é bloqueada: use o arquivo offline ou o app instalado.');throw e}
}
/* Tira o JSON do meio do texto (a IA às vezes cerca com ```json). Falha com mensagem amigável. */
const jsonDe=t=>{const x=String(t??''),a=x.indexOf('{'),b=x.lastIndexOf('}');if(a<0||b<a)throw new Error(IAERRO);try{return JSON.parse(x.slice(a,b+1))}catch(e){throw new Error(IAERRO)}};
/* Confere cada ação proposta pela IA (tipos, datas, enums, tamanhos) antes de mostrar. O que não passa é descartado. */
function acaoValida(a){
  if(!ehObj(a))return null;
  if(a.tipo==='lancamento'){const d=txt(a.descricao).trim().slice(0,120),v=Math.abs(num(a.valor));if(!d||!(v>0)||v>1e9)return null;
    return{tipo:'lancamento',descricao:d,valor:Math.round(v*100)/100,mov:a.mov==='receita'?'receita':'despesa',categoria:S.config.categorias.includes(a.categoria)?a.categoria:(regra(d)||'Outros'),data:dataOk(a.data)?a.data:hoje()}}
  if(a.tipo==='tarefa'){const t=txt(a.titulo).trim().slice(0,200);if(!t)return null;
    return{tipo:'tarefa',titulo:t,prazo:dataOk(a.prazo)?a.prazo:'',prioridade:umDe(a.prioridade,['alta','normal','baixa'],'normal'),lista:txt(a.lista).trim().slice(0,40)||'Pessoal'}}
  if(a.tipo==='habito'){const n=txt(a.nome).trim().slice(0,80);if(!n)return null;const dias=[...new Set(arr(a.dias).map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<7))].sort();
    return{tipo:'habito',nome:n,periodo:umDe(a.periodo,Object.keys(PER),'manha'),dias:dias.length?dias:[0,1,2,3,4,5,6]}}
  return null}
function respostaIA(r){
  if(!ehObj(r))throw new Error(IAERRO);
  const L=arr(r.acoes),ok=L.slice(0,10).map(acaoValida).filter(Boolean);
  return{resposta:txt(r.resposta).trim().slice(0,500)||'Pronto.',acoes:ok,descartadas:L.length-ok.length}}
function iaStatus(t,c){$('iaSt').textContent=t;$('iaSt').className='pill '+(c||'')}
function camposIA(p){
  $('iaModel').placeholder=p?PROV[p][2]:'Escolha um provedor';$('iaKeyL').hidden=p==='ollama';$('iaUrlL').hidden=p!=='ollama';
  $('iaModelos').innerHTML=p?PROV[p][3].map(m=>`<option value="${esc(m)}">`).join(''):'';
  $('iaKeySt').textContent='';
  if(A.tauri&&p&&p!=='ollama')A.iaTemChave(p).then(t=>{$('iaKeySt').textContent=t?'Já existe uma chave guardada no cofre. Cole outra só se quiser trocar.':''}).catch(e=>{$('iaKeySt').textContent=String(e)});
}
function renderIA(){
  $('iaProv').innerHTML=Object.entries(PROV).map(([k,[n,s]])=>`<label><input type="radio" name="prov" value="${k}" ${IA.prov===k?'checked':''}><span>${esc(n)}<small>${esc(s)}</small></span></label>`).join('');
  camposIA(document.querySelector('[name=prov]:checked')?.value||IA.prov);
  if(document.activeElement!==$('iaModel'))$('iaModel').value=IA.model||'';
  if(document.activeElement!==$('iaUrl'))$('iaUrl').value=IA.url||'';
  if(IA.prov)iaStatus('Conectada: '+PROV[IA.prov][0],'ok');else iaStatus('Desligada');
}
const gravarIA=()=>{try{localStorage.setItem(KEYIA,JSON.stringify(A.tauri?{prov:IA.prov,model:IA.model,url:IA.url}:IA))}catch(e){}};
/* App instalado: chave antiga que estava no localStorage vai para o cofre e some do navegador interno. */
async function migrarChaveIA(){
  if(!A.tauri||!IA.key)return;
  try{if(IA.prov&&IA.prov!=='ollama')await A.iaSalvarChave(IA.prov,IA.key);IA.key='';gravarIA()}catch(e){toast('Não consegui mover a chave da IA para o cofre do sistema: '+e)}}
$('iaProv').addEventListener('change',()=>camposIA(document.querySelector('[name=prov]:checked').value));
$('iaSalvar').onclick=async()=>{const p=document.querySelector('[name=prov]:checked')?.value;if(!p){toast('Escolha um provedor');return}
  const chave=$('iaKey').value.trim();
  if(A.tauri){
    try{if(chave&&p!=='ollama')await A.iaSalvarChave(p,chave);else if(p!=='ollama'&&!await A.iaTemChave(p)){toast('Cole a chave de API');return}}
    catch(e){toast(String(e));return}
    IA={prov:p,model:$('iaModel').value.trim(),key:'',url:$('iaUrl').value.trim()};
  }else{
    if(p!=='ollama'&&!chave&&IA.prov!==p){toast('Cole a chave de API');return}
    IA={prov:p,model:$('iaModel').value.trim(),key:chave||(IA.prov===p?IA.key:''),url:$('iaUrl').value.trim()};
  }
  gravarIA();$('iaKey').value='';renderIA();toast(A.tauri?'Conexão salva. A chave está no cofre do sistema.':'Conexão salva neste computador')};
$('iaDesl').onclick=async()=>{if(A.tauri)for(const p of Object.keys(PROV))if(p!=='ollama')await A.iaApagarChave(p).catch(()=>{});
  IA={prov:'',model:'',key:'',url:''};try{localStorage.removeItem(KEYIA)}catch(e){}renderIA();toast(A.tauri?'IA desconectada e chaves apagadas do cofre':'IA desconectada')};
$('iaTestar').onclick=async()=>{iaStatus('Testando…');try{await chamarIA('Responda apenas: ok','teste');iaStatus('Funcionando','ok')}catch(e){iaStatus('Falhou','err');toast('Não conectou: '+e.message)}};
const EX=['gastei 45 no ifood ontem','cria tarefa pagar luz sexta, prioridade alta','quero criar o hábito de alongar toda manhã','recebi 800 de freela hoje'];
$('iaEx').innerHTML=EX.map(e=>`<button type="button" data-ex="${esc(e)}">${esc(e)}</button>`).join('');
$('iaEx').onclick=e=>{const b=e.target.closest('[data-ex]');if(b){$('iaCmd').value=b.dataset.ex;$('iaCmd').focus()}};
let propostas=[];
function iaSaida(html){$('iaOut').hidden=false;$('iaOut').innerHTML=html}
$('iaEnviar').onclick=async()=>{
  const cmd=$('iaCmd').value.trim();if(!cmd)return;iaSaida('<div class="out">Pensando…</div>');
  const sys=`Você é o assistente do app Meu Controle (finanças, rotina e tarefas). Hoje é ${hoje()} (${DNL[new Date().getDay()]}). Categorias: ${S.config.categorias.join(', ')}. Listas de tarefas: ${S.config.listas.join(', ')}.
Converta o pedido em ações. Responda SOMENTE com JSON: {"resposta":"frase curta em português","acoes":[...]}.
Ações possíveis:
{"tipo":"lancamento","descricao":"","valor":0,"mov":"despesa|receita","categoria":"uma das categorias","data":"AAAA-MM-DD"}
{"tipo":"tarefa","titulo":"","prazo":"AAAA-MM-DD ou vazio","prioridade":"alta|normal|baixa","lista":"uma das listas"}
{"tipo":"habito","nome":"","periodo":"manha|tarde|noite","dias":[0-6, 0=domingo]}`;
  try{const r=respostaIA(jsonDe(await chamarIA(sys,cmd)));propostas=r.acoes;
    iaSaida(`<div class="out">${esc(r.resposta)}${r.descartadas?`<br><small>${r.descartadas} sugestão(ões) incompleta(s) foi(ram) ignorada(s).</small>`:''}</div>`+(propostas.length?`<div style="margin-top:10px">${propostas.map((a,i)=>`<label class="act"><input type="checkbox" checked data-p="${i}"><span>${descAcao(a)}</span></label>`).join('')}</div><div class="btns" style="margin-top:10px"><button class="pri" id="iaAplicar">Aplicar selecionadas</button></div>`:''));
  }catch(e){iaSaida(`<div class="out">Não deu: ${esc(e.message)}</div>`)}
};
function descAcao(a){
  if(a.tipo==='lancamento')return `<b>Lançamento</b> · ${esc(a.descricao)} · ${a.mov==='receita'?'+':'−'} ${esc(fmt(a.valor))} · ${esc(a.categoria)} · ${esc(dBr(a.data))}`;
  if(a.tipo==='tarefa')return `<b>Tarefa</b> · ${esc(a.titulo)}${a.prazo?' · até '+esc(dBr(a.prazo)):''} · ${esc(a.prioridade||'normal')} · ${esc(a.lista||'Pessoal')}`;
  if(a.tipo==='habito')return `<b>Hábito</b> · ${esc(a.nome)} · ${esc(PER[a.periodo]||'Manhã')} · ${esc((a.dias||[]).map(d=>DN[d]).join(', ')||'todo dia')}`;
  return esc(JSON.stringify(a));
}
$('iaOut').addEventListener('click',e=>{if(e.target.id!=='iaAplicar')return;const u=snap();let n=0;
  document.querySelectorAll('[data-p]').forEach(c=>{if(!c.checked)return;const a=propostas[+c.dataset.p];n++;
    if(a.tipo==='lancamento')S.lancamentos.push({id:uid(),data:a.data,descricao:a.descricao,categoria:a.categoria,tipo:a.mov,valor:a.valor});
    if(a.tipo==='tarefa'){if(!S.config.listas.includes(a.lista))S.config.listas.push(a.lista);S.tarefas.push({id:uid(),titulo:a.titulo,notas:'',lista:a.lista,prazo:a.prazo,prioridade:a.prioridade,recorrencia:'',sub:[],feito:false,feitoEm:''})}
    if(a.tipo==='habito')S.rotina.push({id:uid(),nome:a.nome,periodo:a.periodo,dias:a.dias,feitos:[]});
  });delete S.exemplo;iaSaida(`<div class="out">${n} ação(ões) aplicada(s).</div>`);toast('Aplicado pelo assistente',u);persist()});
$('iaResumo').onclick=async()=>{
  iaSaida('<div class="out">Montando o resumo…</div>');
  const T=hoje(),ini=addD(T,-6),L=S.lancamentos.filter(l=>l.data>=ini&&l.data<=T),by={};L.filter(l=>l.tipo==='despesa').forEach(l=>by[l.categoria]=(by[l.categoria]||0)+l.valor);
  let prog=0,tot=0;S.rotina.forEach(h=>{for(let k=0;k<7;k++){const d=addD(T,-k);if(h.dias.includes(dow(d))){tot++;if(h.feitos.includes(d))prog++}}});
  const dados={periodo:ini+' a '+T,receitas:soma(L,'receita'),despesas:soma(L,'despesa'),despesas_por_categoria:by,habitos_cumpridos:prog+' de '+tot,tarefas_pendentes:S.tarefas.filter(t=>!t.feito).length,tarefas_atrasadas:S.tarefas.filter(t=>!t.feito&&t.prazo&&t.prazo<T).length,tarefas_concluidas_semana:S.tarefas.filter(t=>t.feito&&t.feitoEm>=ini).length};
  try{const r=await chamarIA('Você é um coach financeiro e de produtividade gentil e direto. Escreva em português do Brasil, no máximo 6 linhas curtas, com 1 destaque positivo, 1 ponto de atenção e 1 sugestão prática para a próxima semana. Sem markdown.',JSON.stringify(dados));iaSaida(`<div class="out">${esc(r)}</div>`)}catch(e){iaSaida(`<div class="out">Não deu: ${esc(e.message)}</div>`)}
};
['auCat','auSub','auRot'].forEach((id,i)=>$(id).onchange=e=>{S.config.auto[['cat','sub','rot'][i]]=e.target.checked;persist()});
$('fR').onsubmit=e=>{e.preventDefault();S.config.regras.push({p:$('rP').value.trim(),c:$('rC').value});$('rP').value='';persist()};

/* ---------- lançamentos e metas ---------- */
$('lData').value=hoje();
$('fL').onsubmit=async e=>{e.preventDefault();const v=num($('lVal').value);if(v<=0){toast('Informe um valor maior que zero');return}
  if(editL){const l=S.lancamentos.find(x=>x.id===editL);if(!l){sairEdicao();toast('Esse lançamento não existe mais');return}{const c=$('lCat').value;Object.assign(l,{data:$('lData').value,descricao:$('lDesc').value.trim(),categoria:c||regra($('lDesc').value)||l.categoria,tipo:document.querySelector('[name=tipo]:checked').value,valor:v})}sairEdicao();toast('Lançamento atualizado');persist();return}
  const desc=$('lDesc').value.trim();let cat=$('lCat').value,via='';
  if(!cat){cat=regra(desc);via=cat?'pela regra':''}
  const l={id:uid(),data:$('lData').value,descricao:desc,categoria:cat||'Outros',tipo:document.querySelector('[name=tipo]:checked').value,valor:v};
  S.lancamentos.push(l);delete S.exemplo;$('lDesc').value='';$('lVal').value='';$('lDesc').focus();
  if(!cat&&S.config.auto.cat&&IA.prov){toast('Categorizando com IA…');persist();
    try{const r=(await chamarIA('Responda só com o nome exato de uma destas categorias: '+S.config.categorias.join(', '),desc)).trim();const k=S.config.categorias.find(c=>r.toLowerCase().includes(c.toLowerCase()));if(k){l.categoria=k;toast('IA categorizou como '+k);persist()}}catch(err){toast('IA indisponível: ficou em Outros')}
  }else{toast((via?'Adicionado em '+l.categoria+' '+via:'Lançamento adicionado')+avisoOrc(l));persist()}
};
function sairEdicao(){editL=null;$('lBtn').textContent='Adicionar';$('lCancel').hidden=true;$('lDesc').value='';$('lVal').value='';$('lData').value=hoje();$('lCat').value='';document.querySelector('[name=tipo][value=despesa]').checked=true;$('lTit').textContent='Novo lançamento'}
$('lCancel').onclick=sairEdicao;
function editarL(id){const l=S.lancamentos.find(x=>x.id===id);if(!l)return;editL=id;$('lDesc').value=l.descricao;$('lVal').value=l.valor.toFixed(2).replace('.',',');$('lData').value=l.data;$('lCat').value=l.categoria;document.querySelector(`[name=tipo][value=${l.tipo}]`).checked=true;$('lBtn').textContent='Salvar';$('lTit').textContent='Editando lançamento';$('lCancel').hidden=false;$('fL').scrollIntoView({block:'center'});$('lDesc').focus()}
$('fM').onsubmit=e=>{e.preventDefault();if(!(num($('mAlvo').value)>0)){toast('Informe um valor alvo maior que zero');return}S.metas.push({id:uid(),nome:$('mNome').value.trim(),alvo:num($('mAlvo').value),atual:num($('mAtual').value)});$('mNome').value=$('mAlvo').value=$('mAtual').value='';persist()};
$('fC').onsubmit=e=>{e.preventDefault();const c=$('cNova').value.trim();if(c&&!S.config.categorias.includes(c))S.config.categorias.push(c);$('cNova').value='';persist()};
$('cNome').onchange=e=>{S.config.nome=e.target.value.trim();persist()};
$('cMoeda').onchange=e=>{S.config.moeda=e.target.value;persist()};
const mudaMes=n=>{mesSel=addM(mesSel+'-01',n).slice(0,7);render()};
$('mAnt').onclick=()=>mudaMes(-1);$('mProx').onclick=()=>mudaMes(1);

/* ---------- filtros dos lançamentos ---------- */
const semAcento=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const PERIODOS=[['@mes','Este mês'],['@ant','Mês passado'],['@prox','Próximo mês'],['@3m','Últimos 3 meses'],['@ano','Este ano'],['@datas','Escolher datas…']];
/* Período escolhido → [de, até] (datas ISO, inclusive); '' = sem limite. */
function intervalo(v){
  const ini=hoje().slice(0,7)+'-01',mes=d=>[d,addD(addM(d,1),-1)];
  if(v==='@mes')return mes(ini);if(v==='@ant')return mes(addM(ini,-1));if(v==='@prox')return mes(addM(ini,1));
  if(v==='@3m')return[addM(ini,-2),mes(ini)[1]];if(v==='@ano')return[ini.slice(0,4)+'-01-01',ini.slice(0,4)+'-12-31'];
  if(v==='@datas'){const a=$('fDe').value,b=$('fAte').value;return a&&b&&a>b?[b,a]:[a,b]}
  return v?mes(v+'-01'):['','']}
const valorOuNulo=id=>$(id).value.trim()?Math.abs(num($(id).value)):null;
function filtros(){const[de,ate]=intervalo($('fMes').value);let min=valorOuNulo('fMin'),max=valorOuNulo('fMax');if(min!==null&&max!==null&&min>max)[min,max]=[max,min];
  return{q:semAcento($('q').value.trim()),tipo:document.querySelector('[name=fTipo]:checked').value,cat:$('fCat').value,ori:$('fOri').value,per:$('fMes').value,de,ate,min,max}}
function filtrar(F){const T=hoje();
  return S.lancamentos.filter(l=>(!F.tipo||l.tipo===F.tipo)&&(!F.cat||l.categoria===F.cat)&&(!F.de||l.data>=F.de)&&(!F.ate||l.data<=F.ate)&&(F.min===null||l.valor>=F.min)&&(F.max===null||l.valor<=F.max)
    &&(!F.ori||(F.ori==='fixa'?!!l.fixa:F.ori==='avulso'?!l.fixa:l.data>T))
    &&(!F.q||semAcento(l.descricao).includes(F.q)||semAcento(l.categoria).includes(F.q)||(/^[\d.,]+$/.test(F.q)&&l.valor.toFixed(2).replace('.',',').startsWith(F.q.replace(/\.(?=\d{3}(\D|$))/g,'').replace('.',',')))))}
const ORDEM={'':(a,b)=>b.data.localeCompare(a.data),antigos:(a,b)=>a.data.localeCompare(b.data),maior:(a,b)=>b.valor-a.valor,menor:(a,b)=>a.valor-b.valor};
const rotuloPer=F=>F.per==='@datas'?(F.de&&F.ate?`${dBr(F.de)} a ${dBr(F.ate)}`:F.de?'desde '+dBr(F.de):F.ate?'até '+dBr(F.ate):''):(PERIODOS.find(p=>p[0]===F.per)?.[1]||(F.per?nomeMes(F.per):''));
/* Filtros ligados, para mostrar como etiquetas que saem com um clique. */
const filtrosAtivos=F=>[['q',F.q&&'“'+$('q').value.trim()+'”'],['fTipo',F.tipo&&(F.tipo==='receita'?'Receitas':'Despesas')],['fMes',rotuloPer(F)],['fCat',F.cat],
  ['fOri',F.ori&&{fixa:'Só fixas',avulso:'Só avulsos',previsto:'Só previstos'}[F.ori]],['fMin',F.min!==null&&'a partir de '+fmt(F.min)],['fMax',F.max!==null&&'até '+fmt(F.max)]].filter(x=>x[1]);
function tiraFiltro(k){
  if(k==='fTipo')document.querySelector('[name=fTipo][value=""]').checked=true;
  else if(k==='fMin'||k==='fMax'){/* mínimo e máximo podem ter sido digitados trocados */const F=filtros(),fica=k==='fMin'?F.max:F.min;$('fMin').value=$('fMax').value='';if(fica!==null)$(k==='fMin'?'fMax':'fMin').value=fica.toFixed(2).replace('.',',')}
  else $(k).value='';
  if(k==='fMes')$('fDe').value=$('fAte').value=''}
function limpaFiltros(){['q','fTipo','fMes','fCat','fOri'].forEach(tiraFiltro);$('fMin').value=$('fMax').value=''}
const refiltra=()=>{limL=100;renderL()};
['q','fMes','fCat','fOrd','fOri','fDe','fAte','fMin','fMax','fTipo'].forEach(i=>$(i).addEventListener('input',refiltra));
$('fLimpar').onclick=()=>{limpaFiltros();refiltra();$('q').focus()};
$('fChips').onclick=e=>{const b=e.target.closest('[data-f]');if(b){tiraFiltro(b.dataset.f);refiltra();($('fChips').querySelector('button')||$('q')).focus()}};
$('eL').onclick=e=>{if(e.target.closest('button')){limpaFiltros();refiltra();$('q').focus()}};
$('fMaisB').onclick=()=>{const m=$('fMais');m.hidden=!m.hidden;$('fMaisB').setAttribute('aria-expanded',String(!m.hidden))};
/* Abre os lançamentos já filtrados por categoria e mês (cliques no orçamento). */
function verLancamentos(cat,mes){limpaFiltros();if(![...$('fMes').options].some(o=>o.value===mes))$('fMes').add(new Option(nomeMes(mes),mes));$('fMes').value=mes;$('fCat').value=cat;refiltra();location.hash='#lancamentos'}
$('lMais').onclick=()=>{limL+=100;renderL()};

/* ---------- orçamento por categoria ---------- */
const gastoMes=(c,mes)=>S.lancamentos.filter(x=>x.tipo==='despesa'&&x.categoria===c&&x.data.startsWith(mes)).reduce((s,x)=>s+x.valor,0);
function avisoOrc(l){if(l.tipo!=='despesa')return '';const lim=S.config.orcamentos[l.categoria];if(!lim)return '';const tot=gastoMes(l.categoria,l.data.slice(0,7));
  return tot>lim?` · passou do orçamento de ${l.categoria} (${fmt(tot)} de ${fmt(lim)})`:''}
const catsDespesa=()=>S.config.categorias.filter(c=>{const L=S.lancamentos.filter(l=>l.categoria===c);return !L.length||L.some(l=>l.tipo==='despesa')});
const defineLimite=(c,v)=>{if(v>0)S.config.orcamentos[c]=v;else delete S.config.orcamentos[c]};
$('orcList').addEventListener('change',e=>{const c=e.target.dataset.orc;if(c===undefined)return;const v=Math.abs(num(e.target.value));
  defineLimite(c,v);persist()});

/* ---------- despesas e receitas fixas ---------- */
const mesSeg=k=>addM(k+'-01',1).slice(0,7);
/* Lança cada fixa ativa nos meses que faltam até hoje (no máximo 36 para trás), no dia escolhido. */
function gerarFixas(){
  const T=hoje(),atual=T.slice(0,7);let n=0;
  for(const f of S.fixas){if(!f.ativa)continue;let m=f.gerado?mesSeg(f.gerado):f.inicio;
    for(let k=0;k<36&&m<=atual;k++){const d=noDia(m+'-01',f.dia);if(d>T)break;
      S.lancamentos.push({id:uid(),data:d,descricao:f.descricao,categoria:f.categoria,tipo:f.tipo,valor:f.valor,fixa:f.id});f.gerado=m;n++;m=mesSeg(m)}}
  return n}
function aplicarFixas(){if(bloqueado)return;const n=gerarFixas();if(n){toast(`${n} lançamento${n>1?'s':''} fixo${n>1?'s':''} adicionado${n>1?'s':''}`);persist()}}
/* Mês/dia em que a fixa entra da próxima vez ('' se pausada). */
const proxFixa=f=>f.ativa?noDia((f.gerado?mesSeg(f.gerado):f.inicio)+'-01',f.dia):'';
const emDias=d=>{const[a,b]=[parte(hoje()),parte(d)],n=Math.round((Date.UTC(b[0],b[1]-1,b[2])-Date.UTC(a[0],a[1]-1,a[2]))/864e5);return n<0?`há ${-n} dia${n<-1?'s':''}`:n===0?'hoje':n===1?'amanhã':`em ${n} dias`};
let editF=null;
function sairEdicaoF(){editF=null;$('fxDesc').value=$('fxVal').value='';$('fxCat').value='';$('fxTipo').value='despesa';$('fxDia').value='5';$('fxIni').value=hoje().slice(0,7);$('fxIniL').hidden=false;$('fxBtn').textContent='Adicionar fixa';$('fxCancel').hidden=true}
$('fxCancel').onclick=sairEdicaoF;
function editarF(id){const f=S.fixas.find(x=>x.id===id);if(!f)return;editF=id;opcoesInicio(f.inicio);
  $('fxTipo').value=f.tipo;$('fxDesc').value=f.descricao;$('fxCat').value=f.categoria;$('fxDia').value=f.dia;$('fxVal').value=f.valor.toFixed(2).replace('.',',');$('fxIni').value=f.inicio;
  $('fxIniL').hidden=!!f.gerado;$('fxBtn').textContent='Salvar';$('fxCancel').hidden=false;$('fF').scrollIntoView({block:'center'});$('fxDesc').focus()}
function opcoesInicio(extra){const at=hoje().slice(0,7),L=[...Array(13)].map((_,i)=>addM(at+'-01',i).slice(0,7));if(extra&&!L.includes(extra)){L.push(extra);L.sort()}
  const atual=$('fxIni').value;$('fxIni').innerHTML=L.map(m=>`<option value="${m}">${nomeMes(m)}</option>`).join('');$('fxIni').value=L.includes(atual)?atual:at}
$('fF').onsubmit=e=>{e.preventDefault();const v=num($('fxVal').value),dia=parseInt($('fxDia').value,10),desc=$('fxDesc').value.trim();
  if(!(v>0)){toast('Informe um valor maior que zero');return}if(!(dia>=1&&dia<=31)){toast('O dia vai de 1 a 31');return}
  if(!desc){toast('Informe a descrição');return}
  if(editF){const f=S.fixas.find(x=>x.id===editF);if(!f){sairEdicaoF();toast('Essa fixa não existe mais');return}
    const u=snap();Object.assign(f,{descricao:desc,categoria:$('fxCat').value||regra(desc)||f.categoria,tipo:$('fxTipo').value,valor:v,dia});if(!f.gerado)f.inicio=$('fxIni').value||f.inicio;
    const ja=!!f.gerado;sairEdicaoF();gerarFixas();toast(ja?'Fixa atualizada: vale a partir do próximo lançamento':'Fixa atualizada',u);persist();return}
  const f={id:uid(),descricao:desc,categoria:$('fxCat').value||regra(desc)||'Outros',tipo:$('fxTipo').value,valor:v,dia,inicio:$('fxIni').value||hoje().slice(0,7),gerado:'',ativa:true};
  S.fixas.push(f);if(!S.config.categorias.includes(f.categoria))S.config.categorias.push(f.categoria);delete S.exemplo;$('fxDesc').value='';$('fxVal').value='';
  const n=gerarFixas();toast(n?'Fixa cadastrada e já lançada neste mês':`Fixa cadastrada: entra todo dia ${dia}${f.inicio>hoje().slice(0,7)?', a partir de '+nomeMes(f.inicio):''}`);persist()};
function renderF(){
  const at=hoje().slice(0,7),A1=S.fixas.filter(f=>f.ativa),r=soma(A1,'receita'),d=soma(A1,'despesa');
  $('fxRes').hidden=!A1.length;$('fxRes').innerHTML=`<span>Receitas fixas <b class="num pos">${esc(fmt(r))}</b></span><span>Despesas fixas <b class="num neg">${esc(fmt(d))}</b></span><span>Diferença <b class="num">${esc(fmt(r-d))}</b></span>`;
  $('fxList').innerHTML=[...S.fixas].sort((a,b)=>a.dia-b.dia||a.descricao.localeCompare(b.descricao)).map(f=>{const p=proxFixa(f);
    return`<div class="fxr ${f.ativa?'':'pausada'}"><div><b>${esc(f.descricao)}</b><small>${f.tipo==='receita'?'Receita':'Despesa'} · todo dia ${f.dia} · ${esc(f.categoria)}${f.ativa?'':' · pausada'}</small>${p?`<small>${f.gerado===at?'Lançada este mês · próxima':'Próxima'} em ${esc(dBr(p))} (${esc(emDias(p))})</small>`:''}</div><b class="num ${f.tipo==='receita'?'pos':'neg'}">${f.tipo==='receita'?'+':'−'} ${esc(fmt(f.valor))}</b><span class="btns"><button class="x" data-a="edF" data-id="${esc(f.id)}" aria-label="Editar fixa ${esc(f.descricao)}">Editar</button><button class="x" data-a="pauF" data-id="${esc(f.id)}">${f.ativa?'Pausar':'Retomar'}</button></span><button class="x" data-a="delF" data-id="${esc(f.id)}" aria-label="Remover fixa ${esc(f.descricao)}">Remover</button></div>`}).join('');
  $('eF').hidden=S.fixas.length>0}

/* ---------- orçamento do mês e projeção ---------- */
let oSel='';
/* Mês aberto no orçamento: o escolhido ou o atual; se o atual está vazio e as fixas só começam depois, o primeiro mês delas. */
function mesOrc(){if(oSel)return oSel;const at=hoje().slice(0,7);if(!S.fixas.length||S.lancamentos.some(l=>l.data.startsWith(at)))return at;
  const I=S.fixas.filter(f=>f.ativa).map(f=>proxFixa(f).slice(0,7)).sort();return I.length&&I[0]>at?I[0]:at}
/* Conta do mês m: lançamentos + fixas que ainda vão entrar + o que resta dos limites (só do mês atual em diante e se houver receita). */
function previsao(m,L=S.lancamentos.filter(l=>l.data.startsWith(m))){
  const T=hoje(),at=T.slice(0,7),pend=m<at?[]:S.fixas.filter(f=>f.ativa&&f.inicio<=m&&!(f.gerado&&f.gerado>=m)).map(f=>({...f,data:noDia(m+'-01',f.dia),pend:true}));
  const X=[...L,...pend],rec=soma(X,'receita'),des=soma(X,'despesa'),cats={};
  const cat=c=>cats[c]??={gasto:0,prev:0,lim:S.config.orcamentos[c]||0};
  X.forEach(l=>{if(l.tipo==='despesa')cat(l.categoria)[l.pend||l.data>T?'prev':'gasto']+=l.valor});
  Object.keys(S.config.orcamentos).filter(c=>S.config.categorias.includes(c)).forEach(cat);
  const livre=Object.values(cats).reduce((s,c)=>s+Math.max(0,c.lim-c.gasto-c.prev),0),usaLim=m>=at&&rec>0;
  return{X,rec,des,cats,lim:usaLim?livre:0,semRec:m>=at&&!rec&&livre>0,sobra:rec-des-(usaLim?livre:0),vazio:!X.length}}
const contaRow=(x,info)=>`<div class="conta"><div><b>${esc(x.descricao)}</b><small>${esc(info)}</small></div><b class="num ${x.tipo==='receita'?'pos':''}">${x.tipo==='receita'?'+':'−'} ${esc(fmt(x.valor))}</b></div>`;
const sinal=v=>v<-.005?'neg':v>.005?'pos':'';
function renderO(){
  const m=mesOrc(),T=hoje(),at=T.slice(0,7),[y,mm]=m.split('-').map(Number),P=previsao(m);
  $('oMes').textContent=MESESL[mm-1]+' de '+y;$('oHoje').hidden=m===at;
  const k=(t,v,c='')=>`<div class="c"><small>${t}</small><b class="num ${c}">${esc(fmt(v))}</b></div>`;
  $('oKpi').innerHTML=k('Receitas',P.rec)+k('Despesas e contas',P.des)+k('Limites ainda a usar',P.lim)+k(m<at?'Sobrou':'Deve sobrar',P.sobra,sinal(P.sobra));
  $('oHint').textContent=P.vazio?'Nada lançado nem previsto para este mês.':P.semRec?'Sem receita prevista neste mês: os limites ficaram fora da conta.':m<at?'Mês encerrado: só o que foi lançado.':'Conta: receitas − despesas lançadas e previstas − o que ainda resta dos limites.';
  const C=Object.entries(P.cats).sort((a,b)=>(b[1].lim>0)-(a[1].lim>0)||(b[1].gasto+b[1].prev)-(a[1].gasto+a[1].prev)||a[0].localeCompare(b[0]));
  $('oCats').innerHTML=C.map(([c,o])=>{const tot=o.gasto+o.prev,over=o.lim>0&&tot>o.lim+.005,base=o.lim>0?Math.max(o.lim,tot):0;
    return`<div class="orcl ${over?'over':''}"><button type="button" class="link" data-a="verC" data-id="${esc(c)}" title="Ver lançamentos">${esc(c)}</button><span class="num">${esc(fmt(tot))}</span><input inputmode="decimal" data-orc="${esc(c)}" value="${o.lim?esc(o.lim.toFixed(2).replace('.',',')):''}" placeholder="sem limite" aria-label="Limite mensal de ${esc(c)}">${base?`<div class="bar"><b style="width:${(o.gasto/base*100).toFixed(1)}%;background:${over?'var(--out)':corCat(c)}"></b><b class="prev" style="width:${(o.prev/base*100).toFixed(1)}%;background:${over?'var(--out)':corCat(c)}"></b></div>`:''}<small>${o.lim?(over?'Passou '+esc(fmt(tot-o.lim)):'Restam '+esc(fmt(o.lim-tot)))+(o.prev?` · ${esc(fmt(o.prev))} ainda previsto`:''):o.prev?esc(fmt(o.prev))+' ainda previsto':'Já lançado'}</small></div>`}).join('')||'<div class="empty">Nenhum limite nem gasto neste mês.</div>';
  const soRec=c=>{const f=S.fixas.filter(x=>x.categoria===c);return f.length>0&&f.every(x=>x.tipo==='receita')};/* categoria só de receita não recebe limite */
  $('oCat').innerHTML=opts(catsDespesa().filter(c=>!S.config.orcamentos[c]&&!soRec(c)),$('oCat').value);$('fO').hidden=!$('oCat').options.length;
  const CT=P.X.filter(x=>x.pend||x.fixa||x.data>T).sort((a,b)=>a.data.localeCompare(b.data)||b.valor-a.valor);
  $('oContas').innerHTML=CT.map(x=>contaRow(x,`dia ${+x.data.slice(8)} · ${x.pend||x.data>T?'prevista, '+emDias(x.data):'✓ lançada'}`)).join('')||'<div class="empty">Nenhuma conta neste mês.</div>';
  const porMes={};S.lancamentos.forEach(l=>{if(l.data.startsWith(y+'-'))(porMes[l.data.slice(0,7)]??=[]).push(l)});
  let ac=0;$('oAnoT').textContent='Projeção de '+y;
  $('oAno').innerHTML=[...Array(12)].map((_,i)=>{const q=mesDe(y,i+1),V=previsao(q,porMes[q]||[]);ac+=V.sobra;const c=(t,v,cl='')=>`<td class="r num ${cl}" data-l="${t}">${V.vazio?'—':esc(fmt(v))}</td>`;
    return`<tr class="${q===m?'on':''}"><td data-l="Mês"><button type="button" class="link" data-a="mesO" data-id="${q}" ${q===m?'aria-current="date"':''}>${MESES[i]}</button></td>${c('Receitas',V.rec)}${c('Despesas',V.des)}${c('Limites a usar',V.lim)}${c('Sobra',V.sobra,sinal(V.sobra))}${c('Acumulado',ac,sinal(ac))}</tr>`}).join('');
}
const mudaMesO=n=>{oSel=addM(mesOrc()+'-01',n).slice(0,7);renderO()};
$('oAnt').onclick=()=>mudaMesO(-1);$('oProx').onclick=()=>mudaMesO(1);$('oHoje').onclick=()=>{oSel=hoje().slice(0,7);renderO()};
/* Espera o foco ir para o próximo campo antes de redesenhar, para a navegação por Tab não se perder. */
$('oCats').addEventListener('change',e=>{const c=e.target.dataset.orc;if(c===undefined)return;const v=Math.abs(num(e.target.value));
  setTimeout(()=>{const at=document.activeElement,k=$('oCats').contains(at)?at.dataset.orc:undefined;defineLimite(c,v);persist();
    if(k!==undefined)[...$('oCats').querySelectorAll('[data-orc]')].find(x=>x.dataset.orc===k)?.focus()},0)});
$('fO').onsubmit=e=>{e.preventDefault();const v=num($('oVal').value);if(!(v>0)){toast('Informe um valor maior que zero');return}defineLimite($('oCat').value,v);$('oVal').value='';toast('Limite definido');persist()};

/* ---------- rotina ---------- */
$('hDias').innerHTML=DL.map((l,i)=>`<label title="${DNL[i]}"><input type="checkbox" value="${i}" checked><span>${l}</span></label>`).join('');
$('fH').onsubmit=e=>{e.preventDefault();const dias=[...$('hDias').querySelectorAll('input:checked')].map(i=>+i.value);if(!dias.length){toast('Escolha pelo menos um dia');return}
  S.rotina.push({id:uid(),nome:$('hNome').value.trim(),periodo:$('hPer').value,dias,feitos:[]});$('hNome').value='';delete S.exemplo;persist()};
function sequencia(h){let d=hoje(),n=0;if(!h.feitos.includes(d))d=addD(d,-1);for(let k=0;k<400;k++){if(h.dias.includes(dow(d))){if(h.feitos.includes(d))n++;else break}d=addD(d,-1)}return n}
const doDia=d=>S.rotina.filter(h=>h.dias.includes(dow(d)));
function togHabito(id,d){const h=S.rotina.find(x=>x.id===id);if(!h)return;h.feitos=h.feitos.includes(d)?h.feitos.filter(x=>x!==d):[...h.feitos,d];
  if(d===hoje()){const H=doDia(d);if(H.length&&H.every(x=>x.feitos.includes(d)))toast('Rotina de hoje completa!')}}
const habRow=(h,d)=>`<label class="hab ${h.feitos.includes(d)?'done':''}"><input type="checkbox" ${h.feitos.includes(d)?'checked':''} data-a="togH" data-id="${esc(h.id)}" data-d="${d}"><span>${esc(h.nome)}${sequencia(h)>1?`<small>${sequencia(h)} dias seguidos</small>`:''}</span></label>`;

/* ---------- tarefas ---------- */
function parseRapido(txt){
  let prioridade='normal',lista=listaSel||'Pessoal',prazo='';const keep=[],T=hoje();
  for(const w of txt.split(/\s+/)){const lw=w.toLowerCase().replace(/[,.]$/,'');
    if(lw==='!alta'||lw==='!baixa'){prioridade=lw.slice(1);continue}
    if(lw.startsWith('#')&&lw.length>1){const n=w.slice(1);lista=S.config.listas.find(l=>l.toLowerCase()===n.toLowerCase())||n;continue}
    if(lw==='hoje'){prazo=T;continue}
    if(lw==='amanhã'||lw==='amanha'){prazo=addD(T,1);continue}
    const di=['dom','seg','ter','qua','qui','sex','sab','sáb','domingo','segunda','terça','terca','quarta','quinta','sexta','sábado','sabado'].indexOf(lw.replace(/-feira$/,''));
    if(di>=0){const t=[0,1,2,3,4,5,6,6,0,1,2,2,3,4,5,6,6][di];prazo=addD(T,((t-new Date().getDay()+7)%7)||7);continue}
    /* dd/mm vira prazo só se a data existir (no ano atual ou no próximo); senão fica no título. */
    const m=lw.match(/^(\d{1,2})\/(\d{1,2})$/);if(m){const y=new Date().getFullYear(),dm=`${pad(m[2])}-${pad(m[1])}`;let p='';for(let k=0;k<=4&&!p;k++){const c=`${y+k}-${dm}`;if(dataOk(c)&&c>=T)p=c}if(p){prazo=p;continue}}
    keep.push(w)}
  if(!S.config.listas.includes(lista))S.config.listas.push(lista);
  return{id:uid(),titulo:keep.join(' ')||txt,notas:'',lista,prazo,prioridade,recorrencia:'',sub:[],feito:false,feitoEm:''};
}
$('fQ').onsubmit=e=>{e.preventDefault();const t=parseRapido($('qTit').value.trim());S.tarefas.push(t);$('qTit').value='';delete S.exemplo;
  toast('Tarefa criada'+(t.prazo?' para '+rotPrazo(t.prazo).t.toLowerCase():'')+' em '+t.lista);persist()};
$('qMais').onclick=()=>abrirTarefa(null,$('qTit').value.trim());
$('fLista').onsubmit=e=>{e.preventDefault();const n=$('nLista').value.trim();if(n&&!S.config.listas.includes(n))S.config.listas.push(n);listaSel=n;$('nLista').value='';persist()};
$('tBusca').addEventListener('input',renderT);
/* Mensal volta ao dia original: 31/01 → 28/02 → 31/03 (o dia fica guardado em diaMes). */
const noDia=(s,dia)=>{const[y,m]=parte(s),ult=new Date(y,m,0).getDate();return `${y}-${pad(m)}-${pad(Math.min(dia,ult))}`};
const proxima=(d,r,dia)=>r==='diaria'?addD(d,1):r==='semanal'?addD(d,7):noDia(addM(d,1),dia||parte(d)[2]);
function togTarefa(id){const t=S.tarefas.find(x=>x.id===id);if(!t)return;t.feito=!t.feito;t.feitoEm=t.feito?hoje():'';
  if(t.feito&&t.recorrencia){const base=t.prazo&&t.prazo>=hoje()?t.prazo:hoje();const dia=t.recorrencia==='mensal'?(t.diaMes||parte(base)[2]):undefined;const n={...t,id:uid(),feito:false,feitoEm:'',prazo:proxima(base,t.recorrencia,dia),sub:t.sub.map(s=>({...s,f:false}))};if(dia)n.diaMes=dia;S.tarefas.push(n);t.recorrencia='';toast('Feito! Próxima em '+dBr(n.prazo))}}
function rotPrazo(p){const T=hoje();if(!p)return{t:'',c:''};if(p<T)return{t:'Atrasada · '+dBr(p).slice(0,5),c:'late'};if(p===T)return{t:'Hoje',c:'tod'};if(p===addD(T,1))return{t:'Amanhã',c:''};return{t:DN[dow(p)]+', '+dBr(p).slice(0,5),c:''}}
const RECN={diaria:'todo dia',semanal:'toda semana',mensal:'todo mês'};
function linhaTarefa(t,mostrarLista=true){const pz=rotPrazo(t.prazo),sf=t.sub.filter(s=>s.f).length;
  return `<div class="task ${t.feito?'done':''}"><input type="checkbox" ${t.feito?'checked':''} data-a="okT" data-id="${esc(t.id)}" aria-label="Concluir ${esc(t.titulo)}"><button class="tbody" data-a="edT" data-id="${esc(t.id)}"><b>${esc(t.titulo)}</b><span class="meta">${mostrarLista?tag(t.lista):''}${pz.t?`<span class="${pz.c}">${esc(pz.t)}</span>`:''}${t.recorrencia?`<span>↻ ${RECN[t.recorrencia]}</span>`:''}${t.sub.length?`<span>${sf}/${t.sub.length} passos</span>`:''}${t.notas?'<span>com nota</span>':''}</span></button><span class="pdot ${esc(t.prioridade)}" title="Prioridade ${esc(t.prioridade)}"></span></div>`}
const ordT=(a,b)=>(a.prazo||'9999').localeCompare(b.prazo||'9999')||({alta:0,normal:1,baixa:2}[a.prioridade]-{alta:0,normal:1,baixa:2}[b.prioridade]);
function renderT(){
  const T=hoje(),q=$('tBusca').value.toLowerCase();
  const base=S.tarefas.filter(t=>(!listaSel||t.lista===listaSel)&&(!q||t.titulo.toLowerCase().includes(q)||t.notas.toLowerCase().includes(q)));
  const P=base.filter(t=>!t.feito).sort(ordT),F=base.filter(t=>t.feito).sort((a,b)=>b.feitoEm.localeCompare(a.feitoEm));
  const G=[['Atrasadas','late',P.filter(t=>t.prazo&&t.prazo<T)],['Hoje','',P.filter(t=>t.prazo===T)],['Próximos 7 dias','',P.filter(t=>t.prazo>T&&t.prazo<=addD(T,7))],['Mais adiante','',P.filter(t=>t.prazo>addD(T,7))],['Sem prazo','',P.filter(t=>!t.prazo)]];
  $('tGrupos').innerHTML=G.filter(g=>g[2].length).map(([n,c,L])=>`<div class="grp ${c}"><h4>${n} <span>${L.length}</span></h4>${L.map(t=>linhaTarefa(t,!listaSel)).join('')}</div>`).join('');
  $('eT').hidden=P.length>0;$('tFeitasS').textContent='Concluídas ('+F.length+')';$('tFeitasL').innerHTML=F.slice(0,30).map(t=>linhaTarefa(t,!listaSel)).join('');
  const cnt=l=>S.tarefas.filter(t=>!t.feito&&(!l||t.lista===l)).length;
  $('tLists').innerHTML=[['','Todas'],...S.config.listas.map(l=>[l,l])].map(([v,n])=>`<button class="${listaSel===v?'on':''}" data-lista="${esc(v)}">${esc(n)}<b>${cnt(v)}</b></button>`).join('');
}
$('tLists').onclick=e=>{const b=e.target.closest('[data-lista]');if(b){listaSel=b.dataset.lista;renderT()}};
function abrirTarefa(id,tit=''){
  edId=id;const t=id?S.tarefas.find(x=>x.id===id):{titulo:tit,notas:'',lista:listaSel||'Pessoal',prazo:'',prioridade:'normal',recorrencia:'',sub:[]};
  $('tdH').textContent=id?'Editar tarefa':'Nova tarefa';$('tdTit').value=t.titulo;$('tdNotas').value=t.notas;
  $('tdLista').innerHTML=opts(S.config.listas,t.lista);$('tdPrazo').value=t.prazo;$('tdPri').value=t.prioridade;$('tdRec').value=t.recorrencia;
  edSubs=t.sub.map(s=>({...s}));renderSubs();$('tdDel').hidden=!id;abrirDlg('tdlg','tdTit');
}
function renderSubs(){$('tdSubs').innerHTML=edSubs.map((s,i)=>`<div class="sub"><input type="checkbox" ${s.f?'checked':''} data-si="${i}" aria-label="Passo feito"><input type="text" value="${esc(s.t)}" data-st="${i}" aria-label="Passo"><button type="button" class="x" data-sd="${i}" aria-label="Remover passo">×</button></div>`).join('');
  $('tdIA').hidden=!(S.config.auto.sub&&IA.prov&&!edSubs.length)}
$('tdSubs').addEventListener('input',e=>{const i=e.target.dataset;if(i.si!==undefined)edSubs[+i.si].f=e.target.checked;if(i.st!==undefined)edSubs[+i.st].t=e.target.value});
$('tdSubs').addEventListener('click',e=>{const d=e.target.dataset.sd;if(d!==undefined){edSubs.splice(+d,1);renderSubs()}});
$('tdSubF').onsubmit=e=>{e.preventDefault();const v=$('tdSubN').value.trim();if(v){edSubs.push({t:v,f:false});$('tdSubN').value='';renderSubs();$('tdSubN').focus()}};
$('tdIA').onclick=async()=>{$('tdIA').textContent='Pensando…';try{const r=jsonDe(await chamarIA('Quebre a tarefa em 3 a 6 passos curtos e práticos. Responda só JSON: {"passos":["..."]}',$('tdTit').value+($('tdNotas').value?'. '+$('tdNotas').value:'')));if(!ehObj(r))throw new Error(IAERRO);edSubs=arr(r.passos).map(t=>txt(t).trim().slice(0,120)).filter(Boolean).slice(0,8).map(t=>({t,f:false}));if(!edSubs.length)throw new Error(IAERRO);renderSubs()}catch(e){toast('IA: '+e.message)}$('tdIA').textContent='Quebrar em passos com IA'};
$('tdNo').onclick=()=>fecharDlg('tdlg');
$('tdOk').onclick=()=>{const tit=$('tdTit').value.trim();if(!tit){toast('Dê um título à tarefa');return}
  const d={titulo:tit,notas:$('tdNotas').value.trim(),lista:$('tdLista').value,prazo:$('tdPrazo').value,prioridade:$('tdPri').value,recorrencia:$('tdRec').value,sub:edSubs.filter(s=>s.t.trim())};d.diaMes=d.recorrencia==='mensal'&&d.prazo?parte(d.prazo)[2]:undefined;
  if(edId)Object.assign(S.tarefas.find(x=>x.id===edId),d);else S.tarefas.push({id:uid(),feito:false,feitoEm:'',...d});
  fecharDlg('tdlg');$('qTit').value='';delete S.exemplo;persist()};
$('tdDel').onclick=()=>{const u=snap();S.tarefas=S.tarefas.filter(x=>x.id!==edId);fecharDlg('tdlg');toast('Tarefa excluída',u);persist()};
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('dlg').hidden){$('dNo').click();return}if(!$('pwDlg').hidden&&!$('pwNo').hidden){$('pwNo').click();return}fecharDlg('tdlg')});

/* ---------- ações gerais ---------- */
document.body.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(g){location.hash='#'+g.dataset.go;return}
  const b=e.target.closest('[data-a]');if(!b)return;const{a,id}=b.dataset,u=snap();
  if(a==='edT'){abrirTarefa(id);return}
  if(a==='edL'){editarL(id);return}
  if(a==='edF'){editarF(id);return}
  if(a==='verC'){verLancamentos(id,mesOrc());return}
  if(a==='mesO'){oSel=id;renderO();window.scrollTo(0,0);return}
  if(a==='delL'){if(editL===id)sairEdicao();S.lancamentos=S.lancamentos.filter(x=>x.id!==id);toast('Lançamento removido',u)}
  if(a==='okT')togTarefa(id);
  if(a==='togH')togHabito(id,b.dataset.d);
  if(a==='delH'){S.rotina=S.rotina.filter(x=>x.id!==id);toast('Hábito removido',u)}
  if(a==='delM'){S.metas=S.metas.filter(x=>x.id!==id);toast('Meta removida',u)}
  if(a==='addM'){const m=S.metas.find(x=>x.id===id),inp=b.closest('.c').querySelector('input'),v=num(inp.value);if(!v)return;m.atual=Math.max(0,m.atual+v)}
  if(a==='delC'){S.config.categorias=S.config.categorias.filter(c=>c!==id)}
  if(a==='pauF'){const f=S.fixas.find(x=>x.id===id);if(f){f.ativa=!f.ativa;if(f.ativa){const ant=addM(hoje().slice(0,7)+'-01',-1).slice(0,7);if(f.inicio<=ant&&(!f.gerado||f.gerado<ant))f.gerado=ant;/* fixa que ainda vai começar continua no mês escolhido */gerarFixas()}toast(f.ativa?'Fixa retomada':'Fixa pausada: não entra nos próximos meses')}}
  if(a==='delF'){if(editF===id)sairEdicaoF();S.fixas=S.fixas.filter(x=>x.id!==id);toast('Fixa removida (os lançamentos já feitos continuam)',u)}
  if(a==='delR'){S.config.regras.splice(+id,1)}
  persist();
});

/* ---------- gráfico ---------- */
const area=$('area');let serie=[];
function drawArea(){
  const W=area.clientWidth,H=area.clientHeight;if(!W||!serie.length)return;
  const pl=W<420?8:44,pb=24,pt=8,iw=W-pl-8,ih=H-pb-pt,top=Math.max(1,...serie.flatMap(s=>[s.r,s.d]))*1.15;
  const X=i=>pl+i*iw/(serie.length-1),Y=v=>pt+ih-v/top*ih;
  const line=k=>serie.map((s,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(s[k]).toFixed(1)).join(' ');
  const fill=k=>line(k)+` L${X(serie.length-1)} ${pt+ih} L${pl} ${pt+ih} Z`;
  let g='';for(let t=0;t<=3;t++){const v=top*t/3,y=Y(v);g+=`<line x1="${pl}" x2="${W-8}" y1="${y}" y2="${y}" stroke="var(--line)"/>`;if(W>=420)g+=`<text x="${pl-8}" y="${y+4}" text-anchor="end" font-size="11" fill="var(--mut)">${(v/1000).toFixed(1).replace('.',',')}k</text>`}
  const lab=serie.map((s,i)=>`<text x="${X(i)}" y="${H-4}" text-anchor="middle" font-size="11.5" fill="var(--mut)">${esc(s.l)}</text>`).join('');
  area.innerHTML=`<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${AC()}" stop-opacity=".28"/><stop offset="1" stop-color="${AC()}" stop-opacity="0"/></linearGradient></defs>${g}<path d="${fill('r')}" fill="url(#ga)"/><path d="${line('r')}" fill="none" stroke="${AC()}" stroke-width="2.5" stroke-linejoin="round"/><path d="${line('d')}" fill="none" stroke="#ff9f43" stroke-width="2.5" stroke-dasharray="6 5" stroke-linejoin="round"/><circle cx="${X(serie.length-1)}" cy="${Y(serie.at(-1).r)}" r="5" fill="var(--card)" stroke="${AC()}" stroke-width="3"/>${lab}`;
}
const roArea=new ResizeObserver(drawArea);roArea.observe(area);

/* ---------- aparência ---------- */
const CORES=[['Roxo','#6d4aff'],['Azul','#2563eb'],['Verde','#059669'],['Rosa','#db2777'],['Laranja','#ea580c'],['Grafite','#334155']];
const inicial=()=>esc(((S.config.nome||S.config.tema.app||'M').trim()[0]||'M').toUpperCase());
function aplicarTema(){
  const t=S.config.tema,r=document.documentElement;r.style.setProperty('--v',t.cor);
  if(t.modo)r.setAttribute('data-theme',t.modo);else if(aplicarTema.mexeu)r.removeAttribute('data-theme');aplicarTema.mexeu=true;
  document.title=t.app||'Meu Controle';$('logoN').textContent=t.app||'Meu Controle';
  const img=t.foto?`<img src="${esc(t.foto)}" alt="">`:'';
  $('logoI').innerHTML=img||inicial();$('fotoP').innerHTML=img||inicial();$('hAv').innerHTML=img||inicial();$('hAv').hidden=!t.foto;
  $('fotoDel').hidden=!t.foto;
  if(!$('corIn'))$('sw').innerHTML=CORES.map(([n,c])=>`<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${n}" title="${n}"></button>`).join('')+`<label>Outra<input type="color" id="corIn" aria-label="Escolher outra cor"></label>`;
  $('sw').querySelectorAll('[data-cor]').forEach(x=>x.classList.toggle('on',x.dataset.cor===t.cor.toLowerCase()));$('corIn').value=t.cor;
  document.querySelectorAll('[name=tema]').forEach(i=>i.checked=i.value===t.modo);
  if(document.activeElement!==$('cApp'))$('cApp').value=t.app;
}
$('sw').addEventListener('click',e=>{const b=e.target.closest('[data-cor]');if(b){S.config.tema.cor=b.dataset.cor;persist()}});
$('sw').addEventListener('change',e=>{if(e.target.id==='corIn'){S.config.tema.cor=e.target.value;persist()}});
$('temaSeg').addEventListener('change',e=>{S.config.tema.modo=e.target.value;persist()});
$('cApp').addEventListener('input',e=>{S.config.tema.app=e.target.value.trim()||'Meu Controle';document.title=S.config.tema.app;$('logoN').textContent=S.config.tema.app});
$('cApp').addEventListener('change',()=>persist());
$('fotoIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const url=URL.createObjectURL(f),img=new Image();await new Promise((ok,er)=>{img.onload=ok;img.onerror=er;img.src=url});
    const c=document.createElement('canvas'),n=160,m=Math.min(img.width,img.height);c.width=c.height=n;
    c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,n,n);URL.revokeObjectURL(url);
    S.config.tema.foto=c.toDataURL('image/jpeg',.85);persist();toast('Foto atualizada')}catch(err){toast('Não consegui ler essa imagem')}};
$('fotoDel').onclick=()=>{const u=snap();S.config.tema.foto='';persist();toast('Foto removida',u)};

/* ---------- render ---------- */
function opts(list,sel,first){return (first!==undefined?`<option value="">${esc(first)}</option>`:'')+list.map(c=>`<option ${c===sel?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}
const soma=(L,t)=>L.filter(l=>l.tipo===t).reduce((s,l)=>s+l.valor,0);
const TIT={visao:null,lancamentos:['Lançamentos','Registre e encontre receitas e despesas.'],orcamento:['Orçamento','Quanto entra, quanto já tem destino e quanto deve sobrar.'],metas:['Metas','Acompanhe quanto falta para cada objetivo.'],rotina:['Rotina','Pequenos hábitos, todo dia.'],tarefas:['Tarefas','O que precisa ser feito, organizado por prazo.'],assistente:['Assistente IA','Opcional: conecte uma IA para automatizar o dia a dia.'],config:['Configurações','Personalize o app e cuide dos seus dados.']};
function cabecalho(v){
  const nb=$('bNovo');nb.hidden=['lancamentos','assistente','config'].includes(v);nb.textContent=v==='tarefas'?'+ Nova tarefa':v==='rotina'?'+ Novo hábito':v==='metas'?'+ Nova meta':'+ Novo lançamento';
  if(TIT[v]){$('hT').textContent=TIT[v][0];$('hS').textContent=TIT[v][1];return}
  const h=new Date().getHours(),s=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
  $('hT').textContent=s+(S.config.nome?', '+S.config.nome:'')+'!';
  const falta=doDia(hoje()).filter(x=>!x.feitos.includes(hoje())).length;
  $('hS').textContent=S.config.auto.rot&&falta?`Faltam ${falta} hábito${falta>1?'s':''} da sua rotina hoje.`:'Veja como está o seu dia.';
}
$('bNovo').onclick=()=>{if(vista==='tarefas')abrirTarefa(null);else if(vista==='rotina')$('hNome').focus();else if(vista==='metas')$('mNome').focus();else{location.hash='#lancamentos';setTimeout(()=>$('lDesc').focus(),50)}};
function renderV(){
  const L=S.lancamentos.filter(l=>l.data.startsWith(mesSel)),rec=soma(L,'receita'),des=soma(L,'despesa');
  const [y,m]=mesSel.split('-').map(Number);
  $('hMes').textContent='Saldo de '+MESESL[m-1];$('catMes').textContent=MESESL[m-1]+' '+y;
  $('kSaldo').textContent=fmt(rec-des);$('kRec').textContent=fmt(rec);$('kDes').textContent=fmt(des);
  $('kEco').textContent=rec?('Você guardou '+Math.max(0,(rec-des)/rec*100).toFixed(0)+'% da renda'):'';
  const p=rec?des/rec*100:(des?100:0);$('gPct').textContent=p.toFixed(0)+'%';
  $('gArc').setAttribute('stroke-dasharray',Math.min(100,p).toFixed(1)+' 100');$('gArc').setAttribute('stroke',p>90?'#e5484d':AC());
  $('gHint').textContent=rec?(rec-des>=0?'Sobraram '+fmt(rec-des)+' este mês':'Gastou '+fmt(des-rec)+' a mais que a renda'):'Sem receitas lançadas neste mês';
  serie=[];for(let k=5;k>=0;k--){const d=new Date(y,m-1-k,1),key=mesDe(d.getFullYear(),d.getMonth()+1),X=S.lancamentos.filter(l=>l.data.startsWith(key));serie.push({l:MESES[d.getMonth()],r:soma(X,'receita'),d:soma(X,'despesa')})}
  area.setAttribute('aria-label','Receitas e despesas dos últimos 6 meses: '+serie.map(s=>`${s.l}: receitas ${fmt(s.r)}, despesas ${fmt(s.d)}`).join('; '));
  drawArea();
  const R=S.lancamentos.filter(l=>l.data<=hoje()).sort((a,b)=>b.data.localeCompare(a.data)).slice(0,5);
  $('recent').innerHTML=R.length?R.map(l=>`<div class="tx">${av(l.categoria)}<div><b>${esc(l.descricao)}</b><small>${esc(l.categoria)} · ${esc(dBr(l.data))}</small></div><b class="num ${l.tipo==='receita'?'pos':''}">${l.tipo==='receita'?'+':'−'} ${esc(fmt(l.valor))}</b></div>`).join(''):'<div class="empty">Nenhum lançamento ainda.</div>';
  const lim30=addD(hoje(),30),PX=[...S.lancamentos.filter(l=>l.data>hoje()),...S.fixas.filter(f=>f.ativa).map(f=>({...f,data:proxFixa(f)}))].filter(x=>x.data>hoje()&&x.data<=lim30).sort((a,b)=>a.data.localeCompare(b.data));
  $('proxBox').hidden=!PX.length;$('prox').innerHTML=PX.slice(0,5).map(x=>contaRow(x,`${dBr(x.data)} · ${emDias(x.data)}`)).join('')+(PX.length>5?`<small style="color:var(--mut)">e mais ${PX.length-5}</small>`:'');
  const by={};L.filter(l=>l.tipo==='despesa').forEach(l=>by[l.categoria]=(by[l.categoria]||0)+l.valor);
  const O=S.config.orcamentos,nc=[...new Set([...Object.keys(by),...Object.keys(O).filter(c=>S.config.categorias.includes(c))])];
  const ord=nc.map(c=>[c,by[c]||0]).sort((a,b)=>b[1]-a[1]).slice(0,6);
  $('cats').innerHTML=ord.length?ord.map(([c,v])=>{const lim=O[c],over=lim&&v>lim,w=lim?Math.min(100,v/lim*100):(des?v/des*100:0);
    return`<div class="cat ${over?'over':''}"><span>${esc(c)}</span><b class="num">${esc(fmt(v))}</b><div class="bar"><b style="width:${w.toFixed(1)}%;background:${over?'var(--out)':corCat(c)}"></b></div>${lim?`<small>${over?'Passou '+esc(fmt(v-lim))+' do limite de '+esc(fmt(lim)):(v/lim*100).toFixed(0)+'% do limite de '+esc(fmt(lim))}</small>`:''}</div>`}).join(''):'<div class="empty" style="padding:10px 0">Sem despesas neste mês.</div>';
  $('mPrev').innerHTML=S.metas.slice(0,3).map(g=>{const pp=Math.min(100,g.alvo?g.atual/g.alvo*100:0);return`<div class="cat"><span>${esc(g.nome)}</span><b class="num">${pp.toFixed(0)}%</b><div class="bar"><b style="width:${pp}%;background:${AC()}"></b></div></div>`}).join('')||'<small style="color:var(--mut)">Nenhuma meta criada.</small>';
  const T=hoje(),HD=doDia(T),ok=HD.filter(h=>h.feitos.includes(T)).length;
  $('oRing').innerHTML=HD.length?`${ring(ok/HD.length*100,64)}<div><b>${ok} de ${HD.length} hábitos</b><div style="color:var(--mut);font-size:13px">${ok===HD.length?'Rotina completa hoje.':'Continue, falta pouco.'}</div></div>`:'';
  $('oHab').innerHTML=HD.length?HD.slice(0,5).map(h=>habRow(h,T)).join(''):'<div class="empty" style="padding:10px 0">Nenhum hábito para hoje.</div>';
  const TT=S.tarefas.filter(t=>!t.feito&&t.prazo&&t.prazo<=T).sort(ordT);
  $('oTar').innerHTML=TT.length?TT.slice(0,6).map(t=>linhaTarefa(t)).join(''):'<div class="empty">Nada para hoje.</div>';
}
function renderL(){
  const F=filtros(),T=hoje(),at=filtrosAtivos(F),L=filtrar(F).sort(ORDEM[$('fOrd').value]),r=soma(L,'receita'),d=soma(L,'despesa');
  $('fDatas').hidden=F.per!=='@datas';$('fLimpar').hidden=!at.length;$('fChips').hidden=!at.length;
  $('fChips').innerHTML=at.map(([k,t])=>`<button type="button" data-f="${k}" aria-label="Tirar filtro ${esc(t)}">${esc(t)} ×</button>`).join('');
  $('fRes').hidden=!L.length;$('fRes').innerHTML=`<span><b>${L.length}</b> lançamento${L.length===1?'':'s'}</span><span>Receitas <b class="num pos">${esc(fmt(r))}</b></span><span>Despesas <b class="num neg">${esc(fmt(d))}</b></span><span>Saldo <b class="num">${esc(fmt(r-d))}</b></span>`;
  /* Só as primeiras linhas vão para a tela (o WebKitGTK sofre com 20 mil linhas); "Mostrar mais" carrega de 100 em 100. */
  $('lMais').hidden=L.length<=limL;$('lMais').textContent=`Mostrar mais (${L.length-limL} restantes)`;
  $('tL').innerHTML=L.slice(0,limL).map(l=>`<tr><td data-l="Descrição"><b>${esc(l.descricao)}</b>${l.fixa?'<span class="fixa">↻ fixa</span>':''}${l.data>T?'<span class="fixa">previsto</span>':''}</td><td data-l="Categoria">${tag(l.categoria)}</td><td class="num" data-l="Data">${esc(dBr(l.data))}</td><td class="r num ${l.tipo==='receita'?'pos':'neg'}" data-l="Valor"><b>${l.tipo==='receita'?'+':'−'} ${esc(fmt(l.valor))}</b></td><td class="r lacts" data-l=""><button class="x" data-a="edL" data-id="${esc(l.id)}">Editar</button> <button class="x" data-a="delL" data-id="${esc(l.id)}">Remover</button></td></tr>`).join('');
  $('eL').innerHTML=at.length?'Nenhum lançamento com esses filtros. <button type="button" class="link">Limpar filtros</button>':'Nenhum lançamento ainda. Registre o primeiro acima.';
  $('eL').hidden=L.length>0;
}
function renderR(){
  const T=hoje(),HD=doDia(T),ok=HD.filter(h=>h.feitos.includes(T)).length,p=HD.length?ok/HD.length*100:0;
  $('rRing').innerHTML=ring(p,150);$('rCount').textContent=HD.length?`${ok} de ${HD.length} hábitos hoje`:'Sem hábitos para hoje';
  $('rMsg').textContent=!HD.length?'Crie um hábito para começar.':p===100?'Dia completo. Ótimo trabalho!':p>=50?'Mais da metade feita. Bora fechar o dia.':'Um passo de cada vez.';
  const[y,m,d]=parte(T);$('rData').textContent=`${DNL[dow(T)]}, ${d} de ${MESESL[m-1]}`;
  $('rPer').innerHTML=Object.entries(PER).map(([k,n])=>{const L=HD.filter(h=>h.periodo===k);return`<div class="per"><h4>${n}<span>${L.filter(h=>h.feitos.includes(T)).length}/${L.length}</span></h4>${L.map(h=>habRow(h,T)).join('')||'<small style="color:var(--mut)">Nada aqui.</small>'}</div>`}).join('');
  const dias7=[...Array(7)].map((_,i)=>addD(T,i-6));
  $('hList').innerHTML=S.rotina.map(h=>{const sq=sequencia(h),feitos30=[...Array(30)].map((_,i)=>addD(T,-i)).filter(d=>h.dias.includes(dow(d))),tx=feitos30.length?feitos30.filter(d=>h.feitos.includes(d)).length/feitos30.length*100:0;
    return`<div class="hrow"><div><b>${esc(h.nome)}</b><small>${PER[h.periodo]} · ${h.dias.length===7?'todo dia':h.dias.map(x=>DN[x]).join(', ')}</small></div>
    <div class="week">${dias7.map(d=>`<button class="dd ${h.feitos.includes(d)?'on':''} ${h.dias.includes(dow(d))?'':'off'} ${d===T?'today':''}" data-a="togH" data-id="${esc(h.id)}" data-d="${d}" aria-pressed="${h.feitos.includes(d)}" aria-label="${esc(h.nome)}: ${DNL[dow(d)]} ${dBr(d)}">${DL[dow(d)]}<br>${parte(d)[2]}</button>`).join('')}</div>
    <div class="streak">${sq} <small>${sq===1?'dia seguido':'dias seguidos'}</small></div><div class="num" style="color:var(--mut);font-size:13px">${tx.toFixed(0)}% em 30 dias</div>
    <button class="x" data-a="delH" data-id="${esc(h.id)}">Remover</button></div>`}).join('');
  $('eH').hidden=S.rotina.length>0;
}
function render(){
  aplicarTema();
  $('sampleNote').hidden=!S.exemplo;$('mesT').textContent=nomeMes(mesSel);
  const cats=S.config.categorias,cur=$('lCat').value;$('lCat').innerHTML=opts(cats,cur,'Automática');
  const ms=[...new Set(S.lancamentos.map(l=>l.data.slice(0,7)))].sort().reverse(),fm=$('fMes').value,fc=$('fCat').value;
  if(fm&&!fm.startsWith('@')&&!ms.includes(fm))ms.unshift(fm);
  const op=(v,t)=>`<option value="${esc(v)}" ${v===fm?'selected':''}>${esc(t)}</option>`;
  $('fMes').innerHTML=op('','Todo o período')+`<optgroup label="Atalhos">${PERIODOS.map(p=>op(...p)).join('')}</optgroup>`+(ms.length?`<optgroup label="Por mês">${ms.map(m=>op(m,nomeMes(m))).join('')}</optgroup>`:'');
  opcoesInicio(editF&&S.fixas.find(f=>f.id===editF)?.inicio);
  $('fCat').innerHTML=opts(cats,fc,'Todas as categorias');
  $('fxCat').innerHTML=opts(cats,$('fxCat').value,'Automática');
  if(!$('orcList').contains(document.activeElement))$('orcList').innerHTML=catsDespesa().map(c=>`<label>${esc(c)}<input inputmode="decimal" data-orc="${esc(c)}" value="${S.config.orcamentos[c]?esc(String(S.config.orcamentos[c]).replace('.',',')):''}" placeholder="sem limite" aria-label="Orçamento mensal de ${esc(c)}"></label>`).join('');
  renderV();renderL();renderF();if(vista==='orcamento')renderO();renderR();renderT();renderSenha();cabecalho(vista);
  $('mList').innerHTML=S.metas.map(g=>{const p=Math.min(100,g.alvo?g.atual/g.alvo*100:0);return`<div class="c"><div class="rowring">${ring(p)}<div><h3>${esc(g.nome)}</h3><div style="color:var(--mut);font-size:14px;font-variant-numeric:tabular-nums">${esc(fmt(g.atual))} de ${esc(fmt(g.alvo))}</div><div class="num" style="font-size:13px;color:var(--vt)">Faltam ${esc(fmt(Math.max(0,g.alvo-g.atual)))}</div></div></div><div class="btns"><input inputmode="decimal" placeholder="Valor (− para tirar)" style="flex:1 1 140px;width:auto" aria-label="Valor"><button data-a="addM" data-id="${esc(g.id)}">Somar</button><button class="x" data-a="delM" data-id="${esc(g.id)}" style="min-height:44px">Remover</button></div></div>`}).join('');
  $('eM').hidden=S.metas.length>0;
  $('cNome').value=S.config.nome;$('cMoeda').value=S.config.moeda;
  $('chips').innerHTML=cats.map(c=>{const k=corCat(c);return`<span class="chip"><i style="background:${k}22;color:${k}">${esc(c.slice(0,1).toUpperCase())}</i>${esc(c)}<button data-a="delC" data-id="${esc(c)}" aria-label="Remover ${esc(c)}">×</button></span>`}).join('');
  $('rList').innerHTML=S.config.regras.map((r,i)=>`<div class="rule"><span>contém “<b>${esc(r.p)}</b>”</span><span style="color:var(--mut)">→</span>${tag(r.c)}<button class="x" data-a="delR" data-id="${i}" aria-label="Remover regra">×</button></div>`).join('')||'<small style="color:var(--mut)">Nenhuma regra.</small>';
  $('rC').innerHTML=opts(cats,$('rC').value);
  $('auCat').checked=S.config.auto.cat;$('auSub').checked=S.config.auto.sub;$('auRot').checked=S.config.auto.rot;
  $('prev').textContent=JSON.stringify({versao:S.versao,config:{...S.config,categorias:'[…]',regras:'[…]'},lancamentos:S.lancamentos.slice(0,1),rotina:S.rotina.slice(0,1).map(h=>({...h,feitos:h.feitos.slice(0,2)})),tarefas:S.tarefas.slice(0,1),metas:S.metas.slice(0,1)},null,2);
}
function rota(){const h=(location.hash||'#visao').slice(1);vista=TIT.hasOwnProperty(h)?h:'visao';
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+vista));
  document.querySelectorAll('.side a').forEach(a=>{const on=a.hash==='#'+vista;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  cabecalho(vista);if(vista==='visao')drawArea();if(vista==='orcamento')renderO();window.scrollTo(0,0)}
/* ---------- app instalado: carregar, senha, backups, alteração externa ---------- */
const falhaTexto=e=>String(e&&e.message||e);
/* Pede a senha até acertar (ou a pessoa escolher outro arquivo). Devolve o resultado de A.desbloquear ou null. */
async function desbloquearArquivo(caminho){
  bloqueado=true;status('Protegido por senha','Digite a senha para abrir '+nomeArq(caminho),false);render();
  let erro='';
  for(;;){const s=await pedirSenha({titulo:'Arquivo protegido',msg:nomeArq(caminho)+' está protegido por senha.',outro:true,erro});
    if(s===null)return null;
    try{const r=await A.desbloquear(s);fecharDlg('pwDlg');return r}
    catch(e){const t=falhaTexto(e);erro=t.includes('SENHA_ERRADA')?'Senha incorreta. Tente de novo.':t}}
}
async function carregarDoArquivo(){
  let r;try{r=await A.carregar()}catch(e){status('Erro ao ler','Não consegui ler o arquivo de dados: '+e,false);toast('Não consegui ler o arquivo de dados: '+e);return}
  if(r.bloqueado){r=await desbloquearArquivo(r.caminho);if(!r)return}
  protegido=!!r.protegido;
  const pronto=()=>status('Salvo no computador',nomeArq(r.caminho)+(protegido?' · protegido por senha':' · salvamento automático'),true);
  if(r.conteudo===null){S=exemplo();bloqueado=false;pronto();render();return}
  try{const info={};S=valida(JSON.parse(r.conteudo),info);bloqueado=false;pronto();render();aplicarFixas();
    if(info.descartados)toast(info.descartados+' item(ns) inválido(s) do arquivo foram ignorados')}
  catch(e){
    /* Arquivo danificado: não grava nada por cima. Oferece o backup mais recente. */
    registrar('erro','arquivo de dados danificado: '+e.message);
    bloqueado=true;status('Arquivo danificado','Nada será gravado até você restaurar um backup.',false);render();
    const B=await A.listarBackups().catch(()=>[]);
    if(B.length&&await confirma('O arquivo de dados está danificado ('+e.message+'). Restaurar o backup mais recente ('+B[0]+')? O arquivo danificado é guardado ao lado, com outro nome.')){await restaurarBackup(B[0])}
  }
}
/* Backup protegido com uma senha antiga: pede essa senha. */
async function lerBackupComSenha(nome){
  try{return await A.lerBackup(nome)}catch(e){if(!falhaTexto(e).includes('BACKUP_PROTEGIDO'))throw e}
  let erro='';
  for(;;){const s=await pedirSenha({titulo:'Backup protegido',msg:'O backup '+nome+' foi protegido com outra senha. Digite a senha usada naquela época.',cancelar:true,botao:'Abrir backup',erro});
    if(s===null)return null;
    try{const t=await A.lerBackup(nome,s);fecharDlg('pwDlg');return t}
    catch(e){const t=falhaTexto(e);erro=t.includes('SENHA_ERRADA')?'Senha incorreta. Tente de novo.':t}}
}
async function restaurarBackup(nome){
  try{const t=await lerBackupComSenha(nome);if(t===null)return;const u=bloqueado?null:snap();S=valida(JSON.parse(t));delete S.exemplo;bloqueado=false;await persist();toast('Backup '+nome+' restaurado',u)}catch(e){toast('Não consegui restaurar: '+falhaTexto(e))}
}
async function renderBackups(){
  if(!A.tauri)return;const B=await A.listarBackups().catch(()=>[]);
  $('bkSel').innerHTML=B.length?B.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join(''):'<option value="">Nenhum backup ainda</option>';$('bkBtn').disabled=!B.length;
}
/* ---------- senha do arquivo ---------- */
function renderSenha(){
  if(!A.tauri)return;$('pwBox').hidden=false;
  $('pwSt').textContent=protegido?'Os dados estão protegidos por senha (AES-256). Ao abrir o app, a senha é pedida.':'Os dados estão abertos: quem tiver acesso ao arquivo consegue ler. Ative uma senha para proteger.';
  $('pwAtivar').textContent=protegido?'Trocar senha':'Ativar senha';$('pwTirar').hidden=!protegido;
}
async function trocarSenha(senha){
  if(bloqueado){toast('Abra os dados antes de mudar a senha');return false}
  try{const r=await A.definirSenha(senha,JSON.stringify(S,null,2));protegido=!!r.protegido;status('Salvo no computador',nomeArq(r.caminho)+(protegido?' · protegido por senha':' · salvamento automático'),true);renderSenha();renderBackups();return true}
  catch(e){const t=falhaTexto(e);if(t.includes('ALTERADO_FORA'))conflito();else toast('Não consegui mudar a senha: '+t);return false}
}
$('pwAtivar').onclick=async()=>{const n=$('pwNova').value,c=$('pwConf').value;
  if(n.length<8){toast('A senha precisa ter pelo menos 8 caracteres');$('pwNova').focus();return}
  if(n!==c){toast('As duas senhas não são iguais');$('pwConf').focus();return}
  if(!protegido&&!await confirma('Ativar a senha? Se você esquecer, não há como recuperar os dados. Guarde a senha num lugar seguro.'))return;
  const era=protegido;if(await trocarSenha(n)){$('pwNova').value=$('pwConf').value='';toast(era?'Senha trocada':'Senha ativada: os dados agora ficam protegidos')}};
$('pwTirar').onclick=async()=>{if(!await confirma('Tirar a senha? O arquivo volta a ficar legível por qualquer pessoa com acesso a ele.'))return;if(await trocarSenha(null))toast('Senha removida')};
/* ---------- ajuda, feedback e diagnóstico ---------- */
$('fbBtn').onclick=async()=>{if(A.tauri){try{await A.abrirFeedback()}catch(e){toast('Abra no navegador: '+FEEDBACK)}}else window.open(FEEDBACK,'_blank','noopener')};
$('diagBtn').onclick=async()=>{
  const ver=A.tauri?await A.versao().catch(()=>'?'):'navegador (protótipo)';
  const reg=A.tauri?await A.lerRegistro().catch(e=>'(não consegui ler o registro: '+e+')'):LOG.join('\n');
  const t=['Meu Controle — diagnóstico','Gerado em: '+new Date().toISOString(),'Versão: '+ver,'Sistema: '+navigator.userAgent,'Idioma: '+navigator.language,'Tela: '+innerWidth+'x'+innerHeight,
    `Quantidades: ${S.lancamentos.length} lançamentos, ${S.tarefas.length} tarefas, ${S.rotina.length} hábitos, ${S.metas.length} metas, ${S.fixas.length} fixas`,
    'Protegido por senha: '+(protegido?'sim':'não'),'IA: '+(IA.prov||'desligada'),'','Registro de erros (só mensagens de erro, sem seus lançamentos):',reg.trim()||'(vazio)',''].join('\n');
  baixar('meu-controle-diagnostico-'+hoje()+'.txt',t,'text/plain')};
async function iniciar(){
  window.addEventListener('hashchange',rota);
  if(A.tauri){
    $('bSave').textContent='Salvar como…';$('bkBox').hidden=false;
    $('iaOnde').textContent='A chave fica no cofre de senhas do sistema (Gerenciador de Credenciais no Windows, chaveiro no Linux), nunca no arquivo de dados.';
    $('bkBtn').onclick=async()=>{const n=$('bkSel').value;if(n&&await confirma('Trocar os dados atuais pelo backup '+n+'? Você pode desfazer logo em seguida.'))restaurarBackup(n)};
    window.addEventListener('focus',async()=>{if(bloqueado||conflito.aberto)return;try{if(await A.alteradoFora()){conflito();return}}catch(e){}aplicarFixas()});
    window.addEventListener('hashchange',()=>{if(vista==='config')renderBackups()});
    A.versao().then(v=>$('versao').textContent='Versão '+v).catch(()=>{});
    await migrarChaveIA();
    await carregarDoArquivo();
  }else{
    $('versao').textContent='Versão de navegador (protótipo). Para senha no arquivo e backups automáticos, use o app instalado.';
    window.addEventListener('focus',aplicarFixas);
    aplicarFixas();
  }
  rota();render();renderIA();renderBackups();
}
iniciar();
}
