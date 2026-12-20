// Своя гра: запуск `node server.js` (потрібен лише Node.js 16+, без встановлення пакетів)
const http=require('http'),os=require('os'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||3000,KEY=process.env.HOST_KEY||String(1000+Math.floor(Math.random()*9000));
const FILE=path.join(__dirname,'questions.json');
const MEDIA=path.join(__dirname,'media');   // тут лежать завантажені картинки й музика; сюди ж можна покласти власні файли
const MAXFILE=10*1024*1024;
const EXT={jpg:{m:'image/jpeg',t:'image'},jpeg:{m:'image/jpeg',t:'image'},png:{m:'image/png',t:'image'},gif:{m:'image/gif',t:'image'},webp:{m:'image/webp',t:'image'},
  mp3:{m:'audio/mpeg',t:'audio'},wav:{m:'audio/wav',t:'audio'},ogg:{m:'audio/ogg',t:'audio'},m4a:{m:'audio/mp4',t:'audio'},aac:{m:'audio/aac',t:'audio'}};
const guess=u=>/\.(mp3|wav|ogg|oga|m4a|aac|flac)(\?|#|$)/i.test(u)?'audio':'image';

// Початкові питання (далі їх можна змінювати просто на сторінці ведучого). Ціни: за замовчуванням 100, 200, 300…
const R=(a,f,v)=>({q:'розгадай ребус',a,v,m:'/media/'+f+'.jpg',mt:'image'});
const F=(a,f,v)=>({q:'Що на фото?',a,v,m:'/media/'+f+'.jpg',mt:'image'});
const H=(a,f,v)=>({q:'Що це?',a,v,m:'/media/'+f+'.jpg',mt:'image'});
const P=(a,f,v)=>({q:'Що це за запчастина?',a,v,m:'/media/'+f+'.jpg',mt:'image'});
const DEF=[
{c:"Велоцераптор",q:[
  H("Шаурмуха","tvar-200",200),H("Доберманго","tvar-400",400),H("Пікінесквік","tvar-600",600),
  H("Сурікатер","tvar-800",800),H("Ракомакофон","tvar-1000",1000)]},
{c:"МТЗ-82",q:[
  P("Шатун з поршнем","mtz-200",200),P("Форсунка","mtz-400",400),P("Паливний насос високого тиску (ТНВД)","mtz-600",600),
  P("Гідророзподільник Р-80","mtz-800",800),P("Гідронасос НШ-32","mtz-1000",1000)]},
{c:"Лайтклаб",q:[
  {q:"Дата самого першого клубу",a:"5 липня 2025 року",v:200},
  {q:"Скільки днів тривав фестиваль цього літа?",a:"5",v:400},
  {q:"Скільки запрошень учора було роздано?",a:"34",v:600},
  {q:"Скільки людей у команді Лайтклабу?",a:"15",v:800},
  {q:"Скільки днів пройшло з першого тижня Адвенту?",a:"22",v:1000}]},
{c:"Хто пчьолак уважаєт",q:[
  {q:"Скільки очей у бджіл?",a:"5",v:200},
  {q:"Скільки яєць можуть відкладати бджоли на місяць?",a:"2000",v:400},
  {q:"Чи є у бджіл власна система GPS?",a:"Ні",v:600},
  {q:"Чи уважаєте ви пчілок?",a:"Да",v:800},
  {q:"Чи правда, що бджоли можуть навчитися відрізняти картини Моне від картин Пікассо?",a:"Так",v:1000}]},
{c:"Цифри",q:[
  {q:"Скільки кольорів у веселки?",a:"7",v:200},
  {q:"Скільки ніг у павука?",a:"8",v:400},
  {q:"Скільки гравців однієї команди одночасно на полі у футболі?",a:"11",v:600},
  {q:"Скільки зубів у дорослої людини, якщо рахувати зуби мудрості?",a:"32",v:800},
  {q:"Скільки клавіш на стандартному піаніно?",a:"88",v:1000,sp:"risk"}]},
{c:"Цитати",q:[
  {q:"Закінчіть цитату Шевченка: «Борітеся — поборете, …»",a:"Вам Бог помагає",v:200},
  {q:"Хто сказав: «Іду на ви»?",a:"Князь Святослав",v:400},
  {q:"Хто сказав «Veni, vidi, vici» («Прийшов, побачив, переміг»)?",a:"Юлій Цезар",v:600},
  {q:"Закінчіть цитату Шевченка: «І буде син, і буде мати, …»",a:"І будуть люди на землі",v:800},
  {q:"Що означає вислів Лесі Українки «Contra spem spero»?",a:"Без надії сподіваюсь",v:1000}]},
{c:"Кіт у мішку",q:[
  {q:"Скільки зірок на прапорі Європейського Союзу?",a:"12",v:600,sp:"cat"}]}];

// Перевірка й очищення питань (і з файлу, і з редактора): до 12 категорій, до 20 питань у кожній
const lim=(s,n)=>String(s==null?'':s).trim().slice(0,n);
function clean(src){
  if(!Array.isArray(src))return null;
  const out=[];
  for(const cat of src.slice(0,12)){
    if(!cat||!Array.isArray(cat.q))continue;
    const qs=[];
    for(const it of cat.q.slice(0,20)){
      const o=Array.isArray(it)?{q:it[0],a:it[1],v:it[2]}:(it||{});
      const q=lim(o.q,300),a=lim(o.a,200);let m=lim(o.m,500);
      if(!/^(https?:\/\/|\/media\/)/i.test(m))m='';
      if(!q&&!a&&!m)continue;
      const n=Math.round(+o.v),mt=m?(o.mt==='audio'||o.mt==='image'?o.mt:guess(m)):'';
      qs.push({q,a,m,mt,v:Number.isFinite(n)&&n>0?Math.min(n,100000):100*(qs.length+1),u:o.u?1:0,sp:(o.sp==='cat'||o.sp==='risk')?o.sp:''});
    }
    if(qs.length)out.push({c:lim(cat.c,40)||'Категорія',q:qs});
  }
  return out.length?out:null;
}
let Q=null;try{Q=clean(JSON.parse(fs.readFileSync(FILE,'utf8')))}catch(e){}
Q=Q||clean(DEF);Q.forEach(c=>c.q.forEach(x=>x.u=0));
function saveQ(){try{fs.writeFileSync(FILE,JSON.stringify(Q.map(c=>({c:c.c,q:c.q.map(x=>({q:x.q,a:x.a,v:x.v,m:x.m,mt:x.mt,sp:x.sp||''}))})),null,1))}catch(e){}}

const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal);
const URL_=process.env.PUBLIC_URL||('http://'+(ip?ip.address:'localhost')+':'+PORT);
let S,AN=0,clients=new Set();
setInterval(()=>clients.forEach(c=>{try{c.res.write(': ping\n\n')}catch(e){}}),25000);
function fresh(keep){const p={};if(keep)for(const[i,v]of Object.entries(S.players))p[i]={n:v.n,s:0};
  const tot=Q.reduce((n,c)=>n+c.q.length,0);
  S={turn:1,phase:'board',audio:{on:false,n:AN},players:p,chooserId:null,chooserName:'',cell:null,seq:0,round:0,locked:[],buzzer:null,result:'',proposal:null,only:null,x2:{t:Math.max(2,Math.round(tot*(.35+Math.random()*.3))),h:null,armed:false,used:false}}}
fresh();
// ×2: один раз за гру, у випадковий момент, комусь із нижньої половини таблиці
function grantX2(){const a=Object.entries(S.players).sort((x,y)=>x[1].s-y[1].s);if(!a.length)return;const pool=a.slice(0,Math.max(1,Math.ceil(a.length/2)));S.x2.h=pool[Math.floor(Math.random()*pool.length)][0]}
// смішні нагороди у фіналі (поза трійкою призерів)
function awards(){
  const a=Object.entries(S.players).map(([id,v])=>({id,n:v.n,s:v.s,r:v.r||0,w:v.w||0})).sort((x,y)=>y.s-x.s),used=new Set(a.slice(0,3).map(x=>x.id)),out=[];
  const give=(t,f,ok)=>{const c=a.filter(x=>!used.has(x.id)&&ok(x)).sort((x,y)=>f(y)-f(x))[0];if(c){used.add(c.id);out.push({n:c.n,t})}};
  give('😅 Найсміливіший оптиміст',x=>x.w,x=>x.w>=2);give('🎯 Снайпер відповідей',x=>x.r,x=>x.r>=2);
  if(a.length>=5)give('🐢 Почесний наздоганяч',x=>-x.s,x=>true);
  return{awards:out}}
function cd(k){const m=/^(\d+)-(\d+)$/.exec(k||'');if(!m)return null;const c=Q[+m[1]],x=c&&c.q[+m[2]];return x?{c:c.c,v:x.v,q:x.q,a:x.a,m:x.m,mt:x.mt,sp:x.sp||'',x}:null}
function view(role,url){const c=S.cell?cd(S.cell):null;
  return{phase:S.phase,turn:S.turn,chooserId:S.chooserId,chooserName:S.chooserName,buzzer:S.buzzer,locked:S.locked,result:S.result,audio:S.audio,proposal:role==='player'?null:S.proposal,only:S.only,onlyName:S.only&&S.players[S.only]?S.players[S.only].n:'',x2:{h:role==='screen'?null:S.x2.h,armed:S.x2.armed,used:S.x2.used,an:S.x2.armed&&S.players[S.x2.h]?S.players[S.x2.h].n:''},fin:S.phase==='final'?awards():null,url:url||URL_,
    cols:Q.map(x=>({c:x.c,cells:x.q.map(y=>({v:y.v,u:!!y.u,sp:role==='host'?y.sp:undefined}))})),qs:role==='host'?Q:null,
    players:Object.entries(S.players).map(([id,v])=>({id,n:v.n,s:v.s})),
    cur:c&&{c:c.c,v:c.v,sp:c.sp||'',q:(role==='player'||(role==='screen'&&S.phase==='cat'))?null:c.q,m:(role==='player'||(role==='screen'&&S.phase==='cat'))?null:c.m,mt:(role==='player'||(role==='screen'&&S.phase==='cat'))?null:c.mt,a:(role==='host'||(role==='screen'&&S.phase==='reveal'))?c.a:null}}}
const send=c=>c.res.write('data: '+JSON.stringify(view(c.role,c.url))+'\n\n');
const push=()=>clients.forEach(c=>{try{send(c)}catch(e){}});
function host(j){
  if(j.key!==KEY)return{ok:false,err:'Невірний пароль ведучого: відкрийте сторінку за посиланням із ?key=…'};const b=S.buzzer,cc=S.cell?cd(S.cell):null,v=cc?cc.v:0;
  switch(j.a){
    case'open':{const x=cd(j.cell);if(S.phase==='board'&&x&&!x.x.u){x.x.u=1;Object.assign(S,{phase:'read',audio:{on:false,n:++AN},cell:j.cell,seq:Date.now(),round:0,locked:[],buzzer:null,result:'',proposal:null});S.x2.armed=false;S.only=null;if(x.sp==='cat')S.phase='cat';else if(x.sp==='risk'&&S.chooserId&&S.players[S.chooserId])S.only=S.chooserId;if(!S.x2.h&&!S.x2.used&&S.turn>=S.x2.t)grantX2()}break}
    case'ob':if(S.phase==='read'){S.phase='buzz';if(!S.audio.on&&cc&&cc.x.mt==='audio'&&cc.x.m)S.audio={on:true,n:++AN}}break;
    case'aplay':if((S.phase==='read'||S.phase==='buzz')&&cc&&cc.x.mt==='audio'&&cc.x.m)S.audio={on:true,n:++AN};break;
    case'astop':S.audio={on:false,n:S.audio.n};break;
    case'who':if(S.phase==='buzz'&&S.players[j.id]){S.buzzer={id:j.id,name:S.players[j.id].n};S.phase='answer'}break;
    case'ok':if(S.phase==='answer'&&b&&S.players[b.id]){const k=cc&&cc.sp==='risk'?2:1,m=(k===1&&S.x2.armed&&S.x2.h===b.id&&!S.x2.used)?2:k,p=S.players[b.id];if(m===2&&k===1)S.x2.used=true;p.s+=v*m;p.r=(p.r||0)+1;Object.assign(S,{phase:'reveal',chooserId:b.id,chooserName:b.name,only:null,result:'✓ '+b.name+' +'+v*m+(k===2?' 🎲×2':m===2?' ⚡×2':'')})}break;
    case'no':if(S.phase==='answer'&&b&&S.players[b.id]){const k=cc&&cc.sp==='risk'?2:1,p=S.players[b.id],t=(k===2?' 🎲×2':'');p.s-=v*k;p.w=(p.w||0)+1;if(S.x2.armed&&S.x2.h===b.id&&!S.x2.used){S.x2.used=true;S.x2.armed=false}if(S.only){Object.assign(S,{phase:'reveal',buzzer:null,only:null,result:'✗ '+b.name+' −'+v*k+t})}else{S.locked.push(b.id);Object.assign(S,{phase:'buzz',round:S.round+1,buzzer:null,result:'✗ '+b.name+' −'+v*k+t})}}break;
    case'skip':if(['read','buzz','answer','cat'].includes(S.phase))Object.assign(S,{phase:'reveal',result:'Показуємо відповідь'});break;
    case'next':if(S.phase==='reveal'){S.x2.armed=false;Object.assign(S,{phase:Q.some(c=>c.q.some(x=>!x.u))?'board':'final',turn:S.turn+1,cell:null,buzzer:null,only:null,result:'',proposal:null})}break;
    case'catto':if(S.phase==='cat'&&S.players[j.to]&&j.to!==S.chooserId){S.only=j.to;S.phase='read';S.result='🐱 Питання для: '+S.players[j.to].n}break;
    case'finish':if(S.phase==='board')S.phase='final';break;
    case'reset':Q.forEach(c=>c.q.forEach(x=>x.u=0));fresh(true);break;
    case'kick':{const id=j.id;delete S.players[id];
      if(S.buzzer&&S.buzzer.id===id&&S.phase==='answer'){S.buzzer=null;S.phase='buzz'}
      if(S.chooserId===id){S.chooserId=null;S.chooserName='';S.proposal=null}
      if(S.only===id)S.only=null;S.locked=S.locked.filter(x=>x!==id);if(S.x2.h===id&&!S.x2.used){S.x2.h=null;S.x2.armed=false}break}
    case'kickall':S.only=null;S.players={};S.locked=[];S.chooserId=null;S.chooserName='';S.proposal=null;if(!S.x2.used){S.x2.h=null;S.x2.armed=false}
      if(S.phase==='answer'){S.buzzer=null;S.phase='buzz'}break;
    case'setq':{
      if(S.phase!=='board')return{ok:false,err:'Зараз іде питання. Зберегти можна, коли на екрані таблиця (натисніть «Далі»).'};
      const src=Array.isArray(j.qs)?j.qs:[];
      for(const c of src)for(const x of(c&&Array.isArray(c.q)?c.q:[])){
        if(!x||Array.isArray(x))continue;let m=String(x.m||'').trim();
        if(/^media\//i.test(m))m='/'+m;
        x.m=m;
        if(m&&!/^(https?:\/\/|\/media\/)/i.test(m))return{ok:false,err:'Некоректне посилання на медіа у питанні «'+lim(x.q||x.a,40)+'»: '+lim(m,60)+'. Воно має починатися з https:// або /media/'}}
      const n=clean(src);if(!n)return{ok:false,err:'Додайте хоча б одне питання'};
      Q=n;S.proposal=null;saveQ();return{ok:true}}
  }}
function handle(p,j){
  const snap=()=>JSON.stringify([S,Q]),before=snap();
  let r;if(p==='/api/host')r=host(j);
  else if(p==='/api/join'){const n=String(j.name||'').trim().slice(0,20);if(n&&j.id&&(S.players[j.id]||Object.keys(S.players).length<200)){S.players[j.id]=S.players[j.id]||{s:0};S.players[j.id].n=n}}
  else if(p==='/api/buzz'){if(S.phase==='buzz'&&S.players[j.id]&&!S.locked.includes(j.id)&&(!S.only||S.only===j.id)){S.buzzer={id:j.id,name:S.players[j.id].n};S.phase='answer'}}
  else if(p==='/api/pick'){if(S.phase==='board'&&j.id===S.chooserId){const x=cd(j.cell);if(x&&!x.x.u)S.proposal=j.cell}}
  else if(p==='/api/cat'){if(S.phase==='cat'&&j.id===S.chooserId&&S.players[j.to]&&j.to!==j.id){S.only=j.to;S.phase='read';S.result='🐱 Питання для: '+S.players[j.to].n}}
  else if(p==='/api/x2'){if(S.x2.h===j.id&&!S.x2.used&&(S.phase==='read'||S.phase==='buzz')&&!S.locked.includes(j.id)&&(!S.only||S.only===j.id))S.x2.armed=true}
  else return;
  if(snap()!==before)push();return r}
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='GET'&&u.pathname==='/api/events'){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive','X-Accel-Buffering':'no'});
    const h=req.headers.host||'',c={res,url:/^(localhost|127\.)/.test(h)?URL_:(req.headers['x-forwarded-proto']||'http').split(',')[0]+'://'+h,role:u.searchParams.get('key')===KEY?'host':u.searchParams.get('role')==='screen'?'screen':'player'};clients.add(c);send(c);req.on('close',()=>clients.delete(c));return}
  if(req.method==='GET'&&/^\/media\/[\w.-]+$/.test(u.pathname)){
    const n=u.pathname.slice(7),T=EXT[path.extname(n).slice(1).toLowerCase()],f=path.join(MEDIA,n);
    if(!T||n.includes('..')){res.writeHead(404);res.end();return}
    fs.stat(f,(err,st)=>{
      if(err||!st.isFile()){res.writeHead(404);res.end();return}
      const rg=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||''),h={'Content-Type':T.m,'Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'};
      let s=0,e=st.size-1,code=200;
      if(rg&&(rg[1]||rg[2])){
        if(rg[1]){s=+rg[1];if(rg[2])e=Math.min(+rg[2],e)}else s=Math.max(0,st.size-+rg[2]);
        if(s>e){res.writeHead(416,{'Content-Range':'bytes */'+st.size});res.end();return}
        code=206;h['Content-Range']='bytes '+s+'-'+e+'/'+st.size}
      h['Content-Length']=e-s+1;res.writeHead(code,h);
      fs.createReadStream(f,{start:s,end:e}).on('error',()=>res.destroy()).pipe(res)});
    return}
  if(req.method==='POST'&&u.pathname==='/api/upload'){
    const ext=(u.searchParams.get('ext')||'').toLowerCase(),T=EXT[ext];
    if(u.searchParams.get('key')!==KEY||!T){res.writeHead(403);res.end('no');return}
    const ch=[];let size=0,dead=false;
    req.on('data',d=>{if(dead)return;size+=d.length;if(size>MAXFILE){dead=true;res.writeHead(413,{Connection:'close'});res.end('big');return}ch.push(d)});
    req.on('end',()=>{if(dead)return;
      const name=crypto.randomBytes(6).toString('hex')+'.'+ext;
      try{fs.mkdirSync(MEDIA,{recursive:true});fs.writeFileSync(path.join(MEDIA,name),Buffer.concat(ch))}catch(e){res.writeHead(500);res.end('err');return}
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({url:'/media/'+name,t:T.t}))});
    return}
  if(req.method==='POST'){
    const max=u.pathname==='/api/host'?400000:5000;let b='',dead=false;req.setEncoding('utf8');
    req.on('data',d=>{if(dead)return;b+=d;if(b.length>max){dead=true;res.writeHead(413);res.end();req.destroy()}});
    req.on('end',()=>{if(dead)return;let j={};try{j=JSON.parse(b)}catch(e){}if(!j||typeof j!=='object')j={};
      let r;try{r=handle(u.pathname,j)}catch(e){console.error(e)}res.end(r?JSON.stringify(r):'ok')});return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(PAGE);
}).listen(PORT,()=>{console.log('\nГравці:          '+URL_+'\nВеликий екран:   '+URL_+'/screen\nВедучий (пароль '+KEY+'):  '+URL_+'/host?key='+KEY+'\n')});

const PAGE=String.raw`<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Своя гра</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1a0612"><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Rowdies:wght@700&display=swap" rel="stylesheet"><style>
:root{--bg:#1a0612;--card:#2a0d1c;--card2:#7a1238;--ink:#fff4e0;--mut:#dcb8aa;--gold:#ffc83d;--on:#1a0612;--ok:#fff4e0;--bad:#ff8fa0;--coral:#ff5a4e;--bd:rgba(255,200,61,.2);--num:Rowdies,ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;color:var(--ink);background:radial-gradient(1100px 560px at 15% -10%,#4a0f26 0,transparent 62%),var(--bg);font:16px/1.4 ui-rounded,"SF Pro Rounded",Nunito,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#app{max-width:900px;margin:0 auto;padding:16px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:20px;padding:16px;margin:12px 0}
button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 18px;background:var(--gold);color:var(--on);cursor:pointer;transition:transform .12s,filter .12s}
button:hover{filter:brightness(1.08)}button:active{transform:scale(.97)}button:disabled{opacity:.35;filter:none;cursor:default}
button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
button.ok{background:var(--ok);color:var(--on)}button.bad{background:var(--bad);color:#3a0a14}button.gh{background:transparent;color:var(--mut);border:1px solid var(--bd)}
button.x{padding:8px 12px;background:rgba(255,255,255,.08);color:var(--mut)}button.x.arm{background:var(--bad);color:#3a0a14}
input,textarea,select{font:inherit;padding:14px;border-radius:14px;border:1px solid var(--bd);background:#33091a;color:var(--ink);width:100%;margin-bottom:10px;outline:0}input:focus,textarea:focus,select:focus{border-color:var(--gold)}
textarea{font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;resize:vertical}
.gw{overflow-x:auto}
.grid{display:grid;gap:8px}.grid .h{font-size:12px;font-weight:700;text-align:center;color:var(--mut);padding:4px 0;overflow-wrap:anywhere}
.grid button{padding:16px 0;font-size:20px;color:var(--gold);background:var(--card2);box-shadow:inset 0 0 0 1px var(--bd);font-variant-numeric:tabular-nums}
.grid button.ok{background:var(--gold);color:var(--on);box-shadow:0 0 0 4px rgba(240,191,69,.35)}
.big{font-size:22px;font-weight:800;margin:8px 0}.mut{color:var(--mut);font-size:14px}.row,.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.tag{display:inline-block;background:var(--card2);border-radius:99px;padding:6px 14px;color:var(--mut);font-weight:700}.tag b{color:var(--gold);margin-left:6px}
.lb{display:flex;align-items:center;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05);margin-top:5px}.lb .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lb .x{margin-left:10px}
.lb b{color:var(--gold);font-variant-numeric:tabular-nums}.lb b.neg{color:var(--bad)}.me{box-shadow:inset 0 0 0 2px var(--gold)}
.rk{display:inline-grid;place-items:center;width:1.7em;height:1.7em;border-radius:50%;background:rgba(255,255,255,.12);font-size:.85em;font-weight:800;margin-right:12px;flex:none}
.rk[data-r="1"]{background:var(--gold);color:var(--on)}.rk[data-r="2"]{background:#f1e7dc;color:#4a0f1d}.rk[data-r="3"]{background:#d9a066;color:#2e1604}
#buzz{width:100%;padding:60px 0;font-size:32px;border-radius:30px;background:var(--gold);color:var(--on);margin-top:14px;box-shadow:0 10px 0 #a67c14}
#buzz:not(:disabled){animation:pulse 1.4s ease-in-out infinite}#buzz:disabled{opacity:1;background:var(--card2);color:var(--mut);box-shadow:0 10px 0 #1d050b}
@keyframes pulse{50%{box-shadow:0 10px 0 #a67c14,0 0 0 16px rgba(240,191,69,.25)}}@media(prefers-reduced-motion:reduce){#buzz{animation:none!important}}
.qr{display:grid;grid-template-columns:90px 1fr 1fr auto;gap:8px;align-items:start}.qr input,.cn{margin-bottom:8px}.qr .x{order:4;margin-top:4px}
@media(max-width:640px){.qr{grid-template-columns:80px 1fr auto}.qr .x{order:0}.qr input[data-f=a]{grid-column:1/-1}}
.mr{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 6px}.mr select{width:auto;margin:0}.mr input{flex:1;min-width:180px;margin:0}
label.fb{font-weight:700;border:1px solid var(--bd);border-radius:14px;padding:12px 18px;color:var(--mut);cursor:pointer}label.fb:hover{color:var(--gold)}
.qb{padding:8px 0;border-top:1px solid var(--bd)}.pv{display:block;max-width:100%;max-height:140px;border-radius:10px;margin:8px 0}audio.pv{width:100%;height:36px}
#msg:not(:empty){position:sticky;top:0;z-index:5;background:var(--bg);padding:8px 10px;border-radius:10px;border:1px solid var(--bd);margin-bottom:8px}
.simg{display:block;max-width:100%;max-height:52vh;object-fit:contain;border-radius:16px;margin:1vw 0}
.scr #app{max-width:none;padding:2.2vw}.sg{display:grid;grid-template-columns:2.2fr 1fr;gap:2.4vw;align-items:start}
.sbig{font-size:clamp(22px,3vw,48px);font-weight:800;margin:1vw 0}.sq{font-size:clamp(30px,4.8vw,80px);font-weight:800;line-height:1.15;margin:2vw 0}
.scr .tag{font-size:clamp(14px,1.8vw,28px)}.scr .grid{gap:.8vw}.scr .grid .h{font-size:clamp(12px,1.6vw,26px);color:#f3dcc4}
.sc{background:var(--card2);color:var(--gold);text-align:center;border-radius:24px;padding:2.2vw 0;font:700 clamp(22px,calc(17vw / var(--n,4)),84px)/1.1 var(--num);box-shadow:inset 0 0 0 1px var(--bd)}.sc.u{background:#2a0d1c;box-shadow:none;color:transparent}
.scr .lb{font-size:clamp(15px,1.9vw,30px);padding:.7vw 1vw}.scr .mut{font-size:clamp(14px,1.7vw,28px)}
.tt{color:var(--mut);font-size:.68em;margin-left:.5em}
.sc.pk{background:var(--gold);color:var(--on);box-shadow:0 0 0 .5vw rgba(240,191,69,.4);animation:glow 1s ease-in-out infinite alternate}@keyframes glow{to{transform:scale(1.07);box-shadow:0 0 2vw .8vw rgba(240,191,69,.6)}}
.x2b{width:100%;margin-top:16px;padding:16px;font-size:18px;background:var(--bad);color:#3a0a14}
.fh{font-size:clamp(28px,4.4vw,72px);font-weight:800;text-align:center;margin:1vw 0;opacity:0;animation:pop .8s forwards}
.pod{display:flex;align-items:flex-end;justify-content:center;gap:2vw;min-height:58vh;margin-top:1vw}
.pl{flex:1;max-width:27vw;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center}
.who{opacity:0;transform:translateY(20px);animation:pop .7s forwards;margin-bottom:1vw}
.wn{font-size:clamp(20px,2.8vw,46px);font-weight:800;overflow-wrap:anywhere}.ws{font-size:clamp(22px,3.2vw,52px);font-weight:800;color:var(--gold)}.wt{font-size:clamp(13px,1.5vw,24px);color:var(--mut)}
.bar{width:100%;height:0;border-radius:18px 18px 0 0;display:flex;flex-direction:column;align-items:center;padding-top:1.2vw;font-size:clamp(28px,4vw,64px);color:var(--on);animation:rise 1.3s cubic-bezier(.34,1.56,.64,1) forwards;overflow:hidden}
.bar span{font-size:clamp(30px,5vw,84px);font-weight:800;line-height:1}
.p1 .bar{--h:40vh;background:linear-gradient(var(--gold),#a67c14);animation-delay:3s}.p1 .who{animation-delay:4.2s}
.p2 .bar{--h:29vh;background:linear-gradient(#f1e7dc,#a89a8c);animation-delay:1.6s}.p2 .who{animation-delay:2.8s}
.p3 .bar{--h:21vh;background:linear-gradient(#d9a066,#8a5a2b);animation-delay:.3s}.p3 .who{animation-delay:1.5s}
@keyframes rise{to{height:var(--h)}}@keyframes pop{to{opacity:1;transform:none}}
.aw{display:flex;gap:1.5vw;flex-wrap:wrap;justify-content:center;margin-top:2vw;opacity:0;animation:pop .8s 5.2s forwards}
.aw div{background:var(--card2);border:1px solid var(--bd);border-radius:16px;padding:1vw 1.6vw;font-size:clamp(14px,1.8vw,28px)}.aw b{color:var(--gold)}
.cf{position:fixed;top:-6vh;width:.9vw;height:1.5vw;pointer-events:none;animation:fall linear both}
@keyframes fall{to{transform:translateY(112vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){.bar{animation:none;height:var(--h)}.who,.fh,.aw{animation:none;opacity:1;transform:none}.cf{display:none}.sc.pk{animation:none}}
.lb b,.ws,.bar span{font-family:var(--num);font-weight:700}.lb b{display:inline-block}
.scr .lb{border-radius:99px}.lb.lead{background:var(--coral);color:#1a0612}.lb.lead b,.lb.lead .tt{color:#1a0612}
b.bump{animation:bumpy .6s cubic-bezier(.34,1.56,.64,1)}@keyframes bumpy{40%{transform:scale(1.35)}}
.intro .grid{perspective:900px}.intro .sc{animation:tileIn .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--c)*.09s + var(--r)*.05s)}
@keyframes tileIn{from{opacity:0;transform:rotateX(-90deg) scale(.9)}to{opacity:1;transform:none}}
.who{background:rgba(42,13,28,.88);border:1px solid var(--bd);border-radius:24px;padding:1vw 1.6vw}
.crown{font-size:clamp(36px,5vw,84px);line-height:1;opacity:0;animation:crownIn .9s cubic-bezier(.34,1.56,.64,1) 4.6s forwards,bob 1.8s ease-in-out 5.6s infinite}
@keyframes crownIn{from{opacity:0;transform:translateY(-8vh) rotate(-25deg)}to{opacity:1;transform:none}}@keyframes bob{50%{transform:translateY(-.6vw) rotate(3deg)}}
.p1 .bar{animation:rise 1.3s cubic-bezier(.34,1.56,.64,1) 3s forwards,glowp 1.6s ease-in-out 4.5s infinite alternate}
@keyframes glowp{to{box-shadow:0 0 5vw 1vw rgba(255,200,61,.55)}}
.flash{position:fixed;inset:0;background:#fff4e0;pointer-events:none;animation:flash .7s 4.3s both}@keyframes flash{0%{opacity:0}12%{opacity:.55}100%{opacity:0}}
.cf{animation:fall linear both,sway 1.4s ease-in-out infinite alternate;border-radius:2px}.cf:nth-child(3n){border-radius:50%}@keyframes sway{to{translate:3vw 0}}
@media(prefers-reduced-motion:reduce){.crown{animation:none;opacity:1}.flash{display:none}.intro .sc,.p1 .bar{animation:none}.p1 .bar{height:var(--h)}}
.cat{font-size:clamp(80px,14vw,240px);line-height:1;text-align:center;animation:bob 1.8s ease-in-out infinite}
.rule{background:var(--card2);border:1px solid var(--bd);border-radius:16px;padding:10px 14px;margin:8px 0;font-weight:700}
</style></head><body><div id="app"><div id="msg" class="mut"></div>
<div id="join" class="card" hidden><div class="big">Ваш нік у грі</div><input id="nm" maxlength="20" placeholder="Наприклад, Оленка"><button id="jb">Увійти</button></div>
<div id="main"></div><div id="ed" hidden></div></div><audio id="au" preload="auto"></audio><script>
var P=location.pathname,SCR=P==='/screen',HOST=P==='/host',KEY=new URLSearchParams(location.search).get('key')||'';
var S=null,prev=null,snd=false,ac=null,lastN=-1,lastSrc='',armed=false,armedAll=false,kickArm=null,myPick=null,EDIT=false,draft=null,jsonOpen=false,finalDone=false,PS={},boardAnim=true;
var id=localStorage.getItem('pid');if(!id){id=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('pid',id)}
function $(i){return document.getElementById(i)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function post(p,o){return fetch(p,{method:'POST',body:JSON.stringify(o)})}
function act(a,o){return post('/api/host',Object.assign({key:KEY,a:a},o||{}))}
function tone(f,t,d,ty,v){var o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=ty||'sine';o.frequency.value=f;g.gain.setValueAtTime(v||.25,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start(n);o.stop(n+d)}
var FX={open:[[392,0,.15],[523,.12,.25]],go:[[880,0,.12],[880,.18,.12],[1175,.36,.3]],ding:[[1047,0,.6,'triangle']],win:[[523,0,.15],[659,.15,.15],[784,.3,.15],[1047,.45,.6]],bad:[[150,0,.6,'sawtooth',.2],[110,0,.6,'square',.1]],soft:[[440,0,.2],[330,.2,.3]],tick:[[660,0,.08]]};
FX.final=[[660,1.5,.3,'triangle'],[784,2.8,.3,'triangle'],[523,4.2,.18],[659,4.4,.18],[784,4.6,.18],[1047,4.8,1],[784,4.8,1]];for(var q=0;q<9;q++)FX.final.push([110,3.2+q*.1,.09,'triangle',.3]);
FX.x2=[[600,0,.1],[900,.1,.1],[1200,.2,.35,'square',.15]];
function fx(k){if(snd)(FX[k]||[]).forEach(function(a){tone(a[0],a[1],a[2],a[3],a[4])})}
function sound(p,c){if(!p)return;
  if(c.phase==='cat'&&p.phase!=='cat'){fx('go');return}
  if(c.phase==='final'&&p.phase!=='final'){fx('final');return}
  if(c.x2&&c.x2.armed&&!(p.x2&&p.x2.armed))fx('x2');
  if(c.phase==='read'&&p.phase!=='read')fx('open');else if(c.phase==='buzz'&&p.phase==='read')fx('go');
  else if(c.phase==='buzz'&&p.phase==='answer')fx('bad');else if(c.phase==='answer'&&p.phase!=='answer')fx('ding');
  else if(c.phase==='reveal'&&p.phase!=='reveal')fx((c.result||'')[0]==='✓'?'win':'soft');else if(c.phase==='board'&&p.phase!=='board')fx('tick')}
function guess(u){return/\.(mp3|wav|ogg|oga|m4a|aac|flac)(\?|#|$)/i.test(u)?'audio':'image'}
function audioSync(){var a=$('au'),c=S.cur,on=SCR&&c&&c.mt==='audio'&&c.m&&S.audio.on&&(S.phase==='read'||S.phase==='buzz');
  if(!on){if(!a.paused)a.pause();return}
  var go=function(){a.play().catch(function(){$('msg').textContent='Натисніть «Увімкнути звук», щоб грала музика'})};
  if(lastSrc!==c.m||lastN!==S.audio.n){lastSrc=c.m;lastN=S.audio.n;a.src=c.m;a.currentTime=0;go()}
  else if(a.paused&&!a.ended)go()}
function shrink(f){return new Promise(function(res){if(!/^image\/(jpeg|png|webp)$/.test(f.type))return res(f);
  var im=new Image(),u=URL.createObjectURL(f);
  im.onload=function(){var k=Math.min(1,1600/Math.max(im.width,im.height));if(k===1&&f.size<1500000){URL.revokeObjectURL(u);return res(f)}
    var c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
    c.toBlob(function(b){URL.revokeObjectURL(u);res(b?{blob:b,ext:'jpg'}:f)},'image/jpeg',.85)};
  im.onerror=function(){res(f)};im.src=u})}
function upload(f,i,j){var ext=(f.name.split('.').pop()||'').toLowerCase();$('msg').textContent='Завантаження… ('+Math.round(f.size/1024)+' КБ)';
  shrink(f).then(function(r){return fetch('/api/upload?key='+encodeURIComponent(KEY)+'&ext='+encodeURIComponent(r.ext||ext),{method:'POST',body:r.blob||r})})
  .then(function(r){if(!r.ok)throw 0;return r.json()})
  .then(function(d){var x=draft[i].q[j];x.m=d.url;x.mt=d.t;$('msg').textContent='';renderEd()})
  .catch(function(){$('msg').textContent='Не вдалося завантажити файл (формати: jpg, png, gif, webp, mp3, wav, ogg, m4a; до 10 МБ)'})}
function nrows(){var n=0;S.cols.forEach(function(c){n=Math.max(n,c.cells.length)});return n}
function board(click){var mark=(HOST||SCR)?S.proposal:myPick,mn=SCR?0:64,h='<div class="gw'+(SCR&&boardAnim?' intro':'')+'"><div class="grid" style="--n:'+S.cols.length+';grid-template-columns:repeat('+S.cols.length+',minmax('+mn+'px,1fr))">';
  S.cols.forEach(function(c){h+='<div class="h">'+esc(c.c)+'</div>'});
  for(var j=0;j<nrows();j++)S.cols.forEach(function(c,i){var x=c.cells[j];if(!x){h+='<div></div>';return}
    var k=i+'-'+j;
    h+=SCR?'<div class="sc'+(x.u?' u':'')+(k===mark?' pk':'')+'" style="--c:'+i+';--r:'+j+'">'+(x.u?'':x.v)+'</div>':'<button class="'+(k===mark?'ok':'')+'" data-a="pick" data-k="'+k+'"'+((x.u||!click)?' disabled':'')+'>'+(x.u?'·':(x.sp==='cat'?'🐱 ':x.sp==='risk'?'🎲 ':'')+x.v)+'</button>'});
  return h+'</div></div>'}
var TT=[['👑 Король вікторини','👑 Мозок вечора','👑 Свояк-імператор'],['🥈 Срібний язик','🥈 Віце-геній','🥈 Майже король'],['🥉 Бронзовий бусол','🥉 Третій теж диво','🥉 Дихає в потилицю']],LAST=['🐢 Ще все попереду','🐢 Розганяється','🐢 Береже сили на фінал'];
function ttl(i,n,name){var h=0;for(var k=0;k<name.length;k++)h+=name.charCodeAt(k);var a=i<3?TT[i]:(i===n-1&&n>=4?LAST:null);return a?a[h%a.length]:''}
function prTxt(){if(!S.proposal)return'';var pp=S.proposal.split('-'),cc=S.cols[+pp[0]];return cc&&cc.cells[+pp[1]]?cc.c+' '+cc.cells[+pp[1]].v:''}
function x2h(){var x=S.x2;if(!x)return'';if(x.used)return' · ⚡×2 використано';if(!x.h)return'';var p=S.players.filter(function(q){return q.id===x.h})[0];return' · ⚡×2 у: '+(p?esc(p.n):'?')+(x.armed?' (активовано!)':'')}
function renderFinal(){if(finalDone)return;finalDone=true;
  var r=S.players.slice().sort(function(a,b){return b.s-a.s}),o=[1,0,2],cl=['p2','p1','p3'],md=['🥈','🥇','🥉'],h='<div class="fh">🏆 Підсумки вечора</div><div class="pod">';
  o.forEach(function(k,x){var p=r[k];if(!p)return;h+='<div class="pl '+cl[x]+'"><div class="who'+'">'+(k===0?'<div class="crown">👑</div>':'')+'<div class="wn">'+esc(p.n)+'</div><div class="ws" data-v="'+p.s+'" data-d="'+[4300,2900,1600][k]+'">0</div><div class="wt">'+esc(ttl(k,r.length,p.n))+'</div></div><div class="bar">'+md[x]+'<span>'+(k+1)+'</span></div></div>'});
  h+='</div>';var aw=(S.fin&&S.fin.awards)||[];if(aw.length)h+='<div class="aw">'+aw.map(function(a){return'<div>'+esc(a.t)+': <b>'+esc(a.n)+'</b></div>'}).join('')+'</div>';
  var cs=['#f0bf45','#fffaf2','#ff6b7d','#d9a066'];for(var i=0;i<70;i++)h+='<i class="cf" style="left:'+(Math.random()*98)+'vw;background:'+cs[i%4]+';animation-duration:'+(3+Math.random()*3)+'s;animation-delay:'+(4.2+Math.random()*2.5)+'s"></i>';
  h+='<div class="flash"></div>';$('main').innerHTML=h;Array.prototype.forEach.call(document.querySelectorAll?document.querySelectorAll('.ws'):[],function(e){tween(e,0,+e.dataset.v,1200,+e.dataset.d)})}
function tween(e,from,to,ms,delay){setTimeout(function(){var t0=performance.now();(function f(t){var k=Math.min(1,(t-t0)/ms);e.textContent=Math.round(from+(to-from)*k);if(k<1)requestAnimationFrame(f)})(t0)},delay||0)}
function countUps(){var bs=document.querySelectorAll?document.querySelectorAll('b[data-id]'):[];Array.prototype.forEach.call(bs,function(b){var i=b.dataset.id,to=+b.dataset.v,from=PS[i];PS[i]=to;if(from===undefined||from===to)return;b.classList.add('bump');tween(b,from,to,600,0)})}
function table(n,host){var r=S.players.slice().sort(function(a,b){return b.s-a.s});if(n)r=r.slice(0,n);
  return r.map(function(p,i){return'<div class="lb'+(p.id===id?' me':'')+(i===0&&p.s>0?' lead':'')+'"><span class="rk" data-r="'+(i+1)+'">'+(i+1)+'</span><span class="nm">'+esc(p.n)+(ttl(i,S.players.length,p.n)?' <small class="tt">'+esc(ttl(i,S.players.length,p.n))+'</small>':'')+'</span><b class="'+(p.s<0?'neg':'')+'" data-id="'+esc(p.id)+'" data-v="'+p.s+'">'+p.s+'</b>'+
    (host?'<button class="x'+(kickArm===p.id?' arm':'')+'" data-a="kick" data-i="'+esc(p.id)+'" title="Видалити гравця">'+(kickArm===p.id?'Видалити?':'✕')+'</button>':'')+'</div>'}).join('')}
function render(){
  if(HOST&&EDIT)return;
  var m=$('main'),me=S.players.filter(function(p){return p.id===id})[0],h='';
  $('join').hidden=SCR||HOST||!!me;if(!SCR&&!HOST&&!me){m.innerHTML='';return}
  var cur=S.cur;
  if(SCR){document.body.classList.add('scr');
    if(S.phase==='final'){renderFinal();return}
    finalDone=false;
    if(!snd)h+='<button data-a="snd">🔊 Увімкнути звук</button>';
    h+='<div class="sg"><div>';
    if(S.phase==='board')h+='<div class="sbig">'+(S.chooserId?'Обирає: '+esc(S.chooserName)+(prTxt()?' → '+esc(prTxt()):''):'Починаємо!')+'</div>'+board(false),boardAnim=false;
    else if(S.phase==='cat'){boardAnim=true;h+='<div class="tag">'+esc(cur.c)+' <b>'+cur.v+'</b></div><div class="cat">🐱</div><div class="sq" style="text-align:center">Кіт у мішку!</div><div class="sbig" style="text-align:center">'+esc(S.chooserName||'Ведучий')+' віддає це питання іншому гравцеві…</div>'}
    else{boardAnim=true;h+='<div class="tag">'+esc(cur.c)+' <b>'+cur.v+'</b></div><div class="sq">'+esc(cur.q)+'</div>';
      if(S.only)h+='<div class="sbig" style="color:var(--gold)">'+(cur.sp==='risk'?'🎲 Ва-банк! Балів ×2 · відповідає ':'🐱 Питання для: ')+esc(S.onlyName)+'</div>';
      if(cur.m&&cur.mt==='image')h+='<img class="simg" src="'+esc(cur.m)+'" alt="" onerror="this.outerHTML=\'<div class=sbig>🖼 Фото не завантажено</div>\'">';
      if(cur.m&&cur.mt==='audio'&&(S.phase==='read'||S.phase==='buzz'))h+='<div class="sbig">🎵 '+(S.audio.on?'Грає музика':'Музика зупинена')+'</div>';
      if(S.phase==='buzz')h+='<div class="sbig" style="color:var(--gold)">Кнопка відкрита!</div>';
      if(S.phase==='answer')h+='<div class="sbig">Відповідає: '+esc(S.buzzer.name)+'</div>';
      if(S.phase==='reveal')h+='<div class="sbig" style="color:var(--gold)">'+esc(cur.a)+'</div>';
      if(S.x2&&S.x2.armed)h+='<div class="sbig" style="color:var(--bad)">⚡ ×2 у '+esc(S.x2.an)+'!</div>';
      if(S.result)h+='<div class="sbig">'+esc(S.result)+'</div>'}
    h+='</div><div class="card"><div class="sbig">Таблиця</div>'+table(12)+'<div class="mut" style="margin-top:1vw">Заходьте: '+esc(S.url)+'</div></div></div>';
  }else if(HOST){
    h+='<div class="card">';
    if(S.phase==='final')h+='<div class="big">🏁 Фінал! На екрані подіум</div><div class="mut">Натисніть «Нова гра», щоб зіграти ще раз.</div>';else if(S.phase==='board'){var pr='';if(S.proposal){var pp=S.proposal.split('-'),cc=S.cols[+pp[0]];pr=cc&&cc.cells[+pp[1]]?cc.c+' '+cc.cells[+pp[1]].v:''}
      h+='<div class="big">'+(S.chooserId?'Обирає: '+esc(S.chooserName)+(pr?' — пропонує: '+esc(pr)+'. Торкніться підсвіченої клітинки':' — ще думає'):'Перше питання обирає ведучий')+'</div>'+board(true);}
    else{h+='<div class="tag">'+esc(cur.c)+' <b>'+cur.v+'</b></div><div class="big">'+esc(cur.q)+'</div><div>Відповідь: <b>'+esc(cur.a)+'</b></div>';
      if(cur.sp==='cat')h+='<div class="rule">🐱 Кіт у мішку: гравець, який обирав, віддає питання комусь іншому. Відповідає лише він, а бали звичайні.</div>';
      if(cur.sp==='risk')h+='<div class="rule">🎲 Ва-банк: відповідає лише той, хто обрав клітинку. Бали ×2 і плюс, і мінус.</div>';
      if(S.phase==='cat')h+='<div class="big">Чекаємо, кому віддасть '+esc(S.chooserName||'гравець')+'. Або оберіть самі:</div><div class="chips">'+S.players.filter(function(p){return p.id!==S.chooserId}).map(function(p){return'<button class="gh" data-a="catto" data-i="'+esc(p.id)+'">'+esc(p.n)+'</button>'}).join('')+'</div>';
      if(cur.m&&cur.mt==='image')h+='<img class="pv" src="'+esc(cur.m)+'" alt="" onerror="this.outerHTML=\'<div class=mut>🖼 Фото не завантажено на сервер</div>\'">';
      if(cur.m&&cur.mt==='audio'&&(S.phase==='read'||S.phase==='buzz'))h+='<div class="row"><button data-a="aplay">▶ Грати з початку</button><button class="gh" data-a="astop">⏹ Стоп</button></div><div class="mut">Музика грає на великому екрані</div>';
      if(S.result)h+='<div class="mut">'+esc(S.result)+'</div>';
      if(S.phase==='buzz')h+='<div class="big">Чекаємо на кнопку…</div><div class="mut">Якщо в когось не спрацювало, оберіть вручну:</div><div class="chips">'+S.players.map(function(p){return'<button class="gh" data-a="who" data-i="'+esc(p.id)+'">'+esc(p.n)+'</button>'}).join('')+'</div>';
      if(S.phase==='answer')h+='<div class="big">Відповідає: '+esc(S.buzzer.name)+'</div>';
      h+='<div class="row">';if(S.phase==='read')h+='<button data-a="ob">Відкрити кнопку</button>';
      if(S.phase==='answer')h+='<button class="ok" data-a="ok">✓ Вірно</button><button class="bad" data-a="no">✗ Невірно</button>';
      h+=S.phase==='reveal'?'<button data-a="next">Далі</button>':'<button class="gh" data-a="skip">Показати відповідь</button>';h+='</div>'}
    h+='</div><div class="row" style="justify-content:space-between;align-items:center"><div class="mut">Гравців: '+S.players.length+x2h()+'</div>'+(S.players.length?'<button class="gh" data-a="kickall">'+(armedAll?'Точно? Видалити всіх':'Видалити всіх')+'</button>':'')+'</div>'+
      '<div class="card" style="padding:4px">'+table(0,true)+'</div><div class="row">'+(S.phase==='board'?'<button class="gh" data-a="finish">🏁 Завершити гру</button>':'')+'<button class="gh" data-a="edit">✎ Редактор питань'+(draft?' (чернетка)':'')+'</button><button class="gh" data-a="reset">'+(armed?'Точно? Бали обнуляться':'Нова гра (гравці залишаться)')+'</button></div>';
  }else{
    var open=S.phase==='buzz'&&S.locked.indexOf(id)<0&&(!S.only||S.only===id),lab=S.phase==='final'?'🏁 Гра завершена':S.phase==='cat'?'🐱 Кіт у мішку…':(S.only&&S.only!==id&&S.phase!=='reveal'&&S.phase!=='board')?'Питання для: '+esc(S.onlyName):open?'ВІДПОВІСТИ!':S.phase==='answer'?'Відповідає: '+esc(S.buzzer.name):(S.phase==='buzz'?'Ви вже відповідали':'Чекайте…');
    h+='<div class="mut">'+esc(me.n)+' · '+me.s+'</div><button id="buzz" data-a="buzz"'+(open?'':' disabled')+'>'+lab+'</button>';
    if(S.phase==='final'){var rs=S.players.slice().sort(function(a,b){return b.s-a.s}),ri=rs.map(function(p){return p.id}).indexOf(id);h+='<div class="big">Ваше місце: '+(ri+1)+' · '+esc(ttl(ri,rs.length,me.n)||'🎖 Почесний учасник')+'</div>'}
    if(S.x2&&S.x2.h===id&&!S.x2.used&&S.phase!=='final'){var can=!S.x2.armed&&(S.phase==='read'||S.phase==='buzz')&&S.locked.indexOf(id)<0;h+='<button class="x2b" data-a="x2"'+(can?'':' disabled')+'>'+(S.x2.armed?'⚡ ×2 активовано!':'⚡ ×2: подвоїти бали')+'</button><div class="mut">Ваш шанс наздогнати: працює один раз, якщо ви відповісте вірно</div>'}
    if(S.phase==='board'&&S.chooserId===id)h+='<div class="big">Оберіть категорію</div><div class="mut">Ведучий підтвердить ваш вибір</div>'+board(true);
    if(S.phase==='cat'&&S.chooserId===id)h+='<div class="big">🐱 Кому віддати питання?</div><div class="chips">'+S.players.filter(function(p){return p.id!==id}).map(function(p){return'<button class="gh" data-a="cat" data-i="'+esc(p.id)+'">'+esc(p.n)+'</button>'}).join('')+'</div>';
    if(S.only===id&&S.cur&&S.cur.sp==='risk'&&S.phase!=='reveal')h+='<div class="big">🎲 Ва-банк! Балів ×2: відповідаєте лише ви</div>';
  }
  m.innerHTML=h;if(SCR)countUps()}

/* ---------- Редактор питань (лише ведучий) ---------- */
function exportJSON(){return JSON.stringify(draft.map(function(c){return{c:c.c,q:c.q.map(function(x){return{q:x.q,a:x.a,v:x.v,m:x.m||'',mt:x.mt||'',sp:x.sp||''}})}}),null,1)}
function qrow(x,i,j){var d=' data-i="'+i+'" data-j="'+j+'"',mt=x.mt||'';
  return'<div class="qb"><div class="qr"><input type="number" min="1"'+d+' data-f="v" value="'+esc(x.v)+'" title="Ціна"><input'+d+' data-f="q" value="'+esc(x.q)+'" placeholder="Питання"><button class="x" data-e="delq"'+d+' title="Видалити питання">✕</button><input'+d+' data-f="a" value="'+esc(x.a)+'" placeholder="Відповідь"></div>'+
    '<div class="mr"><select'+d+' data-f="sp" title="Особливе правило"><option value=""'+(x.sp?'':' selected')+'>Звичайне</option><option value="cat"'+(x.sp==='cat'?' selected':'')+'>🐱 Кіт у мішку</option><option value="risk"'+(x.sp==='risk'?' selected':'')+'>🎲 Ва-банк ×2</option></select><select'+d+' data-f="mt" title="Тип медіа"><option value=""'+(mt?'':' selected')+'>Без медіа</option><option value="image"'+(mt==='image'?' selected':'')+'>Картинка</option><option value="audio"'+(mt==='audio'?' selected':'')+'>Музика</option></select>'+
    '<input'+d+' data-f="m" value="'+esc(x.m||'')+'" placeholder="Посилання (https://…) або завантажте файл →"><label class="fb">⬆ Файл<input type="file" accept="image/*,audio/*" data-e="file"'+d+' hidden></label></div>'+
    (x.m&&mt==='image'?'<img class="pv" src="'+esc(x.m)+'" alt="">':'')+(x.m&&mt==='audio'?'<audio class="pv" controls preload="none" src="'+esc(x.m)+'"></audio>':'')+'</div>'}
function renderEd(){var nq=0;draft.forEach(function(c){nq+=c.q.length});
  var h='<div class="card"><div class="big">Редактор питань</div><div class="mut">Категорій: '+draft.length+', питань: '+nq+'. Зберегти можна лише тоді, коли на екрані таблиця питань (не під час питання). Вже зіграні клітинки лишаються зіграними.</div>'+
    '<div id="sn" class="big" style="color:var(--gold);font-size:16px"'+(S.phase==='board'?' hidden':'')+'>⚠ Зараз на екрані питання, тому «Зберегти» вимкнено. Натисніть «← До гри», завершіть питання кнопкою «Далі» і поверніться в редактор: ваші зміни не втратяться.</div>'+
    '<div class="row"><button data-e="save"'+(S.phase==='board'?'':' disabled')+'>💾 Зберегти</button><button class="gh" data-e="back">← До гри</button><button class="gh" data-e="cancel">Скасувати</button><button class="gh" data-e="json">'+(jsonOpen?'Сховати JSON':'JSON: копіювати / вставити')+'</button></div></div>';
  if(jsonOpen)h+='<div class="card"><div class="mut">Скопіюйте цей текст, щоб зберегти питання собі. Щоб завантажити свої — вставте текст і натисніть «Застосувати», потім «Зберегти».</div><textarea id="js" rows="8"></textarea><div class="row"><button data-e="jsset">Застосувати</button></div></div>';
  draft.forEach(function(c,i){
    h+='<div class="card"><div class="row" style="margin:0 0 8px;flex-wrap:nowrap"><input class="cn" data-i="'+i+'" data-f="c" maxlength="40" value="'+esc(c.c)+'" placeholder="Назва категорії" style="margin:0"><button class="bad" data-e="delc" data-i="'+i+'">Видалити</button></div>';
    c.q.forEach(function(x,j){h+=qrow(x,i,j)});
    h+='<button class="gh" data-e="addq" data-i="'+i+'"'+(c.q.length>=20?' disabled':'')+'>+ Питання</button></div>'});
  h+='<button class="gh" data-e="addc"'+(draft.length>=12?' disabled':'')+'>+ Категорія</button>';
  $('ed').innerHTML=h;if(jsonOpen)$('js').value=exportJSON()}
function openEd(){if(!draft)draft=JSON.parse(JSON.stringify(S.qs));EDIT=true;jsonOpen=false;$('main').hidden=true;$('ed').hidden=false;renderEd();window.scrollTo(0,0)}
function closeEd(){EDIT=false;$('ed').hidden=true;$('main').hidden=false;render()}
$('ed').addEventListener('input',function(e){var t=e.target,f=t.dataset.f;if(!f)return;var i=+t.dataset.i,c=draft[i];
  if(f==='c'){c.c=t.value;return}
  var j=+t.dataset.j,x=c.q[j],q='[data-i="'+i+'"][data-j="'+j+'"]';
  x[f]=f==='v'?(+t.value||0):t.value;
  if(f==='m'&&t.value&&!x.mt){x.mt=guess(t.value);$('ed').querySelector('select[data-f="mt"]'+q).value=x.mt}
  if(f==='mt'&&!t.value){x.m='';$('ed').querySelector('input[data-f="m"]'+q).value=''}});
$('ed').addEventListener('change',function(e){var t=e.target;if(t.dataset.e==='file'&&t.files&&t.files[0]){upload(t.files[0],+t.dataset.i,+t.dataset.j);t.value=''}});
$('ed').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;var k=b.dataset.e,i=+b.dataset.i,j=+b.dataset.j;
  if(k==='save'){if(!draft.some(function(c){return c.q.some(function(x){return x.q.trim()||x.a.trim()||x.m})})){$('msg').textContent='Додайте хоча б одне питання';return}
    act('setq',{qs:draft}).then(function(r){return r.text()}).then(function(t){var d;try{d=JSON.parse(t)}catch(e){d={}}
      if(d.ok){draft=null;$('msg').textContent='';closeEd()}else $('msg').textContent='Не збережено: '+(d.err||'сервер не відповів як треба')})
      .catch(function(){$('msg').textContent='Немає зв’язку з сервером, зміни НЕ збережено. Редактор не закривайте: зачекайте хвилину (сервер міг спати) і натисніть «Зберегти» ще раз.'})}
  else if(k==='back')closeEd();
  else if(k==='cancel'){draft=null;closeEd()}
  else if(k==='json'){jsonOpen=!jsonOpen;renderEd()}
  else if(k==='jsset'){try{var d=JSON.parse($('js').value);if(!Array.isArray(d))throw 0;
    draft=d.map(function(c){return{c:String(c.c||''),q:(c.q||[]).map(function(x){x=Array.isArray(x)?{q:x[0],a:x[1],v:x[2]}:x;return{q:String(x.q||''),a:String(x.a||''),v:+x.v||0,m:String(x.m||''),mt:String(x.mt||''),sp:String(x.sp||'')}})}});
    jsonOpen=false;renderEd()}catch(err){$('msg').textContent='Не вдалося прочитати JSON'}}
  else if(k==='delc'){draft.splice(i,1);renderEd()}
  else if(k==='delq'){draft[i].q.splice(j,1);renderEd()}
  else if(k==='addq'){draft[i].q.push({q:'',a:'',v:100*(draft[i].q.length+1)});renderEd()}
  else if(k==='addc'){draft.push({c:'Нова категорія',q:[{q:'',a:'',v:100}]});renderEd()}});

$('main').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;var a=b.dataset.a;
  if(a!=='kick')kickArm=null;if(a!=='kickall')armedAll=false;
  if(a==='snd'){ac=new(window.AudioContext||window.webkitAudioContext)();ac.resume();snd=true;fx('win');render();audioSync()}
  else if(a==='buzz'){if(navigator.vibrate)navigator.vibrate(60);post('/api/buzz',{id:id})}
  else if(a==='pick'){if(HOST)act('open',{cell:b.dataset.k});else{myPick=b.dataset.k;post('/api/pick',{id:id,cell:myPick});render()}}
  else if(a==='catto')act('catto',{to:b.dataset.i});
  else if(a==='cat')post('/api/cat',{id:id,to:b.dataset.i});
  else if(a==='x2')post('/api/x2',{id:id});
  else if(a==='who')act('who',{id:b.dataset.i});
  else if(a==='kick'){if(kickArm===b.dataset.i){kickArm=null;act('kick',{id:b.dataset.i})}else{kickArm=b.dataset.i;render()}}
  else if(a==='kickall'){if(armedAll){armedAll=false;act('kickall')}else{armedAll=true;render()}}
  else if(a==='edit')openEd();
  else if(a==='reset'){if(armed){armed=false;act('reset')}else{armed=true;render()}}
  else act(a)});
$('jb').onclick=function(){var n=$('nm').value.trim();if(n)post('/api/join',{id:id,name:n})};
var es=new EventSource('/api/events?key='+encodeURIComponent(KEY)+(SCR?'&role=screen':''));
es.onmessage=function(e){if(!(HOST&&EDIT))$('msg').textContent='';prev=S;S=JSON.parse(e.data);if(S.phase!=='board')myPick=null;if(SCR)sound(prev,S);
  if(HOST&&EDIT){var sv=document.querySelector('#ed [data-e=save]');if(sv)sv.disabled=S.phase!=='board';var sn=$('sn');if(sn)sn.hidden=S.phase==='board';return}
  render();if(SCR)audioSync()};
es.onerror=function(){$('msg').textContent='Зв’язок втрачено, перепідключаємось…'};
</script></body></html>`;
