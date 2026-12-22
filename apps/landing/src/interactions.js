// Landing interactions are scoped to one lifecycle, including StrictMode replay.
export function initializeLanding(shots,sourcePlans){
 const abort=new AbortController(),frames=new Set(),timeouts=new Set(),intervals=new Set(),observers=[];
 let disposed=false,reduce=true,lenis=null,lenisVersion=0,raf=0,dirty=true,measureNeeded=true;
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const requestAnimationFrame=fn=>{const id=window.requestAnimationFrame(t=>{frames.delete(id);if(!disposed)fn(t)});frames.add(id);return id};
 const setTimeout=(fn,ms)=>{const id=window.setTimeout(()=>{timeouts.delete(id);if(!disposed)fn()},ms);timeouts.add(id);return id};
 const clearTimeout=id=>{window.clearTimeout(id);timeouts.delete(id)};
 const setInterval=(fn,ms)=>{const id=window.setInterval(fn,ms);intervals.add(id);return id};
 const clearInterval=id=>{window.clearInterval(id);intervals.delete(id)};
 const on=(el,type,fn,options={})=>el?.addEventListener(type,fn,{...options,signal:abort.signal});
 const observe=(el,fn)=>{if(!el)return;if(!window.IntersectionObserver){fn();return}const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();fn();schedule(true)}},{rootMargin:'400px'});observers.push(io);io.observe(el)};
 const motionQuery=matchMedia('(prefers-reduced-motion: reduce)'),fineQuery=matchMedia('(pointer: fine)');
 let override=null;try{const stored=localStorage.getItem('lean-motion');if(stored==='full'||stored==='calm')override=stored}catch{}
 if(import.meta.env.DEV){const preview=new URLSearchParams(location.search).get('motion');if(preview==='full'||preview==='calm')override=preview}
 async function syncMotion(){
  reduce=(override??(motionQuery.matches?'calm':'full'))==='calm';document.documentElement.dataset.motion=reduce?'calm':'full';
  const toggle=$('#motionToggle');toggle?.setAttribute('aria-pressed',String(!reduce));if(toggle)toggle.textContent='Animations: '+(reduce?'Off':'On');
  const version=++lenisVersion;lenis?.destroy();lenis=null;
  if(!reduce&&fineQuery.matches){const {default:Lenis}=await import('./lenis-1.1.20.js');if(disposed||version!==lenisVersion)return;lenis=new Lenis({duration:1.1});}
  schedule(true);
 }
 on(motionQuery,'change',syncMotion);on(fineQuery,'change',syncMotion);
 on($('#motionToggle'),'click',()=>{override=reduce?'full':'calm';try{localStorage.setItem('lean-motion',override)}catch{}syncMotion()});
 const sTo=top=>lenis?lenis.scrollTo(top):window.scrollTo({top,behavior:reduce?'auto':'smooth'});
 // Images have a genuine capture fallback; the hero is eager and prioritised.
 $$('.screen .shot,.screen picture,#sdots button,#galDots button').forEach(n=>n.remove());
 const ALT={plan:'Sample equipment plan and exercises',logger:'Sample workout focus screen with set logger and rest timer',muscle:'Sample front and back muscle recovery map',meal:'Sample meal entries and nutrition review',analytics:'Sample training and nutrition dashboard',coach:'Sample Coach conversation'};
 $$('.screen[data-key]').forEach(sc=>{const shot=shots[sc.dataset.key];if(!shot)return;const img=document.createElement('img');img.className='shot';img.alt=ALT[sc.dataset.key];img.width=shot.width||432;img.height=shot.height||960;img.decoding='async';const hero=!!sc.closest('.hero');img.loading=hero?'eager':'lazy';if(hero)img.fetchPriority='high';img.src=typeof shot==='string'?shot:shot.src;
 const sizes=hero?'(max-width:600px) 214px, (max-width:999px) 232px, (max-height:800px) 206px, 222px':'(min-width:1000px) 320px, (min-width:600px) 300px, 72vw';
 if(shot.avif){const picture=document.createElement('picture');for(const type of ['avif','webp']){const source=document.createElement('source');source.type='image/'+type;source.srcset=shot[type];source.sizes=sizes;picture.append(source)}img.srcset=shot.webp;img.sizes=sizes;picture.append(img);sc.append(picture)}else sc.append(img);
 });
 function setRing(r,v){r?.style.setProperty('--v',v)}
 $$('.ring[data-fill]').forEach(r=>setRing(r,r.dataset.fill));
 const toastEl=$('#toast');let tt;function toast(msg){if(!toastEl)return;toastEl.textContent=msg;toastEl.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toastEl.classList.remove('on'),2600)}
 $$('a[target=_blank]').forEach(a=>a.rel='noopener');
 const burger=$('#burger'),menu=$('#menu');
 function setMenu(open,restore=false){if(!menu||!burger)return;menu.hidden=!open;burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?'Close menu':'Open menu');if(open)$('a,button',menu)?.focus();else if(restore)burger.focus()}
 on(burger,'click',()=>setMenu(menu.hidden));on(menu,'click',e=>{if(e.target.closest('a'))setMenu(false)});
 on(document,'click',e=>{if(menu&&!menu.hidden&&!menu.contains(e.target)&&!burger.contains(e.target))setMenu(false)});
 on(document,'keydown',e=>{if(!menu||menu.hidden)return;if(e.key==='Escape'){setMenu(false,true);return}if(e.key==='Tab'){const nodes=$$('a,button',menu),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}});
 $$('a[href^="#"]').forEach(a=>on(a,'click',e=>{const href=a.getAttribute('href');if(href.length<2)return;const target=document.getElementById(href.slice(1));if(!target)return;e.preventDefault();sTo(target.getBoundingClientRect().top+scrollY-80);if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:true})}));
 let storyReady=false,curCh=-1;const story=$('#story'),chaps=$$('.chap'),storyScreens=$$('.story .screen'),sdots=$('#sdots');
 storyScreens.forEach((screen,i)=>screen.setAttribute('aria-hidden',String(i!==0)));
 function chapter(i){if(i===curCh)return;curCh=i;chaps.forEach((c,j)=>c.classList.toggle('on',i===j));storyScreens.forEach((s,j)=>{s.classList.toggle('on',i===j);s.setAttribute('aria-hidden',String(i!==j))});$$('button',sdots).forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));const counter=$('#chapters');if(counter)counter.textContent=String(i+1).padStart(2,'0')+' / '+String(chaps.length).padStart(2,'0')}
 function jump(i){const r=rects.get(story);if(!r)return;chapter(i);if(reduce)return;sTo(r.top+((i+.5)/chaps.length)*Math.max(1,r.height-innerHeight))}
 observe(story,()=>{storyReady=true;chaps.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Go to chapter '+(i+1));on(b,'click',()=>jump(i));sdots?.append(b)});$$('.chap h3 button').forEach(b=>on(b,'click',()=>jump(+b.dataset.i)));chapter(0)});
 async function initTry(){
 let PLAN;try{PLAN=typeof sourcePlans==='function'?await sourcePlans():sourcePlans}catch{if(!disposed){const message=document.createElement('p');message.setAttribute('role','status');message.textContent='The sample tools could not load. Reload the page to try again.';$('#try')?.append(message)}return}if(disposed)return;
 const tabs=$$('[role=tab]'),panels=$$('[role=tabpanel]');
 function selTab(t,focus){tabs.forEach(x=>{const active=x===t;x.setAttribute('aria-selected',String(active));x.tabIndex=active?0:-1});panels.forEach(p=>p.hidden=p.id!==t.getAttribute('aria-controls'));if(focus)t.focus();if(t.id!=='t-coach')endCall();schedule(true)}
 tabs.forEach((t,i)=>{on(t,'click',()=>selTab(t));on(t,'keydown',e=>{const next=e.key==='ArrowRight'?tabs[(i+1)%tabs.length]:e.key==='ArrowLeft'?tabs[(i-1+tabs.length)%tabs.length]:e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):null;if(next){e.preventDefault();selTab(next,true)}})});
/* ===== meal demo ===== */
const FOODS={chicken:['Grilled chicken',165,31,0,3.6],rice:['White rice',130,2.7,28,.3],carrots:['Roasted carrots',75,1,12,3],oil:['Olive oil',884,0,0,100],oats:['Rolled oats',389,16.9,66,6.9],yogurt:['Greek yogurt',59,10,3.6,.4],banana:['Banana',89,1.1,23,.3],berries:['Blueberries',57,.7,14,.3],pasta:['Pasta, cooked',158,5.8,31,.9],turkey:['Turkey mince',203,27,0,10],sauce:['Tomato sauce',29,1.3,5.7,.2],parmesan:['Parmesan',431,38,4.1,29]};
const MEALS={
 bowl:{t:'Chicken rice bowl',c:'medium',i:[['chicken',150,'#c7a574'],['rice',180,'#e8e6d8'],['carrots',90,'#d9733a'],['oil',8,'#e6c76a']]},
 oats:{t:'Oats and fruit',c:'high',i:[['oats',50,'#c9a878'],['yogurt',120,'#f1ece4'],['banana',100,'#e8cf62'],['berries',40,'#5b4a8a']]},
 pasta:{t:'Turkey pasta',c:'medium',i:[['pasta',200,'#e3c98b'],['turkey',100,'#9a6b4b'],['sauce',120,'#b8402f'],['parmesan',10,'#f0dfae']]}
};
const POS=[[12,16,42,36],[48,26,38,32],[28,54,32,28],[58,56,24,22]];
let meal='bowl',grams=[],today={k:0,p:0},saved=false,mtok=0;
const itemsEl=$('#items'),photo=$('#photo'),plateXl=$('#plateXl'),saveBtn=$('#saveMeal'),KT=2400,PT=150;
const fmt=n=>Math.round(n).toLocaleString('en-US');
function drawPlate(){plateXl.innerHTML=MEALS[meal].i.map((it,i)=>{const p=POS[i];return `<i style="left:${p[0]}%;top:${p[1]}%;width:${p[2]}%;height:${p[3]}%;background:${it[2]}"></i>`}).join('')}
function totals(){let k=0,p=0,c=0,f=0;MEALS[meal].i.forEach((it,i)=>{const d=FOODS[it[0]],g=grams[i];k+=d[1]*g/100;p+=d[2]*g/100;c+=d[3]*g/100;f+=d[4]*g/100});return{k,p,c,f}}
function drawTotals(){
  const t=totals();$('#tK').textContent=fmt(t.k)+' kcal';$('#tP').textContent=Math.round(t.p)+' g';$('#tC').textContent=Math.round(t.c)+' g';$('#tF').textContent=Math.round(t.f)+' g';
  const kp=t.p*4,kc=t.c*4,kf=t.f*9,s=kp+kc+kf||1;$('#mbP').style.flex=kp/s*100;$('#mbC').style.flex=kc/s*100;$('#mbF').style.flex=kf/s*100;
  $$('.it',itemsEl).forEach((li,i)=>{const d=FOODS[MEALS[meal].i[i][0]],g=grams[i];$('output',li).textContent=g+' g';$('.kc',li).textContent=fmt(d[1]*g/100)+' kcal';$('[data-act=dec]',li).disabled=g<=5;$('[data-act=inc]',li).disabled=g>=600});
}
function drawItems(){
  itemsEl.innerHTML=MEALS[meal].i.map((it,i)=>{const d=FOODS[it[0]];return `<li class="it" style="--i:${i}"><span class="dot" style="background:${it[2]}"></span><div class="nm">${d[0]}<small>${d[1]} kcal per 100 g (sample)</small></div><div class="step"><button type="button" data-act="dec" data-i="${i}" aria-label="Decrease grams of ${d[0]}">−</button><output>${grams[i]} g</output><button type="button" data-act="inc" data-i="${i}" aria-label="Increase grams of ${d[0]}">+</button></div><span class="kc num"></span></li>`}).join('');
  drawTotals();
}
function pickMeal(k){
  meal=k;saved=false;const tok=++mtok;grams=MEALS[k].i.map(x=>x[1]);
  $$('#mealSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===k));
  $('#mealTitle').textContent=MEALS[k].t;$('#conf').textContent='Confidence: '+MEALS[k].c;
  drawPlate();saveBtn.disabled=true;saveBtn.textContent='Add to today';
  itemsEl.innerHTML='<li class="busy-msg">Analyzing the photo…</li>';
  ['tK','tP','tC','tF'].forEach(id=>$('#'+id).textContent='…');
  if(reduce){drawItems();saveBtn.disabled=false;return}
  photo.classList.remove('busy');void photo.offsetWidth;photo.classList.add('busy');
  setTimeout(()=>{if(tok!==mtok)return;photo.classList.remove('busy');drawItems();saveBtn.disabled=false},160);
}
$('#mealSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b)pickMeal(b.dataset.m)}, {signal:abort.signal});
itemsEl.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
  const i=+b.dataset.i,g=grams[i],step=g<=30?5:10;
  grams[i]=clamp(g+(b.dataset.act==='inc'?step:-step),5,600);
  saved=false;saveBtn.disabled=false;saveBtn.textContent='Add to today';drawTotals();
}, {signal:abort.signal});
function drawToday(){
  const kp=clamp(today.k/KT*100,0,100);setRing($('#rK'),kp);$('#rKt').textContent=Math.round(kp)+'%';
  $('#todayK').textContent=fmt(today.k)+' / '+fmt(KT)+' kcal';$('#todayP').textContent='Protein '+Math.round(today.p)+' / '+PT+' g (sample targets)';
}
saveBtn.addEventListener('click',()=>{if(saved)return;const t=totals();today.k+=t.k;today.p+=t.p;saved=true;saveBtn.disabled=true;saveBtn.textContent='Added to today';drawToday();toast('Sample meal added to this preview only')}, {signal:abort.signal});
$('#resetDay').addEventListener('click',()=>{today={k:0,p:0};saved=false;if(!itemsEl.querySelector('.busy-msg')){saveBtn.disabled=false;saveBtn.textContent='Add to today'}drawToday()}, {signal:abort.signal});

/* ===== equipment demo ===== */
let prof='home',ses='Upper';const swaps={};
const exl=$('#exl');
function drawPlan(){
  const list=PLAN[prof].s[ses];
  exl.innerHTML=list.map((r,i)=>{const n=swaps[prof+'|'+ses+'|'+i]||0,name=n?r[3][n-1]:r[0];return `<div class="ex"><div class="n">${name}<small>${r[2]}${n?' · swapped':''}</small></div><span class="eq">${r[1]}</span><button type="button" class="sw" data-i="${i}" aria-label="I don't have this, swap ${name}">Swap</button></div>`}).join('');
  $('#rule').textContent=PLAN[prof].rule;
}
let planTransition=0;
function changePlan(fn){fn();const token=++planTransition;exl.classList.add('swap');setTimeout(()=>{if(token!==planTransition)return;drawPlan();exl.classList.remove('swap')},reduce?0:160)}
$('#profSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.p===prof)return;$$('#profSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));changePlan(()=>{prof=b.dataset.p})}, {signal:abort.signal});
$('#sesSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.s===ses)return;$$('#sesSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));changePlan(()=>{ses=b.dataset.s})}, {signal:abort.signal});
exl.addEventListener('click',e=>{
  const b=e.target.closest('.sw');if(!b)return;
  const i=+b.dataset.i,key=prof+'|'+ses+'|'+i,r=PLAN[prof].s[ses][i];
  swaps[key]=((swaps[key]||0)+1)%(r[3].length+1);drawPlan();
  const nb=$$('.sw',exl)[i];if(nb)nb.focus();
}, {signal:abort.signal});

/* ===== coach chat ===== */
const SAY={
 plan:['Plan my week. I only have dumbbells, a bench and a pull-up bar.','<b>Four sessions, upper and lower.</b> Legs lean on single-leg work so lighter dumbbells still challenge you, and pull-ups cover your back.'],
 meal:['Here is my lunch.','<b>Grilled chicken, rice and roasted carrots.</b> About 150 g, 180 g and 90 g. Check the grams, then save.'],
 sore:['My legs are still sore. What should I do today?','<b>Quads are still recovering.</b> Today is upper body, and I moved legs to Thursday.'],
 gym:['I joined the gym again. Switch my plan.','<b>Switched to your gym profile.</b> Same movements, now with machines and cables. Your history carried over.'],
 left:['What is left to eat today?','<b>About 540 kcal and 60 g of protein.</b> A chicken and rice bowl would cover it.']
};
const chat=$('#chat');let ctok=0;

function runChat(k){
  const tok=++ctok;chat.innerHTML='';
  $$('#chips .chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.k===k));
  const [q,a]=SAY[k];
  const u=document.createElement('div');u.className='bub me';chat.appendChild(u);
  const reply=()=>{
    const r=document.createElement('div');r.className='bub ai';r.innerHTML='<span class="dots3"><i></i><i></i><i></i></span>';chat.appendChild(r);
    setTimeout(()=>{if(tok!==ctok)return;r.innerHTML=a},reduce?0:160);
  };
  u.textContent=q;reply();
}
$('#chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b)runChat(b.dataset.k)}, {signal:abort.signal});

/* ===== voice call demo ===== */
const call=$('#call'),callBtn=$('#callBtn'),trEl=$('#tr'),ctime=$('#ctime'),cstate=$('#cstate');
const CALL=[['You','I only have dumbbells today.'],['Lean','Got it. Swapping barbell rows for one-arm rows. Same muscles, same sets.'],['You','Log 10 reps at 12 kilos.'],['Lean','Logged. Rest timer is running for 90 seconds.']];
let calling=false,cTimer=null,lineTimer=null,secs=0;
function startCall(){
  if(calling)return;calling=true;secs=0;call.classList.add('live');callBtn.textContent='End call';callBtn.classList.add('end');cstate.textContent='Scripted preview, no microphone connected';trEl.innerHTML='';ctime.textContent='00:00';
  cTimer=setInterval(()=>{secs++;ctime.textContent=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')},1000);
  let i=0;const add=()=>{if(!calling||i>=CALL.length)return;const d=document.createElement('div');d.innerHTML='<b>'+CALL[i][0]+':</b> '+CALL[i][1];trEl.appendChild(d);i++;lineTimer=setTimeout(add,reduce?300:1900)};
  lineTimer=setTimeout(add,reduce?0:700);
}
function endCall(){
  if(!calling)return;calling=false;clearInterval(cTimer);clearTimeout(lineTimer);call.classList.remove('live');callBtn.textContent='Start voice call';callBtn.classList.remove('end');cstate.textContent='Scripted voice preview, ready';trEl.innerHTML='';ctime.textContent='00:00';
}
callBtn.addEventListener('click',()=>calling?endCall():startCall(), {signal:abort.signal});


 pickMeal('bowl');drawPlan();runChat('plan');drawToday();
 on(document,'visibilitychange',()=>{if(document.hidden)endCall()});
 }
 observe($('#try'),initTry);
 let galleryUpdate=()=>{};
 observe($('#screens'),()=>{const track=$('#galTrack'),cards=$$('.gcard',track),gp=$('#galPrev'),gn=$('#galNext'),gd=$('#galDots');if(!track||!cards.length)return;
 const index=()=>{let best=0,distance=Infinity;cards.forEach((c,i)=>{const distanceNow=Math.abs(c.offsetLeft+c.offsetWidth/2-track.scrollLeft-track.clientWidth/2);if(distanceNow<distance){distance=distanceNow;best=i}});return best};
 const go=i=>{const c=cards[clamp(i,0,cards.length-1)];track.scrollTo({left:c.offsetLeft-(track.clientWidth-c.offsetWidth)/2,behavior:reduce?'auto':'smooth'})};
 galleryUpdate=()=>{const i=index();gp.disabled=track.scrollLeft<=4;gn.disabled=track.scrollLeft>=track.scrollWidth-track.clientWidth-4;$$('button',gd).forEach((b,j)=>b.setAttribute('aria-current',String(i===j)))};
 cards.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Show screen '+(i+1));on(b,'click',()=>go(i));gd.append(b)});on(gp,'click',()=>go(index()-1));on(gn,'click',()=>go(index()+1));on(track,'scroll',()=>schedule(),{passive:true});on(track,'keydown',e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();go(e.key==='Home'?0:e.key==='End'?cards.length-1:index()+(e.key==='ArrowRight'?1:-1))}});galleryUpdate();
 });
 observe($('#faq'),()=>{const details=$$('#faqList details');details.forEach(d=>on(d,'toggle',()=>{if(d.open)details.forEach(other=>{if(other!==d)other.open=false});schedule(true)}))});
 const totop=$('#totop'),nav=$('#nav'),hero=$('.hero'),footer=$('footer');on(totop,'click',()=>sTo(0));
 const spyEls=['story','try','map','screens','faq'].map(id=>document.getElementById(id)).filter(Boolean),spyLinks=$$('[data-sp]'),rects=new Map();
 const measured=[story,footer,...spyEls].filter(Boolean);
 function measure(){measured.forEach(el=>{const r=el.getBoundingClientRect();rects.set(el,{top:r.top+scrollY,height:r.height})});measureNeeded=false}
 function renderScroll(){if(measureNeeded)measure();const y=scrollY,vh=innerHeight;document.documentElement.style.setProperty('--pg',clamp(y/Math.max(1,document.documentElement.scrollHeight-vh),0,1));nav?.classList.toggle('sm',y>40);const foot=rects.get(footer);totop?.classList.toggle('on',y>vh*1.2&&(!foot||y+vh<foot.top+40));hero?.style.setProperty('--hs',reduce?0:clamp(y/vh,0,1));
 if(storyReady){const r=rects.get(story),progress=clamp((y-r.top)/Math.max(1,r.height-vh),0,1);story.style.setProperty('--sp',reduce?0:progress);if(!reduce)chapter(Math.min(chaps.length-1,Math.floor(progress*chaps.length)))}
 let current=null;spyEls.forEach(el=>{const r=rects.get(el);if(r.top<=y+vh*.4&&r.top+r.height>y+vh*.4)current=el.id});spyLinks.forEach(a=>{if(a.dataset.sp===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});galleryUpdate();dirty=false;
 }
 function loop(t){raf=0;if(disposed)return;if(lenis)lenis.raf(t);if(dirty||lenis)renderScroll();if(lenis)raf=requestAnimationFrame(loop)}
 function schedule(measure=false){dirty=true;if(measure)measureNeeded=true;if(!raf)raf=requestAnimationFrame(loop)}
 on(window,'scroll',()=>schedule(),{passive:true});on(window,'resize',()=>{if(innerWidth>900)setMenu(false);schedule(true)});on(window,'load',()=>schedule(true));
 if(window.ResizeObserver){const ro=new ResizeObserver(()=>schedule(true));ro.observe(document.body);observers.push(ro)}
 document.fonts?.ready.then(()=>{if(!disposed)schedule(true)});
 syncMotion();schedule(true);
 return()=>{disposed=true;lenisVersion++;abort.abort();frames.forEach(window.cancelAnimationFrame);timeouts.forEach(window.clearTimeout);intervals.forEach(window.clearInterval);observers.forEach(o=>o.disconnect());lenis?.destroy();document.documentElement.classList.remove('js','lenis','lenis-smooth','lenis-stopped')};
}
