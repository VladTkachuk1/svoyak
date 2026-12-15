// Своя гра: запуск `node server.js` (потрібен лише Node.js 16+, без встановлення пакетів)
const http=require('http'),os=require('os');
const PORT=+process.env.PORT||3000,KEY=process.env.HOST_KEY||String(1000+Math.floor(Math.random()*9000));
const VALS=[100,200,300,400];
const Q=[
{c:"Україна",q:[["Яке місто є столицею України?","Київ"],["Яка річка протікає через Київ?","Дніпро"],["Хто автор «Кобзаря»?","Тарас Шевченко"],["Яка гора найвища в Україні?","Говерла"]]},
{c:"Наука",q:[["Яка планета найближча до Сонця?","Меркурій"],["Скільки кісток у дорослої людини?","206"],["Який хімічний символ золота?","Au"],["Хто відкрив пеніцилін?","Александр Флемінг"]]},
{c:"Їжа",q:[["Який овоч дає борщу червоний колір?","Буряк"],["Яка країна батьківщина піци?","Італія"],["Який сир кладуть у грецький салат?","Фета"],["З чого роблять шоколад?","З какао-бобів"]]},
{c:"Кіно й музика",q:[["Скільки струн у класичної гітари?","6"],["Як звати чарівника зі шрамом-блискавкою?","Гаррі Поттер"],["Яка група виконує «Bohemian Rhapsody»?","Queen"],["Хто зняв «Титанік»?","Джеймс Кемерон"]]},
{c:"Різне",q:[["Скільки днів у високосному році?","366"],["Який колір вийде з синього та жовтого?","Зелений"],["Скільки хвилин у добі?","1440"],["Найбільша тварина на Землі?","Синій кит"]]}];
const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal);
const URL_=process.env.PUBLIC_URL||('http://'+(ip?ip.address:'localhost')+':'+PORT);
let S,clients=new Set();
setInterval(()=>clients.forEach(c=>c.res.write(': ping\n\n')),25000);
function fresh(keep){const p={};if(keep)for(const[i,v]of Object.entries(S.players))p[i]={n:v.n,s:0};
  S={turn:1,phase:'board',used:{},players:p,chooserId:null,chooserName:'',cell:null,seq:0,round:0,locked:[],buzzer:null,result:'',proposal:null}}
fresh();
const cd=k=>{const[i,j]=k.split('-').map(Number);return{c:Q[i].c,v:VALS[j],q:Q[i].q[j][0],a:Q[i].q[j][1]}};
function view(role,url){const c=S.cell?cd(S.cell):null;
  return{phase:S.phase,turn:S.turn,used:S.used,chooserId:S.chooserId,chooserName:S.chooserName,buzzer:S.buzzer,locked:S.locked,result:S.result,proposal:role==='host'?S.proposal:null,url:url||URL_,cats:Q.map(x=>x.c),vals:VALS,
    players:Object.entries(S.players).map(([id,v])=>({id,n:v.n,s:v.s})),
    cur:c&&{c:c.c,v:c.v,q:role==='player'?null:c.q,a:(role==='host'||(role==='screen'&&S.phase==='reveal'))?c.a:null}}}
const send=c=>c.res.write('data: '+JSON.stringify(view(c.role,c.url))+'\n\n');
const push=()=>clients.forEach(send);
function host(j){
  if(j.key!==KEY)return;const b=S.buzzer,v=S.cell?cd(S.cell).v:0;
  switch(j.a){
    case'open':if(S.phase==='board'&&!S.used[j.cell]&&/^[0-4]-[0-3]$/.test(j.cell)){S.used[j.cell]=1;Object.assign(S,{phase:'read',cell:j.cell,seq:Date.now(),round:0,locked:[],buzzer:null,result:'',proposal:null})}break;
    case'ob':if(S.phase==='read')S.phase='buzz';break;
    case'who':if(S.phase==='buzz'&&S.players[j.id]){S.buzzer={id:j.id,name:S.players[j.id].n};S.phase='answer'}break;
    case'ok':if(S.phase==='answer'&&S.players[b.id]){S.players[b.id].s+=v;Object.assign(S,{phase:'reveal',chooserId:b.id,chooserName:b.name,result:'✓ '+b.name+' +'+v})}break;
    case'no':if(S.phase==='answer'&&S.players[b.id]){S.players[b.id].s-=v;S.locked.push(b.id);Object.assign(S,{phase:'buzz',round:S.round+1,buzzer:null,result:'✗ '+b.name+' −'+v})}break;
    case'skip':if(['read','buzz','answer'].includes(S.phase))Object.assign(S,{phase:'reveal',result:'Показуємо відповідь'});break;
    case'next':if(S.phase==='reveal')Object.assign(S,{phase:'board',turn:S.turn+1,cell:null,buzzer:null,result:'',proposal:null});break;
    case'reset':fresh(true);break;
    case'kick':delete S.players[j.id];break;
  }}
function handle(p,j){
  if(p==='/api/host')host(j);
  else if(p==='/api/join'){const n=String(j.name||'').trim().slice(0,20);if(n&&j.id&&(S.players[j.id]||Object.keys(S.players).length<200)){S.players[j.id]=S.players[j.id]||{s:0};S.players[j.id].n=n}}
  else if(p==='/api/buzz'){if(S.phase==='buzz'&&S.players[j.id]&&!S.locked.includes(j.id)){S.buzzer={id:j.id,name:S.players[j.id].n};S.phase='answer'}}
  else if(p==='/api/pick'){if(S.phase==='board'&&j.id===S.chooserId&&!S.used[j.cell]&&/^[0-4]-[0-3]$/.test(j.cell))S.proposal=j.cell;else return}
  else return;
  push();}
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(req.method==='GET'&&u.pathname==='/api/events'){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});
    const h=req.headers.host||'',c={res,url:/^(localhost|127\.)/.test(h)?URL_:(req.headers['x-forwarded-proto']||'http').split(',')[0]+'://'+h,role:u.searchParams.get('key')===KEY?'host':u.searchParams.get('role')==='screen'?'screen':'player'};clients.add(c);send(c);req.on('close',()=>clients.delete(c));return}
  if(req.method==='POST'){let b='';req.on('data',d=>{b+=d;if(b.length>5000)req.destroy()});req.on('end',()=>{let j={};try{j=JSON.parse(b)}catch(e){}handle(u.pathname,j);res.end('ok')});return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(PAGE);
}).listen(PORT,()=>{console.log('\nГравці:          '+URL_+'\nВеликий екран:   '+URL_+'/screen\nВедучий (пароль '+KEY+'):  '+URL_+'/host?key='+KEY+'\n')});

const PAGE=String.raw`<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Своя гра</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b1030"><style>
:root{--bg:#0b1030;--card:#161d52;--card2:#1f2a6e;--ink:#f3f5ff;--mut:#9aa5dc;--gold:#ffc83d;--blue:#3a56ff;--ok:#27c485;--bad:#ff4d5e;--bd:rgba(255,255,255,.1)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;color:var(--ink);background:radial-gradient(1100px 560px at 15% -10%,#2a3590 0,transparent 62%),var(--bg);font:16px/1.4 ui-rounded,"SF Pro Rounded",Nunito,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#app{max-width:900px;margin:0 auto;padding:16px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:20px;padding:16px;margin:12px 0}
button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 18px;background:var(--blue);color:#fff;cursor:pointer;transition:transform .12s,filter .12s}
button:hover{filter:brightness(1.12)}button:active{transform:scale(.97)}button:disabled{opacity:.35;filter:none;cursor:default}
button.ok{background:var(--ok);color:#06241a}button.bad{background:var(--bad)}button.gh{background:transparent;color:var(--mut);border:1px solid var(--bd)}
input{font:inherit;padding:14px;border-radius:14px;border:1px solid var(--bd);background:#0e1440;color:var(--ink);width:100%;margin-bottom:10px;outline:0}input:focus{border-color:var(--gold)}
.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.grid .h{font-size:12px;font-weight:700;text-align:center;color:var(--mut);padding:4px 0}
.grid button{padding:16px 0;font-size:20px;color:var(--gold);background:var(--card2);box-shadow:inset 0 0 0 1px var(--bd);font-variant-numeric:tabular-nums}
.grid button.ok{background:var(--gold);color:#2a1d00;box-shadow:0 0 0 4px rgba(255,200,61,.3)}
.big{font-size:22px;font-weight:800;margin:8px 0}.mut{color:var(--mut);font-size:14px}.row,.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.tag{display:inline-block;background:var(--card2);border-radius:99px;padding:6px 14px;color:var(--mut);font-weight:700}.tag b{color:var(--gold);margin-left:6px}
.lb{display:flex;align-items:center;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.04);margin-top:5px}.lb .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb b{color:var(--gold);font-variant-numeric:tabular-nums}.lb b.neg{color:var(--bad)}.me{box-shadow:inset 0 0 0 2px var(--blue)}
.rk{display:inline-grid;place-items:center;width:1.7em;height:1.7em;border-radius:50%;background:rgba(255,255,255,.1);font-size:.85em;font-weight:800;margin-right:12px;flex:none}
.rk[data-r="1"]{background:var(--gold);color:#2a1d00}.rk[data-r="2"]{background:#c9d1f2;color:#1a2050}.rk[data-r="3"]{background:#e0985a;color:#2e1604}
#buzz{width:100%;padding:60px 0;font-size:32px;border-radius:30px;background:var(--bad);color:#fff;margin-top:14px;box-shadow:0 10px 0 #a82d3b}
#buzz:not(:disabled){animation:pulse 1.4s ease-in-out infinite}#buzz:disabled{opacity:1;background:var(--card2);color:var(--mut);box-shadow:0 10px 0 #0e1440}
@keyframes pulse{50%{box-shadow:0 10px 0 #a82d3b,0 0 0 16px rgba(255,77,94,.2)}}@media(prefers-reduced-motion:reduce){#buzz{animation:none!important}}
.scr #app{max-width:none;padding:2.2vw}.sg{display:grid;grid-template-columns:2.2fr 1fr;gap:2.4vw;align-items:start}
.sbig{font-size:clamp(22px,3vw,48px);font-weight:800;margin:1vw 0}.sq{font-size:clamp(30px,4.8vw,80px);font-weight:800;line-height:1.15;margin:2vw 0}
.scr .tag{font-size:clamp(14px,1.8vw,28px)}.scr .grid{gap:.8vw}.scr .grid .h{font-size:clamp(12px,1.6vw,26px);color:#c9d1f2}
.sc{background:var(--card2);color:var(--gold);text-align:center;border-radius:16px;padding:2.4vw 0;font-size:clamp(22px,3.6vw,60px);font-weight:800;box-shadow:inset 0 0 0 1px var(--bd)}.sc.u{opacity:.1}
.scr .lb{font-size:clamp(15px,1.9vw,30px);padding:.7vw 1vw}.scr .mut{font-size:clamp(14px,1.7vw,28px)}
</style></head><body><div id="app"><div id="msg" class="mut"></div>
<div id="join" class="card" hidden><div class="big">Ваш нік у грі</div><input id="nm" maxlength="20" placeholder="Наприклад, Оленка"><button id="jb">Увійти</button></div>
<div id="main"></div></div><script>
var P=location.pathname,SCR=P==='/screen',HOST=P==='/host',KEY=new URLSearchParams(location.search).get('key')||'';
var S=null,prev=null,snd=false,ac=null,armed=false,myPick=null;
var id=localStorage.getItem('pid');if(!id){id=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('pid',id)}
function $(i){return document.getElementById(i)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function post(p,o){return fetch(p,{method:'POST',body:JSON.stringify(o)})}
function act(a,o){post('/api/host',Object.assign({key:KEY,a:a},o||{}))}
function tone(f,t,d,ty,v){var o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=ty||'sine';o.frequency.value=f;g.gain.setValueAtTime(v||.25,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start(n);o.stop(n+d)}
var FX={open:[[392,0,.15],[523,.12,.25]],go:[[880,0,.12],[880,.18,.12],[1175,.36,.3]],ding:[[1047,0,.6,'triangle']],win:[[523,0,.15],[659,.15,.15],[784,.3,.15],[1047,.45,.6]],bad:[[150,0,.6,'sawtooth',.2],[110,0,.6,'square',.1]],soft:[[440,0,.2],[330,.2,.3]],tick:[[660,0,.08]]};
function fx(k){if(snd)(FX[k]||[]).forEach(function(a){tone(a[0],a[1],a[2],a[3],a[4])})}
function sound(p,c){if(!p)return;
  if(c.phase==='read'&&p.phase!=='read')fx('open');else if(c.phase==='buzz'&&p.phase==='read')fx('go');
  else if(c.phase==='buzz'&&p.phase==='answer')fx('bad');else if(c.phase==='answer'&&p.phase!=='answer')fx('ding');
  else if(c.phase==='reveal'&&p.phase!=='reveal')fx((c.result||'')[0]==='✓'?'win':'soft');else if(c.phase==='board'&&p.phase!=='board')fx('tick')}
function board(click){var mark=HOST?S.proposal:myPick,h='<div class="grid">';S.cats.forEach(function(c){h+='<div class="h">'+esc(c)+'</div>'});
  S.vals.forEach(function(v,j){S.cats.forEach(function(c,i){var k=i+'-'+j,u=S.used[k];
    h+=SCR?'<div class="sc'+(u?' u':'')+'">'+(u?'':v)+'</div>':'<button class="'+(k===mark?'ok':'')+'" data-a="pick" data-k="'+k+'"'+((u||!click)?' disabled':'')+'>'+(u?'·':v)+'</button>'})});return h+'</div>'}
function table(n){var r=S.players.slice().sort(function(a,b){return b.s-a.s});if(n)r=r.slice(0,n);
  return r.map(function(p,i){return'<div class="lb'+(p.id===id?' me':'')+'"><span class="rk" data-r="'+(i+1)+'">'+(i+1)+'</span><span class="nm">'+esc(p.n)+'</span><b class="'+(p.s<0?'neg':'')+'">'+p.s+'</b></div>'}).join('')}
function render(){var m=$('main'),me=S.players.filter(function(p){return p.id===id})[0],h='';
  $('join').hidden=SCR||HOST||!!me;if(!SCR&&!HOST&&!me){m.innerHTML='';return}
  var cur=S.cur;
  if(SCR){document.body.classList.add('scr');
    if(!snd)h+='<button data-a="snd">🔊 Увімкнути звук</button>';
    h+='<div class="sg"><div>';
    if(S.phase==='board')h+='<div class="sbig">'+(S.chooserId?'Обирає: '+esc(S.chooserName):'Починаємо!')+'</div>'+board(false);
    else{h+='<div class="tag">'+esc(cur.c)+' <b>'+cur.v+'</b></div><div class="sq">'+esc(cur.q)+'</div>';
      if(S.phase==='buzz')h+='<div class="sbig" style="color:var(--bad)">Кнопка відкрита!</div>';
      if(S.phase==='answer')h+='<div class="sbig">Відповідає: '+esc(S.buzzer.name)+'</div>';
      if(S.phase==='reveal')h+='<div class="sbig" style="color:var(--ok)">'+esc(cur.a)+'</div>';
      if(S.result)h+='<div class="sbig">'+esc(S.result)+'</div>'}
    h+='</div><div class="card"><div class="sbig">Таблиця</div>'+table(12)+'<div class="mut" style="margin-top:1vw">Заходьте: '+esc(S.url)+'</div></div></div>';
  }else if(HOST){
    h+='<div class="card">';
    if(S.phase==='board'){var pr=S.proposal?S.cats[+S.proposal[0]]+' '+S.vals[+S.proposal[2]]:'';h+='<div class="big">'+(S.chooserId?'Обирає: '+esc(S.chooserName)+(pr?' — пропонує: '+esc(pr)+'. Торкніться підсвіченої клітинки':' — ще думає'):'Перше питання обирає ведучий')+'</div>'+board(true);}
    else{h+='<div class="tag">'+esc(cur.c)+' <b>'+cur.v+'</b></div><div class="big">'+esc(cur.q)+'</div><div>Відповідь: <b>'+esc(cur.a)+'</b></div>';
      if(S.result)h+='<div class="mut">'+esc(S.result)+'</div>';
      if(S.phase==='buzz')h+='<div class="big">Чекаємо на кнопку…</div><div class="mut">Якщо в когось не спрацювало, оберіть вручну:</div><div class="chips">'+S.players.map(function(p){return'<button class="gh" data-a="who" data-i="'+esc(p.id)+'">'+esc(p.n)+'</button>'}).join('')+'</div>';
      if(S.phase==='answer')h+='<div class="big">Відповідає: '+esc(S.buzzer.name)+'</div>';
      h+='<div class="row">';if(S.phase==='read')h+='<button data-a="ob">Відкрити кнопку</button>';
      if(S.phase==='answer')h+='<button class="ok" data-a="ok">✓ Вірно</button><button class="bad" data-a="no">✗ Невірно</button>';
      h+=S.phase==='reveal'?'<button data-a="next">Далі</button>':'<button class="gh" data-a="skip">Показати відповідь</button>';h+='</div>'}
    h+='</div><div class="mut">Гравців: '+S.players.length+'</div><div class="card" style="padding:4px">'+table()+'</div><button class="gh" data-a="reset">'+(armed?'Точно? Бали обнуляться':'Нова гра (гравці залишаться)')+'</button>';
  }else{
    var open=S.phase==='buzz'&&S.locked.indexOf(id)<0,lab=open?'ВІДПОВІСТИ!':S.phase==='answer'?'Відповідає: '+esc(S.buzzer.name):(S.phase==='buzz'?'Ви вже відповідали':'Чекайте…');
    h+='<div class="mut">'+esc(me.n)+' · '+me.s+'</div><button id="buzz" data-a="buzz"'+(open?'':' disabled')+'>'+lab+'</button>';
    if(S.phase==='board'&&S.chooserId===id)h+='<div class="big">Оберіть категорію</div><div class="mut">Ведучий підтвердить ваш вибір</div>'+board(true);
  }
  m.innerHTML=h}
$('main').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;var a=b.dataset.a;
  if(a==='snd'){ac=new(window.AudioContext||window.webkitAudioContext)();ac.resume();snd=true;fx('win');render()}
  else if(a==='buzz'){if(navigator.vibrate)navigator.vibrate(60);post('/api/buzz',{id:id})}
  else if(a==='pick'){if(HOST)act('open',{cell:b.dataset.k});else{myPick=b.dataset.k;post('/api/pick',{id:id,cell:myPick});render()}}
  else if(a==='who')act('who',{id:b.dataset.i});
  else if(a==='reset'){if(armed){armed=false;act('reset')}else{armed=true;render()}}
  else act(a)});
$('jb').onclick=function(){var n=$('nm').value.trim();if(n)post('/api/join',{id:id,name:n})};
var es=new EventSource('/api/events?key='+encodeURIComponent(KEY)+(SCR?'&role=screen':''));
es.onmessage=function(e){$('msg').textContent='';prev=S;S=JSON.parse(e.data);if(S.phase!=='board')myPick=null;if(SCR)sound(prev,S);render()};
es.onerror=function(){$('msg').textContent='Зв’язок втрачено, перепідключаємось…'};
</script></body></html>`;
