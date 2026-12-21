{
const $=(s,r=document)=>r.querySelector(s),main=$('#content'),tip=$('#tip');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ST={production:'Production now',experiment:'Experiment now',watch:'Watch closely'};
const SEC={'engineering-flow':'Engineering flow',governance:'Governance','qa-testing':'QA and testing',tooling:'Tooling'};
const MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),MONTH='January February March April May June July August September October November December'.split(' ');
const T=d=>Date.parse(d+'T00:00Z'),fd=d=>MON[+d.slice(5,7)-1]+' '+ +d.slice(8),wd=d=>'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[new Date(T(d)).getUTCDay()];
const ARW='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M9 3l5 5-5 5"/></svg>';
const quote=(q,src)=>`<blockquote class="quote">${esc(q)}<cite>${esc(src||'')}</cite></blockquote>`;
const RK={watch:0,experiment:1,production:2};
const pill=s=>`<span class="pill ${s}">${ST[s]}</span>`;
let R,B,by={},daily,L10,P10,t0,t1,timer;
const stageAt=(id,i)=>R.snaps[i].st[id];
const now=id=>R.snaps.at(-1).st[id];
const X=d=>(T(d)-t0)/(t1-t0)*100;

function prep(){
  R.items.forEach(i=>by[i.id]=i);
  daily=R.eds.filter(e=>!e.w);
  L10=new Set(daily.slice(0,10).map(e=>e.d));P10=new Set(daily.slice(10,20).map(e=>e.d));
  t0=T(R.snaps[0].d);t1=T(R.latest)+2*864e5;
  const nl=R.ev.filter(e=>L10.has(e.d)).length,np=R.ev.filter(e=>P10.has(e.d)).length;
  R.items.forEach(it=>{
    it.ev=R.ev.filter(e=>e.id===it.id).sort((a,b)=>b.d<a.d?-1:1);
    it.l=it.ev.filter(e=>L10.has(e.d)).length;it.p=it.ev.filter(e=>P10.has(e.d)).length;
    const ch=it.l/nl-it.p/np;
    it.drop=now(it.id)?null:R.log.filter(l=>l.id===it.id&&l.t==='dropped').at(-1);
    it.tr=!it.l?'Quiet':ch>=.05?'Rising':ch<=-.05?'Cooling':'Steady';
    it.runs=[];if(it.drop)it.tr='Dropped';R.snaps.forEach((s,k)=>{const m=s.st[it.id],q=it.runs.at(-1);if(!m){if(q&&!q.b)q.b=q.end=s.d;return}if(!q||q.s!==m||q.b){if(q&&!q.b)q.b=s.d;it.runs.push({s:m,a:s.d,b:null})}});
  });
  $('#fresh').textContent=`Board last reviewed ${fd(R.board)}, ${R.board.slice(0,4)}. Latest edition ${fd(R.latest)}, ${R.latest.slice(0,4)}.`;
}
const track=it=>`<div class="trk">${it.runs.map((r,k)=>{const a=X(r.a),b=r.b?X(r.b):100,w=b-a,back=k&&it.runs[k-1].end;return`${r.end&&k===it.runs.length-1?`<span class="gone" style="${b>75?`right:${100-b}%;bottom:22px`:`left:${b}%`}">Dropped ${fd(r.end)}</span>`:''}<span class="bar ${r.s}${k&&!back?'':' a'}${r.b&&!r.end?'':' z'}" style="left:${a}%;width:${w}%" title="${ST[r.s]} from ${fd(r.a)}">${w/100*(innerWidth<640?innerWidth-32:Math.min(innerWidth*.92,1220)-424)>124?ST[r.s]:''}</span>`}).join('')}${it.ev.map(e=>`<button class="ev${e.dir==='down'?' dn':''}" style="left:${X(e.d)}%" data-e="${e.d}" data-i="${it.id}" aria-label="${fd(e.d)}, ${e.dir==='down'?'weakening':e.dir==='new'?'proposed':'strengthening'}"></button>`).join('')}</div>`;
const axis=()=>{const a=[R.snaps[0].d];let[y,m]=a[0].split('-').map(Number);for(;;){if(++m>12){m=1;y++}const d=`${y}-${String(m).padStart(2,'0')}-01`;if(T(d)>=t1)break;a.push(d)}
  const st=Math.ceil(a.length/(innerWidth<640?5:9));return a.filter((d,k)=>k%st===0&&X(d)<96).map(d=>`<i style="left:${X(d)}%">${MON[+d.slice(5,7)-1]}${d.slice(5,7)==='01'?' '+d.slice(0,4):''}</i>`).join('')};

/* ---------- Radar ---------- */
let sel,at;
// The current board shows live signals plus any dropped in the last four weeks. Replay shows every signal there has been.
const laid=()=>at===R.snaps.length-1?R.items.filter(i=>!i.drop||T(R.snaps.at(-1).d)-T(i.drop.d)<=28*864e5):R.items;
let laidN;
function angles(){
  const lay=laid(),order=['governance','qa-testing','tooling','engineering-flow'],gap=.55,n=lay.length+gap*4,step=360/n;let a=START,out=[],arcs=[];
  order.forEach(s=>{const g=lay.filter(i=>i.sector===s),s0=a;if(!g.length)return;g.forEach(i=>{out.push([i,a+step/2]);a+=step});arcs.push([s,s0,a]);a+=gap*step});
  return{out,arcs};
}
const pol=(r,a)=>[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)];
const RR={production:.37,experiment:.655,watch:.855},START=-54;
function drawRadar(){
  const svg=$('#radar-svg');if(!svg)return;const small=svg.parentNode.clientWidth<600,Rr=small?205:228,{out,arcs}=angles();
  svg.setAttribute('viewBox',small?'-250 -250 500 500':'-425 -292 850 584');
  const ring=(f,o)=>`<circle r="${Rr*f}" fill="rgba(95,168,232,${o})" stroke="rgba(255,253,246,.28)"/>`;
  let h=ring(1,.05)+ring(.8,.07)+ring(.51,.1);
  arcs.forEach(([s,a,b],k)=>{const r=Rr+10,m=(a+b)/2,flip=Math.sin(m*Math.PI/180)>0,rt=flip?Rr-5:Rr-(small?18:15),A=pol(r-5,a),Bb=pol(r-5,b),big=b-a>180?1:0;
    const p=pol(rt,flip?b:a),q=pol(rt,flip?a:b);
    h+=`<path d="M${A}A${r-5} ${r-5} 0 ${big} 1 ${Bb}" fill="none" stroke="#5FA8E8" stroke-width="2"/><path id="arc${k}" d="M${p}A${rt} ${rt} 0 ${big} ${flip?0:1} ${q}" fill="none"/><text class="sec" ${small?'style="font-size:15px"':''}><textPath href="#arc${k}" startOffset="50%" text-anchor="middle">${SEC[s]}</textPath></text>`});
  out.forEach(([i,a],n)=>{const e=pol(Rr,a),l=pol(Rr+(small?24:20),a),ri=l[0]>0;
    const w=i.title.split(' '),ls=[''];w.forEach(x=>{(ls.at(-1)+' '+x).trim().length>17&&ls.at(-1)?ls.push(x):ls[ls.length-1]=(ls.at(-1)+' '+x).trim()});
    const y=l[1]+5-(ls.length-1)*8.5+(Math.abs(l[1])>Rr*.85?Math.sign(l[1])*(ls.length-1)*7:0);
    h+=`<g class="sp" data-id="${i.id}" data-a="${a}" tabindex="0" role="button"><line class="hit" x2="${e[0]}" y2="${e[1]}"/><line class="spoke" x2="${e[0]}" y2="${e[1]}"/><line class="tail"/><g class="blip"><circle class="halo" r="15"/><circle class="dot" r="${small?11:9}"/></g>${small?`<text x="${l[0]}" y="${l[1]+7}" text-anchor="middle" style="font-size:19px">${n+1}</text>`:ls.map((t,k)=>`<text x="${l[0]}" y="${y+k*17}" text-anchor="${ri?'start':'end'}">${esc(t)}</text>`).join('')}</g>`;i.n=n+1});
  h+=[['Production',0],['Experiment',.6],['Watch',.87]].map(([t,f])=>[t,pol(Rr*f,START-.275*360/(laid().length+2.2))]).map(([t,p])=>`<text class="rl" text-anchor="middle" x="${p[0]}" y="${p[1]+5}" pointer-events="none" ${small?'style="font-size:16px"':''}>${t}</text>`).join('');
  laidN=laid().length;svg.classList.add('still');svg.innerHTML=h;place();svg.getBoundingClientRect();requestAnimationFrame(()=>requestAnimationFrame(()=>svg.classList.remove('still')));
}
function place(){
  if(laid().length!==laidN)return drawRadar();
  const svg=$('#radar-svg'),Rr=svg.parentNode.clientWidth<600?205:228;if(!laid().some(i=>i.id===sel))sel=laid()[0].id;
  const chg=new Set(R.log.filter(l=>l.d===R.snaps[at].d&&l.id).map(l=>l.id));
  svg.querySelectorAll('.sp').forEach(g=>{const id=g.dataset.id,s=stageAt(id,at),fi=R.snaps.findIndex(q=>q.st[id]),dr=!s&&at>fi,r=Rr*(s?RR[s]:1),[x,y]=pol(r,+g.dataset.a),f=R.snaps.find(q=>q.st[id]),e=pol(Rr*RR[f.st[id]],+g.dataset.a);
    g.classList.toggle('off',!s&&!dr);g.classList.toggle('drop',dr);g.classList.toggle('on',id===sel);g.classList.toggle('chg',chg.has(id));
    $('.blip',g).style.transform=`translate(${x}px,${y}px)`;const c=s?`var(--${s})`:'none';$('.dot',g).style.fill=c;
    const t=$('.tail',g);['x1','y1','x2','y2'].forEach((k,j)=>t.setAttribute(k,[e[0],e[1],x,y][j]));t.style.stroke=c;t.style.visibility=s&&s!==f.st[id]?'':'hidden';
    g.setAttribute('aria-label',by[id].title+', '+(s?ST[s]:dr?'dropped':'not on the board yet'))});
  const d=R.snaps[at].d,l=R.log.filter(x=>x.d===d&&x.id),n=Object.values(R.snaps[at].st);
  $('#when').textContent=fd(d)+(at===R.snaps.length-1?', current board':'');
  $('#what').textContent=at?(l.map(x=>by[x.id].title+' '+({added:'added to ',returned:'returned to ',moved:'moved to ',dropped:'dropped from '})[x.t]+ST[x.to||x.fr]).join('. ')||'Evidence updated, no moves')+'.':`The first board, with ${n.length} signals.`;
  $('#slide').value=at;$('#slide').setAttribute('aria-valuetext',fd(d));
  $('.rlist').innerHTML=[...svg.querySelectorAll('.sp')].map(g=>{const id=g.dataset.id,s=stageAt(id,at);return s?`<li><button data-pick="${id}" aria-pressed="${id===sel}"><b>${by[id].n}</b><span class="dt ${s}"></span>${esc(by[id].title)}</button></li>`:''}).join('');
  const i=by[sel],s=stageAt(sel,at),run=i.runs.at(-1),last=i.ev[0];
  $('.pick').innerHTML=`${s?pill(s):at>R.snaps.findIndex(q=>q.st[sel])?'<span class="pill gonep">Dropped</span>':'<span class="mut sm">Not on the board yet</span>'} <span class="sm mut">&nbsp;${SEC[i.sector]}</span><h2>${esc(i.title)}</h2><p>${esc(i.summary.split(/(?<=\.) /)[0])}</p><p class="sm mut">${at<R.snaps.length-1?"Today: ":""}${i.drop?`Dropped ${fd(i.drop.d)}. ${esc(i.drop.why)}`:`${ST[run.s]} since ${fd(run.a)}.`} In ${i.l} of the last 10 editions${last?`, most recently ${fd(last.d)}`:''}.</p><a class="btn pri" href="#signal-${i.id}">Open signal ${ARW}</a>`;
}
function vRadar(){
  sel=sel||'agent-reach';at=R.snaps.length-1;const e=daily[0],qt=R.ev.find(x=>x.d===e.d&&x.q),up=R.log.filter(l=>l.t==='moved'||l.t==='dropped'||l.t==='returned').slice(-4).reverse();
  main.innerHTML=`<section class="dark hero"><div class="wrap"><p class="kicker">Main signal</p><h1>${esc(R.main.title)}</h1><p class="lede">What is changing in AI-assisted delivery and QA, and how proven each practice is.</p>
  <div class="stage"><svg id="radar-svg" role="group" aria-label="Radar of ${Object.keys(R.snaps.at(-1).st).length} signals. Closer to the centre means more proven."></svg><div class="pick" aria-live="polite"></div><ul class="rlist"></ul>
  <div class="time"><button class="btn" id="play">Replay since September</button><div><input type="range" id="slide" min="0" max="${R.snaps.length-1}" aria-label="Board date"><div class="ends"><span>${fd(R.snaps[0].d)}</span><span>${fd(R.board)}</span></div></div><div class="state"><output id="when"></output><p class="what" id="what"></p></div></div></div></div></section>
  <section class="band"><div class="wrap two"><div class="lead"><p class="kicker">Latest edition, ${wd(e.d)} ${fd(e.d)}</p><h2><a href="#edition-${e.k}">${esc(e.t)}</a></h2><p>${esc(e.s)}</p>${chips(e)}${qt?quote(qt.q,qt.s):''}<a class="btn pri" href="#edition-${e.k}">Read the edition ${ARW}</a></div>
  <div><h2>Recent editions</h2><ul class="rows">${daily.slice(1,5).map(x=>`<li><time>${wd(x.d)} ${fd(x.d)}</time><a href="#edition-${x.k}">${esc(x.t)}</a></li>`).join('')}</ul><p style="margin-top:12px"><a href="#editions">All ${R.eds.length} editions</a></p></div></div></section>
  <section class="band alt"><div class="wrap"><h2>Latest moves on the board</h2>${logHTML(up)}</div></section>
  <section class="band"><div class="wrap"><h2>The current picture</h2><p class="say">${esc(R.main.body)}</p><div class="pic">${R.picture.map(p=>`<div><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></div>`).join('')}</div></div></section>
  <section class="band alt"><div class="wrap"><h2>Questions to ask a client</h2><ul class="qs">${R.questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul></div></section>
  <section class="band dark"><div class="wrap"><h2>See how each signal got here</h2><div class="btns"><a class="btn pri" href="#trends">Open trends ${ARW}</a><a class="btn" href="#editions">Browse all editions</a></div></div></section>`;
  drawRadar();
  const svg=$('#radar-svg');
  svg.onclick=v=>{const g=v.target.closest('.sp');if(g){sel=g.dataset.id;place()}};
  svg.onkeydown=v=>{const g=v.target.closest('.sp');if(g&&(v.key==='Enter'||v.key===' ')){v.preventDefault();sel=g.dataset.id;place()}};
  $('.rlist').onclick=v=>{const b=v.target.closest('[data-pick]');if(b){sel=b.dataset.pick;place();$('.pick').scrollIntoView({block:'nearest'})}};
  $('#slide').oninput=v=>{stop();at=+v.target.value;place()};
  $('#play').onclick=()=>{if(timer)return stop();at=0;place();$('#play').textContent='Pause';timer=setInterval(()=>{if(!$('#play')||at>=R.snaps.length-1)return stop();at++;place()},1300)};
}
function stop(){clearInterval(timer);timer=0;const p=$('#play');if(p)p.textContent='Replay since September'}
const chips=e=>e.i.length?`<div class="chips">${e.i.map(i=>`<a class="chip" href="#signal-${i}"><span class="dt ${now(i)||'gonep'}"></span>${esc(by[i].title)}</a>`).join('')}</div>`:'';
const sents=s=>s.split(/(?<=[.!?]) (?=[A-Z])/);
function logHTML(ls){const g={};ls.forEach(l=>(g[l.d]=g[l.d]||[]).push(l));
  return`<div class="log">${Object.keys(g).map(d=>`<time datetime="${d}">${fd(d)}</time><ul>${g[d].map(l=>l.t==='main'?`<li>New main signal: <b>${esc(l.title)}</b></li>`:`<li><a href="#signal-${l.id}">${esc(by[l.id].title)}</a> ${l.t==='added'?`added to ${pill(l.to)}`:l.t==='returned'?`returned to ${pill(l.to)}`:l.t==='dropped'?`<span class="pill gonep">Dropped</span> from ${ST[l.fr]}`:`moved ${RK[l.to]<RK[l.fr]?'back ':''}from ${ST[l.fr]} to ${pill(l.to)}`}${l.t==='added'?'':`<p>${esc(l.t==='dropped'?l.why:whyFor(l))}</p>`}</li>`).join('')}</ul>`).join('')}</div>`}
const whyFor=l=>{const s=sents(l.why),k=s.findIndex(x=>/^Moved to/.test(x));return s[k+1]||s[0]};

/* ---------- Trends ---------- */
let f={sec:'',sort:'sector'};
function vTrends(){
  const mv=R.log.filter(l=>l.t==='moved'),cur=Object.values(R.snaps.at(-1).st),dropped=R.log.filter(l=>l.t==='dropped').length,back=mv.filter(l=>RK[l.to]<RK[l.fr]).length;
  const cand=R.cand.filter(c=>!c.v[0].on);
  main.innerHTML=`<section class="dark hero"><div class="wrap"><p class="kicker">Trends</p><h1>${back+dropped?`${mv.length-back} moves up, ${back} back, ${dropped} dropped`:'Every move so far has been toward Production now'}</h1><p class="lede">Each lane is one signal: its stage over time, with a mark for every daily edition that brought evidence for or against it.</p>
  <div class="facts"><div><b>${Object.keys(R.snaps[0].st).length} to ${cur.length}</b><span>signals on the board since ${fd(R.snaps[0].d)}</span></div><div><b>${mv.length}</b><span>stage changes</span></div><div><b>${back}</b><span>moved back</span></div><div><b>${dropped}</b><span>dropped</span></div><div><b>${cur.filter(s=>s==='production').length} of ${cur.length}</b><span>signals in Production now</span></div></div></div></section>
  <section class="band"><div class="wrap"><div class="tools"><label for="f-sec">Sector<select id="f-sec"><option value="">All sectors</option>${Object.entries(SEC).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label for="f-sort">Order by<select id="f-sort"><option value="sector">Sector</option><option value="ment">Most mentioned lately</option><option value="move">Most recent move</option><option value="trend">Rising first</option></select></label></div><div class="lanes" id="lanes"></div>
  <div class="key"><span><i class="ev"></i>Edition strengthened it</span><span><i class="ev dn"></i>Edition weakened it</span></div><p class="mut sm" style="max-width:85ch;margin-top:10px">Edition marks start Nov 11, when editions began recording which signals they touched. The trend word compares a signal's share of all mentions in the last 10 editions with the 10 before: 5 points or more up is Rising, 5 or more down is Cooling, and no mention in the last 10 is Quiet.</p></div></section>
  <section class="band alt"><div class="wrap"><h2>Change log</h2>${logHTML([...R.log].reverse())}</div></section>
  <section class="band"><div class="wrap"><h2>Proposed, not on the board</h2><p class="mut" style="max-width:70ch;margin-top:8px">New candidates that an edition put forward and that are not on the board under that name.</p><ul class="cand">${cand.reverse().map(c=>`<li><b style="font-weight:500">${esc(c.t)}</b><span class="sm">${esc(c.v[0].sec)}, proposed ${c.v.map(v=>`<a href="#edition-${v.d}">${fd(v.d)}</a>`).join(' and ')} as ${ST[c.v[0].st]}</span></li>`).join('')}</ul></div></section>`;
  $('#f-sec').value=f.sec;$('#f-sort').value=f.sort;$('#f-sec').onchange=v=>{f.sec=v.target.value;lanes()};$('#f-sort').onchange=v=>{f.sort=v.target.value;lanes()};lanes();
}
function lanes(){
  let L=R.items.filter(i=>!f.sec||i.sector===f.sec);const lastmv=i=>i.runs.at(-1).a,tr={Rising:0,Steady:1,Cooling:2,Quiet:3},D=L.filter(i=>i.drop);L=L.filter(i=>!i.drop);
  const row=i=>`<div class="ln"><a href="#signal-${i.id}">${esc(i.title)}</a>${track(i)}<div class="cnt"><b class="${i.tr==='Rising'?'up':i.tr==='Cooling'?'down':''}">${i.tr}</b><span class="mut"> ${i.l} of last 10</span></div></div>`;
  let h=`<div class="ln hd"><span>Signal</span><div class="trk">${axis()}</div><span>Mentions</span></div>`;
  if(f.sort==='sector')h+=['governance','qa-testing','engineering-flow','tooling'].map(s=>{const g=L.filter(i=>i.sector===s);return g.length?`<div class="grp">${SEC[s]}</div>`+g.map(row).join(''):''}).join('');
  else{L=[...L].sort(f.sort==='ment'?(a,b)=>b.l-a.l||b.p-a.p:f.sort==='move'?(a,b)=>lastmv(a)<lastmv(b)?1:lastmv(a)>lastmv(b)?-1:0:(a,b)=>tr[a.tr]-tr[b.tr]||b.l-a.l);h+=L.map(row).join('')}
  if(D.length)h+=`<div class="grp">Dropped from the board</div>`+D.map(row).join('');
  $('#lanes').innerHTML=h;
}

/* ---------- Signal ---------- */
function vSignal(id){
  const i=by[id];if(!i)return vRadar();const s=now(id),qs=R.ask.filter(a=>i.ev.some(e=>e.d===a.d&&e.h)).slice(0,4);
  const paras=[];sents(i.why).forEach(x=>{/^(Moved to|Added on|On (Nov|Dec|Oct|Sep) \d|In (late )?(November|December|October)|In the week)/.test(x)||!paras.length?paras.push(x):paras[paras.length-1]+=' '+x});
  main.innerHTML=`<section class="dark hero sig"><div class="wrap"><p class="kicker">${SEC[i.sector]}</p><p style="margin-bottom:16px">${s?pill(s):`<span class="pill gonep">Dropped ${i.drop?fd(i.drop.d):''}</span>`}</p><h1>${esc(i.title)}</h1>${track(i)}<div class="axis">${axis()}</div></div></section>
  <section class="band"><div class="wrap read"><div><p class="what-is">${esc(i.summary)}</p><h2>Evidence by edition</h2>${i.ev.length?`<ul class="evl">${i.ev.map(e=>{const d=daily.find(x=>x.d===e.d);return`<li><div class="hd2"><span>${wd(e.d)} ${fd(e.d)}</span><span class="mv ${e.dir==='down'?'down':'up'}">${e.dir==='down'?'Weakening':e.dir==='new'?'Proposed':'Strengthening'}</span>${e.c?'<span>Candidate to move up</span>':''}${e.h?'':'<span>Also touched in this edition</span>'}</div><h3><a href="#edition-${e.d}">${esc(e.h||d?.t)}</a></h3>${e.q?quote(e.q,e.s):''}</li>`}).join('')}</ul>`:`<p class="mut" style="margin-top:14px">No edition since Nov 11 has mapped news to this signal.${s?' It may be due for review.':''}</p>`}</div>
  <aside>${i.drop?`<section><h2>Why it was dropped</h2><p class="sm">${esc(i.drop.why)}</p></section>`:''}<section><h2>Why it ${s?'is in '+ST[s]:'was on the board'}</h2><div class="why sm">${paras.map(p=>`<p>${esc(p)}</p>`).join('')}</div></section>${qs.length?`<section><h2>Questions to ask a client</h2><ul>${qs.map(q=>`<li>${esc(q.q)}</li>`).join('')}</ul></section>`:''}<section><h2>Primary references</h2><ul>${i.refs.map(r=>/^https?:/.test(r[1])?`<li><a href="${esc(r[1])}" target="_blank" rel="noopener">${esc(r[0])}</a></li>`:'').join('')}</ul></section></aside></div></section>`;
}

/* ---------- Editions ---------- */
let q={t:'',s:'',k:''};
async function bodies(){if(!B)B=await(await fetch('data/editions.json')).json();return B}
function vEditions(){
  main.innerHTML=`<section class="dark hero"><div class="wrap"><p class="kicker">Archive</p><h1>Editions</h1><p class="lede">${daily.length} daily editions and ${R.eds.length-daily.length} weekend digests since ${fd(R.eds.at(-1).d)}. Search the full text, or follow one signal through the archive.</p></div></section><section class="band"><div class="wrap"><div class="tools"><label class="grow" for="q-t">Search<input id="q-t" type="search" placeholder="Playwright, sandbox, Hamel Husain"></label><label for="q-s">Signal<select id="q-s"><option value="">Any signal</option>${[...R.items].sort((a,b)=>a.title<b.title?-1:1).filter(i=>i.ev.length).map(i=>`<option value="${i.id}">${esc(i.title)}</option>`).join('')}</select></label><label for="q-k">Type<select id="q-k"><option value="">All</option><option value="0">Daily</option><option value="1">Weekend digest</option></select></label></div><p class="mut" id="n" role="status"></p><div id="list"></div></div></section>`;
  $('#q-t').value=q.t;$('#q-s').value=q.s;$('#q-k').value=q.k;
  $('#q-t').oninput=v=>{q.t=v.target.value;list()};$('#q-s').onchange=v=>{q.s=v.target.value;list()};$('#q-k').onchange=v=>{q.k=v.target.value;list()};list();
  bodies().then(()=>{if(q.t&&$('#list'))list()}).catch(()=>{});
}
const plain={};const text=k=>plain[k]??=(B?.[k]?new DOMParser().parseFromString(B[k],'text/html').body.textContent.toLowerCase():undefined);
function list(){
  const w=q.t.toLowerCase().trim(),L=R.eds.filter(e=>(!q.k||e.w==q.k)&&(!q.s||e.i.includes(q.s))&&(!w||(e.t+' '+e.s).toLowerCase().includes(w)||(text(e.k)||'').includes(w)));
  let m='';$('#n').textContent=L.length===R.eds.length?'':`${L.length} edition${L.length===1?'':'s'} match`;
  $('#list').innerHTML=L.map(e=>{const k=e.d.slice(0,7),h=k!==m?`<h2 class="mon">${MONTH[+k.slice(5)-1]} ${k.slice(0,4)}</h2>`:'';m=k;return h+`<article class="ed"><time datetime="${e.d}">${fd(e.d)}<span>${e.w?'Weekend digest':wd(e.d)}</span></time><div><h3><a href="#edition-${e.k}">${esc(e.t)}</a></h3><p>${esc(e.s)}</p>${chips(e)}</div></article>`}).join('')||'<p style="margin-top:20px">Nothing matches. Clear the search or pick another signal.</p>';
}
async function vEdition(k){
  const i=R.eds.findIndex(e=>e.k===k),e=R.eds[i];if(!e)return vEditions();
  const same=R.eds.filter(x=>x.w===e.w),j=same.indexOf(e),nx=same[j-1],pv=same[j+1];
  main.innerHTML=`<section class="dark hero"><div class="wrap"><p class="kicker">${e.w?'Weekend digest, ':''}${wd(e.d)} ${fd(e.d)}, ${e.d.slice(0,4)}${e.m?`, ${e.m} min read`:''}</p><h1 class="long">${esc(e.t)}</h1></div></section><section class="band"><div class="wrap read"><article class="body"><p class="mut">Loading the edition</p></article><aside>${e.i.length?`<section><h2>Signals touched</h2><ul>${e.i.map(s=>{const v=by[s].ev.find(x=>x.d===e.d);return`<li><a href="#signal-${s}">${esc(by[s].title)}</a><br><span class="sm mv ${v.dir==='down'?'down':'up'}">${v.dir==='down'?'Weakening':v.dir==='new'?'Proposed':'Strengthening'}</span></li>`}).join('')}</ul></section>`:''}<section id="toc"></section><section><h2>More editions</h2><ul>${nx?`<li><span class="mut sm">Next, ${fd(nx.d)}</span><br><a href="#edition-${nx.k}">${esc(nx.t)}</a></li>`:''}${pv?`<li><span class="mut sm">Previous, ${fd(pv.d)}</span><br><a href="#edition-${pv.k}">${esc(pv.t)}</a></li>`:''}</ul></section></aside></div></section>`;
  const el=$('.body');
  try{const b=await bodies();if(!el.isConnected)return;el.innerHTML=b[k]; /* cleaned to a tag allowlist by build.py */
    el.querySelectorAll('a[href^=http]').forEach(a=>{a.target='_blank';a.rel='noopener'});el.querySelectorAll('p').forEach(p=>{const t=p.firstElementChild;if(t?.tagName==='B'&&t.nextElementSibling?.classList.contains('pill')){const it=R.items.find(x=>x.title===t.textContent);if(it)t.innerHTML=`<a href="#signal-${it.id}">${esc(it.title)}</a>`}});
    el.querySelectorAll('table').forEach(t=>{const d=document.createElement('div');d.className='scroll';t.replaceWith(d);d.append(t)});
    // real quotes get the large quote mark; other blockquotes (early editions use them for diagrams) stay as panels
    el.querySelectorAll('blockquote').forEach(b=>{const w=document.createTreeWalker(b,4),t=[];while(w.nextNode())if(!w.currentNode.parentElement.closest('cite')&&w.currentNode.data.trim())t.push(w.currentNode);
      if(t[0]&&/^\s*["\u201C]/.test(t[0].data)){b.className='quote';t[0].data=t[0].data.replace(/^\s*["\u201C]/,'');const z=t.at(-1);z.data=z.data.replace(/["\u201D]\s*$/,'')}});
    const hs=[...el.querySelectorAll('h2')];$('#toc').innerHTML=`<h2>In this edition</h2><ul>${hs.map((h,n)=>`<li><button data-n="${n}">${esc((h.firstChild?.textContent||h.textContent).trim())}</button></li>`).join('')}</ul>`;$('#toc').onclick=v=>{const n=v.target.dataset?.n;if(n)hs[n].scrollIntoView()};
  }catch{el.innerHTML='<p>This edition could not be loaded. Reload the page to try again.</p>'}
}

/* ---------- Tooltip and routing ---------- */
function show(v){const b=v.target.closest?.('.ev[data-e]');if(!b){tip.hidden=true;return}
  const e=by[b.dataset.i].ev.find(x=>x.d===b.dataset.e),d=daily.find(x=>x.d===e.d),r=b.getBoundingClientRect();
  tip.innerHTML=`<b>${wd(e.d)} ${fd(e.d)}, ${e.dir==='down'?'weakening':e.dir==='new'?'proposed':'strengthening'}</b>${esc(e.h||d?.t)}`;tip.hidden=false;
  tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.left-tip.offsetWidth/2))+'px';const y=r.top-tip.offsetHeight-8;tip.style.top=(y<60?r.bottom+8:y)+'px'}
document.addEventListener('pointerover',show);document.addEventListener('focusin',show);addEventListener('scroll',()=>tip.hidden=true,{passive:true});
main.addEventListener('click',v=>{const b=v.target.closest('.ev[data-e]');if(b)location.hash='edition-'+b.dataset.e});
function route(first){
  const h=location.hash.slice(1);if(h==='content')return main.focus();stop();tip.hidden=true;let v='radar';
  if(h.startsWith('signal-')){v='trends';vSignal(h.slice(7))}else if(h.startsWith('edition-')){v='editions';vEdition(h.slice(8))}else if(h==='trends'){v=h;vTrends()}else if(h==='editions'){v=h;vEditions()}else vRadar();
  document.querySelectorAll('nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(first!==true){scrollTo(0,0);main.focus({preventScroll:true})}
}
let small=innerWidth<620;addEventListener('resize',()=>{const s=$('#radar-svg')?.parentNode.clientWidth<600;if(s!==small){small=s;if($('#radar-svg'))drawRadar()}});
fetch('data/radar.json').then(r=>r.json()).then(j=>{R=j;prep();route(true);addEventListener('hashchange',route)}).catch(e=>{console.error(e);main.insertAdjacentHTML('beforeend','<div class="wrap band"><p>The radar data could not be loaded. Reload the page to try again.</p></div>')});
}
