// Finanças do mês — código do app (os dados ficam só no aparelho, em localStorage)
{
const DC=[['ali','Alimentação'],['mer','Mercado'],['tra','Transporte'],['mor','Moradia'],['con','Contas'],['sau','Saúde'],['laz','Lazer'],['com','Compras'],['edu','Educação'],['pet','Pets'],['out','Outros']];
const RC=[['sal','Salário'],['fre','Freela'],['ext','Extra'],['rnd','Rendimentos'],['out','Outros']];
const IC=[['res','Reserva de emergência'],['rf','Renda fixa'],['tes','Tesouro Direto'],['aco','Ações'],['fii','Fundos imobiliários'],['prev','Previdência'],['cri','Cripto'],['out','Outros']];
const CL=t=>t==='r'?RC:t==='i'?IC:DC;
const TN={d:'Despesa',r:'Receita',i:'Investimento'};
const PAYS=['Pix','Débito','Crédito','Dinheiro'];
const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>JSON.parse(JSON.stringify(o||{}));
const catName=(t,c)=>(CL(t).find(x=>x[0]===c)||[,'Outros'])[1];
const parseVal=s=>{s=String(s||'').replace(/[^\d,.]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if((s.match(/\./g)||[]).length>1||/\.\d{3}$/.test(s))s=s.replace(/\./g,'');const n=Math.round(parseFloat(s)*100)/100;return isFinite(n)?n:NaN};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

let ym=today().slice(0,7);
let S={entries:[],budget:null},cfg={budget:null};
let type='d',cat='ali',pay='Pix',editId=null,fcat='';
let lastDel=null,tt=null,view=ls.get('fin.view')==='a'?'a':'m',yy=+today().slice(0,4);

const status=t=>$('st').textContent=t;
const monthBounds=k=>{const[y,m]=k.split('-').map(Number);return{y,m,days:new Date(y,m,0).getDate()}};
const budget=()=>S.budget??cfg.budget;

/* ---------- arquivos (backup/CSV) ---------- */
async function saveFile(name,data,mime,text){
 const file=new File([data],name,{type:mime});
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share(text?{files:[file],title:name,text}:{files:[file],title:name});return true}catch(e){if(e?.name==='AbortError')return false}
 }
 try{const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return true}catch{}
 if(typeof data!=='string'){toast('Não foi possível gerar o arquivo aqui',false);return false}
 try{await navigator.clipboard.writeText(data);toast('Copiado — cole numa nota',false);return false}catch{toast('Não foi possível salvar o arquivo',false);return false}
}

/* ---------- storage: só neste aparelho ---------- */
const canStore=(()=>{try{localStorage.setItem('fin.t','1');localStorage.removeItem('fin.t');return true}catch{return false}})();
/* validação: tudo que vem do armazenamento ou de um backup passa por aqui */
const MAXV=1e9,okV=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=MAXV;
function cleanEntry(e,k){
 if(!e||typeof e!=='object'||!okV(e.v)||typeof e.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.day)||(k&&e.day.slice(0,7)!==k))return null;
 const t=e.t==='r'||e.t==='i'?e.t:'d',c=String(e.c??'');
 return{id:String(e.id||rid()).slice(0,40),t,v:Math.round(e.v*100)/100,c:CL(t).some(x=>x[0]===c)?c:'out',d:String(e.d??'').slice(0,120),day:e.day,p:t==='d'&&PAYS.includes(e.p)?e.p:'',ts:Number.isFinite(+e.ts)?+e.ts:0};
}
function loadMonth(k){
 const m=ls.get('fin.m.'+k),o={entries:[],budget:null};
 if(m&&typeof m==='object'){if(Array.isArray(m.entries))o.entries=m.entries.map(e=>cleanEntry(e,k)).filter(Boolean);if(okV(m.budget))o.budget=m.budget}
 return o;
}
function openMonth(k){
 ym=k;S=loadMonth(k);
 if(typeof view!=='undefined'&&view==='a'){renderYear();return}
 setDayBounds();render();
}
function save(){ls.set('fin.m.'+ym,S)}
function saveCfg(){ls.set('fin.cfg',cfg)}
function backup(){
 const months={};
 try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('fin.m.'))months[k.slice(6)]=ls.get(k)}}catch{}
 return{app:'financas-do-mes',v:1,em:today(),cfg,months};
}
function restore(o){
 if(!o||o.app!=='financas-do-mes'||!o.months||typeof o.months!=='object'||Array.isArray(o.months))throw new Error('arquivo inválido');
 let n=0;
 for(const[k,m]of Object.entries(o.months)){
  if(!/^\d{4}-\d{2}$/.test(k)||!m||!Array.isArray(m.entries))continue;
  const cur=loadMonth(k),ids=new Set(cur.entries.map(e=>e.id));
  m.entries.slice(0,5000).forEach(e=>{const c=cleanEntry(e,k);if(c&&!ids.has(c.id)){cur.entries.push(c);ids.add(c.id);n++}});
  if(cur.budget==null&&okV(m.budget))cur.budget=m.budget;
  ls.set('fin.m.'+k,cur);
 }
 if(cfg.budget==null&&okV(o.cfg?.budget)){cfg.budget=o.cfg.budget;saveCfg()}
 return n;
}

/* ---------- form ---------- */
function setType(t){
 type=t;$('tD').setAttribute('aria-pressed',t==='d');$('tR').setAttribute('aria-pressed',t==='r');$('tI').setAttribute('aria-pressed',t==='i');
 const list=CL(t);if(!list.some(x=>x[0]===cat))cat=list[0][0];
 $('payw').hidden=t!=='d';drawForm();drawShort();
}
function drawForm(){
 const list=CL(type);
 $('cats').innerHTML=list.map(([k,n])=>`<button type="button" data-c="${k}" aria-pressed="${k===cat}">${n}</button>`).join('');
 $('pays').innerHTML=PAYS.map(p=>`<button type="button" data-p="${p}" aria-pressed="${p===pay}">${p}</button>`).join('');
 $('go').textContent=editId?'Salvar alteração':('Lançar '+TN[type].toLowerCase());
 $('cancel').hidden=!editId;
}
function setDayBounds(){
 const{days}=monthBounds(ym),d=$('day');d.min=ym+'-01';d.max=ym+'-'+pad(days);
 if(!d.value||d.value.slice(0,7)!==ym){const t=today();d.value=t.slice(0,7)===ym?t:(t>ym?d.max:d.min)}
}
function shake(el){el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake')}
function submit(e){
 e.preventDefault();
 const v=parseVal($('val').value);
 if(!okV(v)){shake($('val').parentNode);$('val').focus();return}
 let day=$('day').value;if(!day||day.slice(0,7)!==ym)day=$('day').min;
 const en={id:editId||rid(),t:type,v,c:cat,d:$('desc').value.trim().slice(0,120),day,p:type==='d'?pay:'',ts:Date.now()};
 if(editId){const i=S.entries.findIndex(x=>x.id===editId);if(i>=0){en.ts=S.entries[i].ts;S.entries[i]=en}else S.entries.push(en)}
 else S.entries.push(en);
 save();
 const was=editId;editId=null;$('val').value='';$('desc').value='';drawForm();render();
 toast(was?'Lançamento atualizado':`${TN[type]} de ${brl.format(v)} lançad${type==='i'?'o':'a'}`,false);
 $('val').focus();
}
function startEdit(id){
 const en=S.entries.find(x=>x.id===id);if(!en)return;
 editId=id;setType(en.t);cat=en.c;if(en.p)pay=en.p;
 $('val').value=en.v.toFixed(2).replace('.',',');$('desc').value=en.d||'';$('day').value=en.day;
 drawForm();render();$('fm').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});$('val').focus();
}
function del(id){
 const i=S.entries.findIndex(x=>x.id===id);if(i<0)return;
 lastDel={en:S.entries[i],k:ym};S.entries.splice(i,1);
 if(editId===id){editId=null;drawForm()}
 save();render();toast('Lançamento excluído',true);
}
function toast(msg,undo){
 $('tm').textContent=msg;$('tu').hidden=!undo;$('toast').hidden=false;
 clearTimeout(tt);tt=setTimeout(()=>{$('toast').hidden=true;lastDel=null},undo?6000:2200);
}

/* ---------- render ---------- */
let SH=[];
function drawShort(){
 const[y,m]=ym.split('-').map(Number);
 const keys=[0,1,2].map(i=>{let mm=m-i,y2=y;if(mm<1){mm+=12;y2--}return y2+'-'+pad(mm)});
 const all=[];keys.forEach(k=>{const src=k===ym?S:loadMonth(k);(src?.entries||[]).forEach(e=>{if((e.t||'d')===type)all.push(e)})});
 const g=new Map();
 all.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.ts-b.ts).forEach(e=>{const k=e.c+'|'+(e.d||'').trim().toLowerCase(),o=g.get(k)||{n:0};o.n++;o.e=e;g.set(k,o)});
 SH=[...g.values()].filter(o=>o.n>=2).sort((a,b)=>b.n-a.n).slice(0,8).map(o=>o.e);
 $('shw').hidden=!SH.length||!!editId;
 $('sh').innerHTML=SH.map((e,i)=>`<button type="button" data-s="${i}">${esc(e.d||catName(e.t,e.c))}<b>${brl.format(e.v)}</b></button>`).join('');
}
function render(){
 const{y,m,days}=monthBounds(ym);
 {const ml=new Date(y,m-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});$('mlabel').textContent=ml.charAt(0).toUpperCase()+ml.slice(1)}
 const E=S.entries,dsp=E.filter(e=>e.t==='d'||!e.t),rec=E.filter(e=>e.t==='r'),inv=E.filter(e=>e.t==='i');
 const sum=a=>a.reduce((s,e)=>s+e.v,0);
 const D=sum(dsp),R=sum(rec),I=sum(inv),B=budget();
 const t=today(),cur=t.slice(0,7);
 const elapsed=ym<cur?days:ym>cur?0:+t.slice(8);
 const left=ym<cur?0:ym>cur?days:days-elapsed+1;
 const mname=new Date(y,m-1,1).toLocaleDateString('pt-BR',{month:'long'});
 $('hk').textContent='Gasto em '+mname;
 $('hn').textContent=brl.format(D);
 $('fR').textContent=brl.format(R);
 $('fI').textContent=brl.format(I);$('fP').textContent=R?Math.round(I/R*100)+'%':'—';
 const sal=R-D-I;$('fS').textContent=brl.format(sal);$('fS').className=sal<0?'neg':'';
 if(B>0){
  const p=D/B;$('pbi').style.width=Math.min(p,1)*100+'%';$('pbi').className=p>1?'over':'';
  $('pbu').hidden=!(elapsed>0&&elapsed<days);$('pbu').style.left=elapsed/days*100+'%';
  $('pl1').textContent=Math.round(p*100)+'% do orçamento';
  const rest=B-D;$('pl2').textContent=rest>=0?brl.format(rest)+' restantes':brl.format(-rest)+' acima do orçamento';
  $('pl2').className=rest<0?'neg':'';
  $('fB').textContent=brl.format(B);$('be').textContent='Alterar';
  $('fDk').textContent=left>0?`Pode gastar por dia (${left} dia${left>1?'s':''})`:'Média por dia';
  const pd=left>0?(B-D)/left:D/Math.max(elapsed,1);
  $('fD').textContent=brl.format(Math.max(pd,0));$('fD').className=left>0&&pd<=0?'neg':'';
 }else{
  $('pbi').style.width='0';$('pbu').hidden=true;$('pl1').textContent='Defina um orçamento para acompanhar o ritmo';$('pl2').textContent='';
  $('fB').textContent='—';$('be').textContent='Definir';
  $('fDk').textContent='Média por dia';$('fD').textContent=brl.format(D/Math.max(elapsed,1));$('fD').className='';
 }
 $('sG').textContent=brl.format(D);
 if(B>0){$('sRk').textContent='Resta';$('sR').textContent=brl.format(B-D);$('sR').className=B-D<0?'neg':''}
 else{$('sRk').textContent='Sobra';$('sR').textContent=brl.format(sal);$('sR').className=sal<0?'neg':''}
 $('sDk').textContent=$('fDk').textContent.startsWith('Pode')?'Pode por dia':'Média por dia';$('sD').textContent=$('fD').textContent;$('sD').className=$('fD').className;
 drawShort();
 // categories
 const bc={};dsp.forEach(e=>bc[e.c]=(bc[e.c]||0)+e.v);
 const cs=Object.entries(bc).sort((a,b)=>b[1]-a[1]),mx=cs[0]?.[1]||1;
 $('cl').innerHTML=cs.length?cs.map(([c,v],i)=>`<div class="cat${i===0?' top':''}"><span>${esc(catName('d',c))}</span><div class="t"><i style="width:${v/mx*100}%"></i></div><b>${brl.format(v)}<em>${Math.round(v/D*100)}%</em></b></div>`).join(''):'<p class="empty">Nenhuma despesa neste mês ainda.</p>';
 $('ch').textContent=cs.length?`${catName('d',cs[0][0])} lidera: ${Math.round(cs[0][1]/D*100)}% dos gastos`:'Para onde foi o dinheiro';
 // days
 const bd=Array(days).fill(0);dsp.forEach(e=>{const d=+e.day.slice(8);if(d>=1&&d<=days)bd[d-1]+=e.v});
 const dm=Math.max(...bd)||1,td=cur===ym?+t.slice(8):0;
 $('dc').innerHTML=bd.map((v,i)=>`<div class="${i+1===td?'td':''}" title="Dia ${i+1}: ${brl.format(v)}"><i style="height:${v/dm*100}%"></i></div>`).join('');
 $('dl').innerHTML=[1,8,15,22,days].map(d=>`<span>${d}</span>`).join('');
 const bp={};dsp.forEach(e=>{const p=e.p||'Outro';bp[p]=(bp[p]||0)+e.v});
 $('pm').innerHTML=Object.entries(bp).sort((a,b)=>b[1]-a[1]).map(([p,v])=>`<span>${esc(p)} <b>${brl.format(v)}</b></span>`).join('');
 // filter chips
 const used=[...new Set(E.map(e=>e.t+':'+e.c))];
 $('fc').innerHTML=used.length>1?[`<button type="button" data-f="" aria-pressed="${!fcat}">Todas</button>`].concat(used.map(u=>{const[tp,c]=u.split(':');return`<button type="button" data-f="${esc(u)}" aria-pressed="${fcat===u}">${esc(catName(tp,c))}${tp==='r'?' (receita)':tp==='i'?' (investimento)':''}</button>`})).join(''):'';
 if(fcat&&!used.includes(fcat))fcat='';
 // list
 const q=$('q').value.trim().toLowerCase();
 const L=E.filter(e=>(!fcat||e.t+':'+e.c===fcat)&&(!q||[e.d,catName(e.t,e.c),e.p,String(e.v).replace('.',',')].join(' ').toLowerCase().includes(q)))
  .sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:b.ts-a.ts);
 $('lt').textContent=`Lançamentos (${E.length})`;
 const groups=[];L.forEach(e=>{let g=groups[groups.length-1];if(!g||g.day!==e.day)groups.push(g={day:e.day,items:[]});g.items.push(e)});
 $('list').innerHTML=groups.length?groups.map(g=>{
  const dt=new Date(g.day+'T12:00:00'),gd=g.items.filter(e=>e.t!=='r'&&e.t!=='i').reduce((s,e)=>s+e.v,0);
  const lab=g.day===t?'Hoje':dt.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'});
  return `<div class="day"><span>${esc(lab.charAt(0).toUpperCase()+lab.slice(1))}</span><span>${gd?'−'+brl.format(gd):''}</span></div>`+
   g.items.map(e=>`<div class="it${e.id===editId?' ed':''}"><div><p>${esc(e.d||catName(e.t,e.c))}</p><small>${esc(catName(e.t,e.c))}${e.p?' · '+esc(e.p):''}${e.t==='r'?' · receita':e.t==='i'?' · investimento':''}</small></div><b class="${e.t==='r'?'in':e.t==='i'?'iv':''}">${e.t==='r'?'+':e.t==='i'?'→ ':'−'}${brl.format(e.v)}</b><div class="ops"><button type="button" data-e="${esc(e.id)}">Editar</button><button type="button" data-x="${esc(e.id)}">Excluir</button></div></div>`).join('');
 }).join(''):`<p class="empty">${E.length?'Nada encontrado com esse filtro.':'Nenhum lançamento neste mês. Comece pelo valor ali em cima.'}</p>`;
}

/* ---------- events ---------- */
$('fm').addEventListener('submit',submit);
$('sh').onclick=e=>{const b=e.target.closest('[data-s]'),en=b&&SH[+b.dataset.s];if(!en)return;cat=en.c;if(en.p)pay=en.p;$('val').value=en.v.toFixed(2).replace('.',',');$('desc').value=en.d||'';drawForm();$('go').focus({preventScroll:true})};
$('tD').onclick=()=>setType('d');$('tR').onclick=()=>setType('r');$('tI').onclick=()=>setType('i');
$('cats').onclick=e=>{const b=e.target.closest('[data-c]');if(b){cat=b.dataset.c;drawForm();$('val').value?$('go').focus():$('val').focus()}};
$('pays').onclick=e=>{const b=e.target.closest('[data-p]');if(b){pay=b.dataset.p;drawForm()}};
$('cancel').onclick=()=>{editId=null;$('val').value='';$('desc').value='';drawForm();render()};
$('desc').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('fm').requestSubmit()}});
const shift=n=>{if(view==='a'){yy+=n;renderYear();return}let[y,m]=ym.split('-').map(Number);m+=n;if(m<1){m=12;y--}if(m>12){m=1;y++}editId=null;drawForm();openMonth(y+'-'+pad(m))};
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
$('be').onclick=()=>{$('bf').hidden=false;$('bud').value=budget()?String(budget()).replace('.',','):'';$('bud').focus()};
const setBud=()=>{const v=parseVal($('bud').value);if(!(v>=0&&v<=MAXV)){shake($('bud'));return}S.budget=v||null;cfg.budget=v||null;save();saveCfg();$('bf').hidden=true;render()};
$('bs').onclick=setBud;$('bud').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setBud()}if(e.key==='Escape')$('bf').hidden=true});
$('q').addEventListener('input',render);
$('fc').onclick=e=>{const b=e.target.closest('[data-f]');if(b){fcat=b.dataset.f;render()}};
$('list').onclick=e=>{const a=e.target.closest('[data-e]'),x=e.target.closest('[data-x]');if(a)startEdit(a.dataset.e);if(x)del(x.dataset.x)};
$('tu').onclick=()=>{if(lastDel&&lastDel.k===ym){S.entries.push(lastDel.en);save();render()}lastDel=null;$('toast').hidden=true};
$('csv').onclick=()=>sendReport(ym);

/* ---------- visão anual ---------- */
const MN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MNL=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
function yearData(y){
 return MN.map((_,i)=>{
  const k=y+'-'+pad(i+1),m=k===ym?S:loadMonth(k),E=m.entries||[];
  let d=0,r=0,iv=0;const bc={},ic={};
  E.forEach(e=>{if(e.t==='r')r+=e.v;else if(e.t==='i'){iv+=e.v;ic[e.c]=(ic[e.c]||0)+e.v}else{d+=e.v;bc[e.c]=(bc[e.c]||0)+e.v}});
  return{k,i,d,r,iv,bc,ic,n:E.length,b:m.budget??null};
 });
}
function setView(v){
 view=v;ls.set('fin.view',v);
 $('vM').setAttribute('aria-pressed',v==='m');$('vA').setAttribute('aria-pressed',v==='a');
 $('mv').hidden=v!=='m';$('yv').hidden=v!=='a';
 $('prev').setAttribute('aria-label',v==='a'?'Ano anterior':'Mês anterior');$('next').setAttribute('aria-label',v==='a'?'Próximo ano':'Próximo mês');
 $('ft').querySelector('p').hidden=v==='a';
 if(v==='a'){yy=+ym.slice(0,4);renderYear()}else openMonth(ym);
}
function renderYear(){
 const Y=yearData(yy),t=today(),cy=+t.slice(0,4),cm=+t.slice(5,7);
 $('mlabel').textContent=String(yy);
 const D=Y.reduce((s,m)=>s+m.d,0),R=Y.reduce((s,m)=>s+m.r,0),I=Y.reduce((s,m)=>s+m.iv,0);
 const used=Y.filter(m=>m.n>0),nm=used.length;
 $('yk').textContent='Gasto em '+yy;$('yn').textContent=brl.format(D);
 $('yR').textContent=brl.format(R);
 $('yI').textContent=brl.format(I);$('yP').textContent=R?Math.round(I/R*100)+'%':'—';
 $('yS').textContent=brl.format(R-D-I);$('yS').className=R-D-I<0?'neg':'';
 $('yM').textContent=nm?brl.format(D/nm):'—';
 const mx=Y.reduce((a,m)=>m.d>a.d?m:a,{d:0});
 $('yX').textContent=mx.d?MNL[mx.i]+' · '+brl.format(mx.d):'—';
 // orçamento anual = soma dos orçamentos dos meses com lançamentos ou orçamento
 const B=Y.reduce((s,m)=>s+((m.b??(m.n?cfg.budget:0))||0),0);
 if(B>0){const p=D/B;$('ybi').style.width=Math.min(p,1)*100+'%';$('ybi').className=p>1?'over':'';$('yl1').textContent=Math.round(p*100)+'% dos orçamentos somados';const rest=B-D;$('yl2').textContent=rest>=0?brl.format(rest)+' abaixo do orçado':brl.format(-rest)+' acima do orçado';$('yl2').className=rest<0?'neg':''}
 else{$('ybi').style.width='0';$('yl1').textContent=nm?`${nm} ${nm>1?'meses':'mês'} com lançamentos`:'Nenhum lançamento neste ano';$('yl2').textContent='';$('yl2').className=''}
 // gráfico
 const top=Math.max(...Y.map(m=>Math.max(m.d,m.r,m.iv)))||1;
 $('yh').textContent=mx.d&&nm>1?`${MNL[mx.i]} foi o mês que mais pesou`:'Mês a mês';
 $('yc').innerHTML=Y.map(m=>`<button type="button" data-m="${m.k}" class="${yy===cy&&m.i+1===cm?'now':''}" aria-label="${MNL[m.i]}: despesas ${brl.format(m.d)}, investido ${brl.format(m.iv)}, receitas ${brl.format(m.r)}"><div class="p"><i class="d" style="height:${m.d/top*100}%"></i><i class="v" style="height:${m.iv/top*100}%"></i><i class="r" style="height:${m.r/top*100}%${m.r?'':';border:0'}"></i></div></button>`).join('');
 let yl=$('yl');if(!yl){yl=document.createElement('div');yl.id='yl';yl.className='yl';$('yc').after(yl)}
 yl.innerHTML=MN.map(n=>`<span>${n}</span>`).join('');
 // categorias
 const bc={};Y.forEach(m=>{for(const c in m.bc)bc[c]=(bc[c]||0)+m.bc[c]});
 const cs=Object.entries(bc).sort((a,b)=>b[1]-a[1]),cm2=cs[0]?.[1]||1;
 $('ycl').innerHTML=cs.length?cs.map(([c,v],i)=>`<div class="cat${i===0?' top':''}"><span>${esc(catName('d',c))}</span><div class="t"><i style="width:${v/cm2*100}%"></i></div><b>${brl.format(v)}<em>${Math.round(v/D*100)}%</em></b></div>`).join(''):'<p class="empty">Nenhuma despesa neste ano ainda.</p>';
 $('ych').textContent=cs.length?`${catName('d',cs[0][0])} lidera o ano: ${Math.round(cs[0][1]/D*100)}% dos gastos`:'Para onde foi o dinheiro no ano';
 const ic={};Y.forEach(m=>{for(const c in m.ic)ic[c]=(ic[c]||0)+m.ic[c]});
 const is=Object.entries(ic).sort((a,b)=>b[1]-a[1]),im=is[0]?.[1]||1;
 $('yil').innerHTML=is.length?is.map(([c,v])=>`<div class="cat"><span>${esc(catName('i',c))}</span><div class="t"><i style="width:${v/im*100}%"></i></div><b>${brl.format(v)}<em>${Math.round(v/I*100)}%</em></b></div>`).join(''):'<p class="empty">Nenhum investimento lançado neste ano.</p>';
 // tabela
 const f=v=>v?brl.format(v):'<span class="z">—</span>';
 $('ytb').innerHTML=Y.map(m=>`<tr data-m="${m.k}"><td>${MNL[m.i]}</td><td>${f(m.r)}</td><td>${f(m.d)}</td><td>${f(m.iv)}</td><td class="${m.r-m.d-m.iv<0?'neg':''}">${m.n?brl.format(m.r-m.d-m.iv):'<span class="z">—</span>'}</td></tr>`).join('');
 $('ytf').innerHTML=`<tr><td>Total</td><td>${brl.format(R)}</td><td>${brl.format(D)}</td><td>${brl.format(I)}</td><td class="${R-D-I<0?'neg':''}">${brl.format(R-D-I)}</td></tr>`;
}
$('vM').onclick=()=>setView('m');$('vA').onclick=()=>setView('a');
const goMonth=e=>{const b=e.target.closest('[data-m]');if(b){ym=b.dataset.m;setView('m');scrollTo(0,0)}};
$('yc').onclick=goMonth;$('ytb').onclick=goMonth;
$('ycsv').onclick=()=>{const c=today().slice(0,7);sendReport(String(yy)===c.slice(0,4)?c:yy+'-12')};

/* ---------- relatório mensal (Excel) ---------- */
const monthData=k=>k===ym?S:loadMonth(k);
const xd=day=>{const[a,b,c]=day.split('-').map(Number);return(Date.UTC(a,b-1,c)-Date.UTC(1899,11,30))/864e5};
const byDay=(a,b)=>a.day<b.day?-1:a.day>b.day?1:(a.ts||0)-(b.ts||0);
const H=t=>({v:t,s:'head'});
function totals(E){const o={r:0,d:0,i:0};E.forEach(e=>o[e.t==='r'||e.t==='i'?e.t:'d']+=e.v);return o}
function entryRows(E){return E.map(e=>[{v:xd(e.day),s:'date'},TN[e.t]||'Despesa',catName(e.t,e.c),e.p||'',e.d||'',{v:e.v,s:'cur'}])}
function buildReport(k){
 const[y,m]=k.split('-').map(Number),mn=MNL[m-1],M=monthData(k),E=(M.entries||[]).slice().sort(byDay);
 const T=totals(E),B=M.budget??cfg.budget,Y=yearData(y).slice(0,m);
 const YT={r:0,d:0,i:0};Y.forEach(o=>{YT.r+=o.r;YT.d+=o.d;YT.i+=o.iv});
 // aba 1: resumo
 const bc={},bp={};E.forEach(e=>{if(e.t!=='r'&&e.t!=='i'){bc[e.c]=(bc[e.c]||0)+e.v;const p=e.p||'Outro';bp[p]=(bp[p]||0)+e.v}});
 const cs=Object.entries(bc).sort((a,b)=>b[1]-a[1]);
 const r1=[[{v:`Relatório de ${mn.toLowerCase()} de ${y}`,s:'title'}],[`Gerado em ${today().split('-').reverse().join('/')} pelo app Finanças do mês`],[],
  [H('Resumo do mês'),H('')],['Receitas',{v:T.r,s:'cur'}],['Despesas',{v:T.d,s:'cur'}],['Investido',{v:T.i,s:'cur'}],
  [{v:'Sobra (receitas − despesas − investido)',s:'b'},{f:'B5-B6-B7',v:T.r-T.d-T.i,s:'bcur'}],
  ['Orçamento de gastos',B?{v:B,s:'cur'}:'não definido'],['Orçamento usado',B?{f:'B6/B9',v:T.d/B,s:'pct'}:'—'],['Da receita foi investido',T.r?{f:'B7/B5',v:T.i/T.r,s:'pct'}:'—'],[],
  [H('Despesas por categoria'),H('Valor'),H('% das despesas')]];
 cs.forEach(([c,v])=>{const n=r1.length+1;r1.push([catName('d',c),{v,s:'cur'},{f:`B${n}/$B$6`,v:T.d?v/T.d:0,s:'pct'}])});
 r1.push([],[H('Por forma de pagamento'),H('Valor')]);
 Object.entries(bp).sort((a,b)=>b[1]-a[1]).forEach(([p,v])=>r1.push([p,{v,s:'cur'}]));
 r1.push([],[H(`Acumulado do ano (janeiro a ${mn.toLowerCase()})`),H('')],['Receitas',{v:YT.r,s:'cur'}],['Despesas',{v:YT.d,s:'cur'}],['Investido',{v:YT.i,s:'cur'}],[{v:'Sobra',s:'b'},{v:YT.r-YT.d-YT.i,s:'bcur'}],['Média de gastos por mês',{v:YT.d/m,s:'cur'}]);
 // aba 2: lançamentos do mês
 const n2=E.length+1,r2=[[H('Data'),H('Tipo'),H('Categoria'),H('Pagamento'),H('Descrição'),H('Valor')],...entryRows(E),[]];
 ['Despesa','Receita','Investimento'].forEach((t,i)=>r2.push(['',{v:'Total de '+t.toLowerCase()+(t==='Despesa'?'s':t==='Receita'?'s':'s'),s:'b'},'','','',{f:`SUMIF(B2:B${n2},"${t}",F2:F${n2})`,v:[T.d,T.r,T.i][i],s:'bcur'}]));
 // aba 3: acumulado mês a mês
 const r3=[[H('Mês'),H('Receitas'),H('Despesas'),H('Investido'),H('Sobra'),H('Orçamento'),H('Orçamento usado')]];
 Y.forEach((o,i)=>{const n=i+2,b=o.b??(o.n?cfg.budget:null);r3.push([MNL[i],{v:o.r,s:'cur'},{v:o.d,s:'cur'},{v:o.iv,s:'cur'},{f:`B${n}-C${n}-D${n}`,v:o.r-o.d-o.iv,s:'cur'},b?{v:b,s:'cur'}:'',b?{f:`C${n}/F${n}`,v:o.d/b,s:'pct'}:''])});
 const L=Y.length+1;r3.push([{v:'Total',s:'b'},...['B','C','D','E','F'].map((c,i)=>({f:`SUM(${c}2:${c}${L})`,v:[YT.r,YT.d,YT.i,YT.r-YT.d-YT.i,Y.reduce((s,o)=>s+((o.b??(o.n?cfg.budget:0))||0),0)][i],s:'bcur'})),'']);
 r3.push([{v:'Média por mês',s:'b'},...['B','C','D','E'].map((c,i)=>({f:`AVERAGE(${c}2:${c}${L})`,v:[YT.r,YT.d,YT.i,YT.r-YT.d-YT.i][i]/m,s:'bcur'}))]);
 // aba 4: categorias por mês
 const cats=DC.filter(([c])=>Y.some(o=>o.bc[c]));
 const lc=xlsxCol(m+1),r4=[[H('Categoria'),...MNL.slice(0,m).map(H),H('Total no ano')]];
 cats.forEach(([c,nm],i)=>{const n=i+2,vals=Y.map(o=>o.bc[c]||0);r4.push([nm,...vals.map(v=>({v,s:'cur'})),{f:`SUM(B${n}:${lc}${n})`,v:vals.reduce((a,b)=>a+b,0),s:'bcur'}])});
 const L4=cats.length+1;r4.push([{v:'Total',s:'b'},...Y.map((o,i)=>({f:`SUM(${xlsxCol(i+1)}2:${xlsxCol(i+1)}${L4})`,v:o.d,s:'bcur'})),{f:`SUM(${xlsxCol(m+1)}2:${xlsxCol(m+1)}${L4})`,v:YT.d,s:'bcur'}]);
 // aba 5: lançamentos do ano
 const all=[];Y.forEach(o=>(monthData(o.k).entries||[]).forEach(e=>all.push(e)));all.sort(byDay);
 const r5=[[H('Data'),H('Tipo'),H('Categoria'),H('Pagamento'),H('Descrição'),H('Valor')],...entryRows(all)];
 const bytes=makeXlsx([
  {name:'Resumo do mês',cols:[40,18,16],rows:r1},
  {name:'Lançamentos do mês',cols:[12,14,22,12,32,14],rows:r2,freeze:1,filter:`A1:F${n2}`},
  {name:'Acumulado do ano',cols:[14,15,15,15,15,15,16],rows:r3,freeze:1},
  {name:'Categorias no ano',cols:[22,...Array(m).fill(13),15],rows:r4,freeze:1},
  {name:'Lançamentos do ano',cols:[12,14,22,12,32,14],rows:r5,freeze:1,filter:`A1:F${all.length+1}`}]);
 const top=cs[0];
 const text=[`Fechamento de ${mn.toLowerCase()} de ${y}`,`Receitas: ${brl.format(T.r)}`,`Despesas: ${brl.format(T.d)}${B?` (${Math.round(T.d/B*100)}% do orçamento)`:''}`,`Investido: ${brl.format(T.i)}`,`Sobra: ${brl.format(T.r-T.d-T.i)}`,top?`Maior gasto: ${catName('d',top[0])} (${brl.format(top[1])})`:'',`No ano até ${mn.toLowerCase()}: gastos ${brl.format(YT.d)}, investido ${brl.format(YT.i)}, sobra ${brl.format(YT.r-YT.d-YT.i)}`].filter(Boolean).join('\n');
 return{bytes,text,name:`Financas-${k}.xlsx`,T};
}
async function sendReport(k){
 let r;try{r=buildReport(k)}catch(e){toast('Não deu para gerar o relatório: '+e.message,false);return false}
 return saveFile(r.name,r.bytes,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',r.text);
}
function checkClosing(){
 const t=today();let[y,m]=t.split('-').map(Number);m--;if(m<1){m=12;y--}
 const prev=y+'-'+pad(m),M=monthData(prev);
 if(ls.get('fin.rep')===prev||ls.get('fin.snz')===t||!(M.entries||[]).length){$('close').hidden=true;return}
 const T=totals(M.entries);
 $('clT').textContent=`Fechamento de ${MNL[m-1].toLowerCase()} pronto`;
 $('clS').textContent=`Gastos ${brl.format(T.d)} · investido ${brl.format(T.i)} · sobra ${brl.format(T.r-T.d-T.i)}. Excel com o mês e o acumulado do ano.`;
 $('close').hidden=false;$('clGo').dataset.k=prev;
}
$('clGo').onclick=async()=>{const k=$('clGo').dataset.k;if(await sendReport(k)){ls.set('fin.rep',k);$('close').hidden=true;toast('Relatório gerado',false)}};
$('clNo').onclick=()=>{ls.set('fin.snz',today());$('close').hidden=true};

/* ---------- hot reload state + boot ---------- */
function start(d){
 d=d||{};{const c=ls.get('fin.cfg');cfg={budget:okV(c?.budget)?c.budget:null}}
 if(d.ym){ym=d.ym;type=d.type||'d';cat=d.cat||cat;pay=d.pay||pay;editId=d.editId||null;fcat=d.fcat||'';$('val').value=d.v||'';$('desc').value=d.d||'';$('q').value=d.q||'';$('day').value=d.day||''}
 setType(type);setView(view);checkClosing();
}
start({});
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
navigator.storage?.persist?.().catch(()=>{});
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='updated')$('upd').hidden=false});
$('updb').onclick=()=>location.reload();

if(!canStore){$('st').hidden=false;status('Este navegador não deixa salvar: os lançamentos se perdem ao fechar a página.')}

$('bk').onclick=async()=>{
 const json=JSON.stringify(backup());
 if(await saveFile(`financas-backup-${today()}.json`,json,'application/json'))toast('Backup pronto — salve em Arquivos',false);
};
$('rf').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 if(f.size>5e6){toast('Arquivo grande demais para ser um backup do app',false);return}
 try{const n=restore(JSON.parse(await f.text()));openMonth(ym);toast(n?`${n} lançamento${n>1?'s':''} restaurado${n>1?'s':''}`:'Nada novo no backup',false)}
 catch(err){toast('Não deu para ler o backup: '+err.message,false)}
};
}
