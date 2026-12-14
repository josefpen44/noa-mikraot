/* המסלול של נועה – מעטפת למידה למקראות. הכל רץ בדפדפן, ההתקדמות נשמרת במכשיר. */
(function(){
'use strict';
const D = window.DATA;
const UNITS = D.units;
const BANK = D.bank;
const UMAP = Object.fromEntries(UNITS.map(u=>[u.id,u]));
const KEY = 'noa_mikraot_v1';
const DAY = 86400000;
const HEB_DAYS = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];

/* ---------- state ---------- */
const defState = () => ({
  v:1, units:{}, q:{}, exams:[], plan:null, rev:{},
  settings:{exam1:'2027-01-11', exam2:'2027-03-01', fri:true, sat:true, name:'נועה'},
  log:{}, created:Date.now()
});
let S;
try { S = Object.assign(defState(), JSON.parse(localStorage.getItem(KEY)||'{}')); }
catch(e){ S = defState(); }
S.settings = Object.assign(defState().settings, S.settings||{});
// canon = תוכן המצב בלי השדות שמשתנים בלי פעולה של נועה (לו"ז שנבנה מחדש וזמני שמירה)
function canon(st){ const o={}; Object.keys(st).sort().forEach(k=>{ if(k!=='plan'&&k!=='saved'&&k!=='mt'&&k!=='mts') o[k]=st[k]; }); return stable(o); }
function stable(v){ if(Array.isArray(v)) return '['+v.map(stable).join(',')+']'; if(v&&typeof v==='object') return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}'; return JSON.stringify(v===undefined?null:v); }
// שדות "הגדרה" (הגדרות, זמנים נוספים, תגבורים שאושרו...) מתמזגים לפי מי ששינה אותם אחרון – לכל שדה זמן שינוי משלו
const UNION_KEYS=new Set(['q','units','log','uh','exams','reports','props','created','mt','mts','saved','plan','resetAt','v']);
let lastField={};
function snapFields(){ lastField={}; Object.keys(S).forEach(k=>{ if(!UNION_KEYS.has(k)) lastField[k]=stable(S[k]); }); }
(function initMts(){ if(S.mts) return; S.mts={}; const d=defState(); if(!S.saved) return; Object.keys(S).forEach(k=>{ if(!UNION_KEYS.has(k) && stable(S[k])!==stable(d[k])) S.mts[k]=S.mt||S.saved; }); })();
snapFields();
let lastLocalCanon=canon(S);
function save(){ try{ S.saved=Date.now(); const c=canon(S); if(c!==lastLocalCanon){ S.mt=Date.now(); S.mts=S.mts||{}; new Set([...Object.keys(S),...Object.keys(lastField)]).forEach(k=>{ if(UNION_KEYS.has(k)) return; const f=stable(S[k]); if(f!==lastField[k]){ S.mts[k]=Date.now(); lastField[k]=f; } }); } lastLocalCanon=c; localStorage.setItem(KEY, JSON.stringify(S)); flashSaved(); if(window.__cloudQueue) window.__cloudQueue(); }catch(e){} }
let _sv; function flashSaved(){ const el=document.getElementById('saved'); if(!el) return; el.style.opacity=1; clearTimeout(_sv); _sv=setTimeout(()=>el.style.opacity=.55,900); }
// שמירה קבועה: מבקש מהדפדפן לא למחוק את הנתונים, ומסנכרן בין לשוניות פתוחות
try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
window.addEventListener('storage', e=>{ if(e.key===KEY && e.newValue){ try{ S=Object.assign(defState(),JSON.parse(e.newValue)); snapFields(); lastLocalCanon=canon(S); if(!['quiz','exam','memory','flash'].includes(cur)) render(); else countdowns(); }catch(_){} } });

/* ---------- helpers ---------- */
const $ = (s,el=document)=>el.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const pick = (a,n)=>shuffle(a).slice(0,n);
const dkey = d => { const x=new Date(d); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };
const parseD = s => { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
const startOf = d => { const x=new Date(d); x.setHours(0,0,0,0); return x; };
const addDays = (d,n)=>{ const x=new Date(d); x.setDate(x.getDate()+n); return x; };
const daysBetween = (a,b)=>Math.round((startOf(b)-startOf(a))/DAY);
const fmtD = d => { const x=new Date(d); return HEB_DAYS[x.getDay()]+' '+x.getDate()+'.'+(x.getMonth()+1); };
function toast(msg){ const t=document.createElement('div'); t.className='toast'; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2600); }
function logToday(field,n=1){ const k=dkey(Date.now()); const L=S.log[k]=S.log[k]||{q:0,c:0,min:0}; L[field]=(L[field]||0)+n;
  // ספירה לפי מכשיר – כדי שבמיזוג בין טלפון למחשב הספירה היומית תסתכם נכון
  try{ L.by=L.by||{}; const b=L.by[DEV]=L.by[DEV]||{}; b[field]=(b[field]||0)+n; }catch(e){} }

/* ---------- unit stats ---------- */
const unitQs = {}; UNITS.forEach(u=>unitQs[u.id]=[]); BANK.forEach(q=>{ (unitQs[q.t]||(unitQs[q.t]=[])).push(q); });
function ust(id){ return S.units[id] || (S.units[id]={st:0}); }
function unitAcc(id){
  let n=0,c=0; (unitQs[id]||[]).forEach(q=>{ const s=S.q[q.id]; if(s){ n+=s.n; c+=s.c; } });
  return {n,c,acc:n?c/n:null};
}
function unitWeight(u){ const L=u.text.length, n=(unitQs[u.id]||[]).length; return (L>9000 || n>90) ? 2 : 1; }
function doneCount(){ return UNITS.filter(u=>ust(u.id).st===2).length; }

/* ---------- spaced repetition (Leitner) ---------- */
const BOX_DAYS=[0,1,2,4,8,16];
function record(q, ok, chosen){
  const s = S.q[q.id] || (S.q[q.id]={n:0,c:0,b:0,d:0});
  s.n++; if(ok) s.c++;
  if(!ok && chosen!=null){ try{ s.w = q.opts && Array.isArray(chosen) ? chosen.map(i=>q.opts[i]).join(' / ') : String(chosen).slice(0,80); }catch(e){} }
  S.uh=S.uh||{}; const h=(S.uh[q.t]=S.uh[q.t]||[]); h.push(ok?1:0); if(h.length>40) h.shift();
  s.b = ok ? Math.min(5,(s.b||0)+1) : 0;
  s.d = Date.now() + BOX_DAYS[s.b]*DAY;
  s.l = Date.now();
  logToday('q'); if(ok) logToday('c');
  setTimeout(countdowns,0);
  // auto-suggest marking a unit as learned
  const a = unitAcc(q.t), u = ust(q.t);
  if(u.st<2 && a.n>=12 && a.acc>=0.8 && !u.sugg){ u.sugg=1; setTimeout(()=>toast('🎖️ 80%+ ב"'+UMAP[q.t].name+'" – אפשר לסמן כנלמד!'),400); }
  save();
}
function dueQs(){ const now=Date.now(); return BANK.filter(q=>{ const s=S.q[q.id]; return s && s.d<=now; }); }

/* ---------- exam phase ---------- */
function phase(now=new Date()){
  const e1=parseD(S.settings.exam1), e2=parseD(S.settings.exam2);
  if(startOf(now)<=e1) return {p:1, exam:e1, left:daysBetween(now,e1)};
  if(startOf(now)<=e2) return {p:2, exam:e2, left:daysBetween(now,e2)};
  return {p:3, exam:null, left:0};
}

/* ---------- planner (rebuilt every day at 23:00) ---------- */
function lastBoundary(now=new Date()){ const b=new Date(now); b.setHours(23,0,0,0); if(now<b) b.setDate(b.getDate()-1); return b.getTime(); }
function planStart(now=new Date()){ return now.getHours()>=23 ? startOf(addDays(now,1)) : startOf(now); }
/* ---------- זמני לימוד: חלון בסיס + חלונות קבועים + זמן נוסף חד-פעמי ---------- */
const toMin = t => { const [h,m]=String(t).split(':').map(Number); return h*60+(m||0); };
const LR = x => '\u2066'+x+'\u2069';
const toHM = m => String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function baseWindow(d){
  const w=d.getDay();
  if(w<=4) return ['19:00','23:00'];
  if(w===5) return S.settings.fri ? ['10:00','15:00'] : null;
  return S.settings.sat ? ['18:00','22:00'] : null;
}
function windowsFor(d){
  const k=dkey(d), w=d.getDay(), list=[];
  const b=baseWindow(d); if(b) list.push({f:toMin(b[0]),t:toMin(b[1]),kind:'base'});
  (S.settings.windows||[]).forEach(x=>{ if(x.d.includes(w)) list.push({f:toMin(x.f),t:toMin(x.t),kind:'fixed'}); });
  (S.extra||[]).forEach(x=>{ if(x.date===k) list.push({f:toMin(x.f),t:toMin(x.t),kind:'extra'}); });
  list.sort((a,b)=>a.f-b.f);
  const out=[];
  list.forEach(x=>{ if(x.t<=x.f) return; const l=out[out.length-1]; if(l && x.f<=l.t){ l.t=Math.max(l.t,x.t); if(x.kind!=='base') l.kind=x.kind; } else out.push({...x}); });
  // זמנים שבהם נועה אמרה שהיא לא יכולה ללמוד – יורדים מהחלונות
  const bl=(S.blocks||[]).filter(b=>b.date===k);
  if(bl.some(b=>!b.f)) return [];
  let res=out;
  bl.forEach(b=>{ const bf=toMin(b.f), bt=toMin(b.t); const nx=[]; res.forEach(w=>{ if(bt<=w.f||bf>=w.t){ nx.push(w); return; } if(bf>w.f) nx.push({...w,t:bf}); if(bt<w.t) nx.push({...w,f:bt}); }); res=nx; });
  return res.filter(w=>w.t-w.f>=20);
}
function isBlocked(d){ const k=dkey(d); return (S.blocks||[]).some(b=>b.date===k); }
function daySlots(d){
  const wins=windowsFor(d); const min=wins.reduce((s,x)=>s+(x.t-x.f),0);
  const w=d.getDay(); const type = !min ? 'off' : (w<=4?'weekday':(w===5?'fri':'sat'));
  const cap = !min ? 0 : Math.max(min>=90?1:0, Math.floor((min-30)/135));
  const extraMin = wins.filter(x=>x.kind!=='base').reduce((s,x)=>s+(x.t-x.f),0);
  return {type, cap, min, wins, extraMin, blocked:isBlocked(d)};
}
const DUR={drill:30,learn:75,practice:60,review:45,quiz:45,exam:75,weak:45,flash:15,extra:45,bigexam:0,rest:0};
function assignTimes(dayObj){
  const wins=windowsFor(parseD(dayObj.d)); if(!wins.length) return;
  let wi=0, cur=wins[0].f+15; // 15 דק׳ ראשונות: חימום חזרה מרווחת
  dayObj.warm=LR(toHM(wins[0].f)+'–'+toHM(wins[0].f+15));
  dayObj.items.forEach(it=>{
    const dur=DUR[it.k]||45; if(!dur) return;
    while(wi<wins.length && cur+dur>wins[wi].t){ wi++; if(wi<wins.length) cur=wins[wi].f; }
    if(wi>=wins.length) return;
    it.tm=LR(toHM(cur)+'–'+toHM(cur+dur)); cur+=dur; if(it.k==='learn') cur+=15;
  });
}
function winText(d){ return windowsFor(d).map(x=>LR(toHM(x.f)+'–'+toHM(x.t))+(x.kind==='extra'?' (נוסף)':x.kind==='fixed'?' (קבוע)':'')).join(' + ')||'אין זמן לימוד'; }
function weakUnits(){
  return UNITS.map(u=>({u,a:unitAcc(u.id)})).filter(x=>x.a.n>=6 && x.a.acc<0.65).sort((a,b)=>a.a.acc-b.a.acc).map(x=>x.u);
}
function buildPlan(now=new Date()){
  const ph=phase(now); const start=planStart(now); const days=[];
  const remaining=[];
  UNITS.filter(u=>ust(u.id).st===1).forEach(u=>remaining.push({u,w:unitWeight(u)}));
  UNITS.filter(u=>ust(u.id).st===0).forEach(u=>remaining.push({u,w:unitWeight(u)}));
  const weak=weakUnits().map(u=>u.id);
  const today0=dkey(start);
  const boostQ=[]; (S.boost||[]).filter(b=>b.until>=today0).forEach(b=>{ for(let k=0;k<b.n;k++) boostQ.push({u:b.u,until:b.until}); });
  boostQ.sort((a,b)=>0); // סדר האישור
  const drillQ=[]; (S.drills||[]).filter(b=>b.until>=today0).forEach(b=>{ for(let k=0;k<b.n;k++) drillQ.push({p:b.p,until:b.until}); });
  const reviewQueue=[...new Set(Object.keys(S.rev||{}).filter(k=>S.rev[k]))];
  const LIGHT=S.light||{};
  const learned=UNITS.filter(u=>ust(u.id).st===2 && !LIGHT[u.id]).map(u=>u.id);
  const addTeacherItems=(d,items,sl)=>{
    const k=dkey(d); if(sl.type==='off') return;
    const wk = S.wkboost && k<=S.wkboost && (d.getDay()===5||d.getDay()===6);
    let nb = wk?2:1;
    while(nb-- >0){ const i=boostQ.findIndex(b=>b.until>=k); if(i<0) break; const b=boostQ.splice(i,1)[0]; items.unshift({k:'review',u:b.u,t:'💪 תגבור: '+UMAP[b.u].name,m:'המלצת המורה שאישרת • חומר + 15 שאלות'}); }
    const j=drillQ.findIndex(x=>x.until>=k); if(j>=0){ const x=drillQ.splice(j,1)[0]; items.splice(Math.min(2,items.length),0,{k:'drill',p:x.p,t:'🎯 תרגול ממוקד: '+PATN[x.p],m:'המלצת המורה שאישרת • 12 שאלות'}); }
    if(wk && !items.some(x=>x.k==='review')){ const w=weak[0]; if(w) items.unshift({k:'review',u:w,t:'💪 סופ"ש תגבורים: '+UMAP[w].name,m:'המלצת המורה שאישרת'}); }
  };
  const recs=[];
  if(ph.p===1){
    const e1=ph.exam; const lastLearnDay=addDays(e1,-4);
    let cap=0; for(let d=new Date(start); d<=lastLearnDay; d=addDays(d,1)) cap+=daySlots(d).cap;
    const need=remaining.reduce((s,x)=>s+x.w,0);
    const ratio=cap?need/cap:99;
    const behind = need>cap;
    let queue=remaining.slice(); let rq=reviewQueue.slice(); let sinceReview=0; let ri=0;
    const learnedPool=[...learned];
    for(let d=new Date(start); d<e1; d=addDays(d,1)){
      const dl=daysBetween(d,e1); const sl=daySlots(d); const items=[];
      if(sl.type==='off' && sl.blocked){
        items.push({k:'rest',t:'🚫 לא פנויה – הלו"ז הותאם',m:'המשימות של היום עברו לימים אחרים'});
      } else if(dl<=3){
        items.push({k:'exam',t:'מבחן מלא (סימולציה)', m:'שעה ורבע, בתנאי מבחן אמיתיים'});
        items.push({k:'weak',t:'תיקון טעויות מהמבחן + נושאים חלשים', m:'מסך "המורה" → טעויות'});
        items.push({k:'flash',t:'כרטיסיות זיכרון – חזרה מהירה', m:'15 דק׳'});
      } else if(sl.type==='off'){
        items.push({k:'rest',t:'יום חופש – מנוחה ♥', m:''});
      } else {
        let slots=sl.cap; if(behind && queue.length>1 && ratio>1.15){ slots = sl.cap + (sl.type==='fri'?2:1); }
        const todays=[];
        // review day every ~4 new units if we have slack
        if(!behind && sinceReview>=4 && (rq.length||learnedPool.length) && sl.type!=='fri'){
          const r = rq.length ? rq.shift() : learnedPool[(ri++)%learnedPool.length];
          items.push({k:'review',u:r,t:'חזרה וחיזוק: '+UMAP[r].name, m:'קריאה מהירה + 20 שאלות תרגול'});
          sinceReview=0; slots--;
        }
        while(slots>0 && queue.length){ const x=queue[0]; todays.push(x.u); if(x.w>1 && slots===1 && !x.half){ x.half=true; queue[0]=x; slots=0; break;} queue.shift(); slots-=x.half?1:x.w; }
        todays.forEach(u=>{ items.push({k:'learn',u:u.id,t:'לימוד: '+u.gate+' – '+u.name, m:'קריאת החומר + סימון מושגים'}); items.push({k:'practice',u:u.id,t:'תרגול שאלות: '+u.name, m:'15–20 שאלות במסך המורה'}); learnedPool.push(u.id); sinceReview++; });
        if(!todays.length && !items.length){
          const r = rq.length ? rq.shift() : (learnedPool.length? learnedPool[(ri++)%learnedPool.length] : null);
          if(r) items.push({k:'review',u:r,t:'חזרה וחיזוק: '+UMAP[r].name, m:'קריאה מהירה + 20 שאלות'});
        }
        const used=30+items.filter(x=>x.k==='learn').length*135+items.filter(x=>x.k==='review').length*45;
        if(sl.extraMin>0 && sl.min-used>=45){ const r = rq.length ? rq[0] : (learnedPool.length? learnedPool[(ri)%learnedPool.length] : null); items.push(r?{k:'review',u:r,t:'⏱️ זמן נוסף: חיזוק '+UMAP[r].name, m:'חזרה + 15 שאלות'}:{k:'extra',t:'⏱️ זמן נוסף: תרגול חכם',m:'15–20 שאלות'}); }
        addTeacherItems(d,items,sl);
        if(sl.type==='sat' && dl<=24) items.push({k:'exam',t:'מבחן מלא של סוף שבוע', m:'וניתוח טעויות'});
        else if(sl.type==='sat' && dl>24) items.push({k:'quiz',t:'מבחן תרגול קצר על מה שנלמד השבוע', m:'25 שאלות'});
        items.push({k:'flash',t:'משחק זיכרון / כרטיסיות', m:'10–15 דק׳ לסיום הערב'});
      }
      days.push({d:dkey(d), dl, type:sl.type, items});
    }
    days.push({d:dkey(e1), dl:0, type:'exam', items:[{k:'bigexam',t:'🎖️ מבחן המקראות! בהצלחה נועה ♥',m:''}]});
    // recommendations
    if(behind){
      const nextFri=(()=>{ let d=new Date(start); while(d.getDay()!==5) d=addDays(d,1); return d; })();
      const names=remaining.slice(Math.max(0,remaining.length-Math.max(2,need-cap))).slice(0,5).map(x=>x.u.name);
      recs.push({lv:'warn',t:`נשארו ${remaining.length} נושאים ו־${cap} ערבי לימוד עד המבחן – יש פיגור. ההמלצה: להקדיש את סוף השבוע הקרוב (${fmtD(nextFri)}–${fmtD(addDays(nextFri,1))}) כולו להשלמות: ${names.join(', ')}. הלו"ז כבר עבר לקצב של 2 נושאים בערב.`});
    } else if(remaining.length && ratio>0.8){
      recs.push({lv:'info',t:`הקצב צפוף אבל אפשרי (${need} יחידות לימוד ב־${cap} משבצות). כדאי לא לדלג על ערבים.`});
    }
    if(ph.left<=14 && remaining.length){
      const nm=remaining.map(x=>x.u.name); recs.push({lv:'warn',t:`פחות משבועיים למבחן ועדיין ${nm.length} נושאים לא סומנו כנלמדו (${nm.slice(0,5).join(', ')}${nm.length>5?' ועוד':''}). מומלץ להקדיש סופ"ש שלם להשלמות ולעבור לתרגול שאלות ישיר ("תרגול לפי נושא") במקום קריאה מלאה.`});
    }
    if(weak.length && !pendingProps().length) recs.push({lv:'info',t:'נושאים חלשים לפי התרגול שלך (מתחת ל־65%): '+weak.map(i=>UMAP[i].name).join(', ')+'. אפשר לבקש מהמורה הערכה ותגבורים במסך "המורה".'});
    if(!remaining.length) recs.push({lv:'love',t:'כל הנושאים סומנו כנלמדו! מעכשיו הלו"ז מתמקד בחזרות, מבחנים מלאים ונושאים חלשים 💪'});
  } else if(ph.p===2){
    const e2=ph.exam; const pool=UNITS.filter(u=>!LIGHT[u.id]).map(u=>({id:u.id,a:unitAcc(u.id)})).sort((a,b)=>((a.a.acc??0.5)-(b.a.acc??0.5)));
    let i=0;
    for(let d=new Date(start); d<e2; d=addDays(d,1)){
      const dl=daysBetween(d,e2); const sl=daySlots(d); const items=[];
      if(sl.type==='off' && sl.blocked){ items.push({k:'rest',t:'🚫 לא פנויה – הלו"ז הותאם',m:''}); }
      else if(dl<=3){ items.push({k:'exam',t:'מבחן מלא (סימולציה)',m:''}); items.push({k:'weak',t:'תיקון טעויות ונושאים חלשים',m:''}); }
      else if(sl.type==='off'){ items.push({k:'rest',t:'יום חופש ♥',m:''}); }
      else if(sl.type==='sat'){ items.push({k:(dl<=21?'exam':'quiz'),t:dl<=21?'מבחן מלא שבועי':'מבחן רענון קצר',m:'וניתוח טעויות'}); addTeacherItems(d,items,sl); }
      else {
        const light = dl>21; // רענון קליל בהתחלה, מתגבר לקראת המבחן
        const u1=pool[i++%pool.length].id; items.push({k:'review',u:u1,t:'רענון: '+UMAP[u1].name,m:light?'20 דק׳ קריאה + 10 שאלות':'קריאה + 20 שאלות'});
        if(!light || sl.type==='fri' || sl.extraMin>=45){ const u2=pool[i++%pool.length].id; items.push({k:'review',u:u2,t:(sl.extraMin>=45?'⏱️ ':'')+'רענון: '+UMAP[u2].name,m:'קריאה + 15 שאלות'}); }
        if(sl.min>=300){ items.push({k:'quiz',t:'⏱️ מבחן רענון קצר (יש היום זמן נוסף)',m:'25 שאלות'}); }
        addTeacherItems(d,items,sl);
        items.push({k:'flash',t:'כרטיסיות "חזרה מרווחת" – מה שהגיע זמנו',m:'10 דק׳'});
      }
      days.push({d:dkey(d),dl,type:sl.type,items});
    }
    days.push({d:dkey(e2),dl:0,type:'exam',items:[{k:'bigexam',t:'🎖️ מבחן המקראות השני! בהצלחה ♥',m:''}]});
    recs.push({lv:'info',t:'שלב הרענון: עד המבחן ב־'+fmtD(e2)+' הלו"ז שומר על החומר חי – ערבים קצרים, חזרה מרווחת ומבחן בכל שבת. מ־3 שבועות לפני המבחן הקצב עולה.'});
    if(weak.length && !pendingProps().length) recs.push({lv:'warn',t:'נושאים שכדאי לחזק: '+weak.map(i=>UMAP[i].name).join(', ')+' – המורה יכולה להציע תגבורים.'});
  } else {
    recs.push({lv:'love',t:'סיימת את שני המבחנים! גאים בך ♥'});
  }
  const pp=pendingProps().length; if(pp) recs.unshift({lv:'love',t:`📋 למורה יש ${pp} המלצות לשינוי הלו"ז שמחכות לאישור שלך.`,go:'report'});
  const due=dueQs().length; if(due>=10) recs.push({lv:'info',t:`יש ${due} שאלות שהגיע הזמן לחזור עליהן (חזרה מרווחת). 10 דקות בכרטיסיות יספיקו.`});
  days.forEach(assignTimes);
  const ex=(S.extra||[]).filter(x=>x.date>=dkey(start)); const fx=S.settings.windows||[];
  if(ex.length||fx.length){ const parts=[]; if(fx.length) parts.push(fx.length+' חלונות קבועים'); if(ex.length) parts.push(ex.length+' זמנים חד-פעמיים'); recs.push({lv:'love',t:'⏱️ הלו"ז כולל את הזמן הנוסף שעדכנת ('+parts.join(', ')+').'}); }
  S.plan={gen:Date.now(), days, recs}; save();
  return S.plan;
}
function ensurePlan(){ if(!S.plan || S.plan.gen < lastBoundary()){ try{ maybeWeekly(); }catch(e){} buildPlan(); } return S.plan; }
function timesFor(type){
  if(type==='weekday') return ['19:00–19:15','19:15–20:30','20:45–21:45','21:45–22:30','22:30–23:00'];
  if(type==='fri') return ['10:00–11:15','11:30–12:30','12:45–14:00','14:00–14:30','14:30–15:00'];
  if(type==='sat') return ['18:00–19:15','19:30–20:30','20:45–21:30','21:30–22:00','22:00–22:15'];
  return ['','','','',''];
}
setInterval(()=>{ if(S.plan && S.plan.gen < lastBoundary()){ try{ if(maybeWeekly()) toast('📋 הדו"ח השבועי של המורה מוכן'); }catch(e){} buildPlan(); if(cur==='home'||cur==='plan') render(); toast('🗓️ הלו"ז עודכן לפי ההתקדמות שלך'); } }, 60000);

/* ---------- question selection ---------- */
function scoreForPick(q){
  const s=S.q[q.id]; let sc=Math.random();
  if(q.real) sc+=0.6;
  if(!s) sc+=0.5; else { if(s.d<=Date.now()) sc+=1; sc+= (1-(s.c/s.n)); }
  return sc;
}
function selectQs(units, n, opts={}){
  let pool=BANK.filter(q=>units.includes(q.t));
  if(opts.types) pool=pool.filter(q=>opts.types.includes(qtype(q)));
  return pool.map(q=>[scoreForPick(q),q]).sort((a,b)=>b[0]-a[0]).slice(0,n).map(x=>x[1]);
}
function qtype(q){ return q.order?'order':(q.opts?'mc':'open'); }

/* ---------- open answer similarity ---------- */
const PRE='והבלמשכ';
function toks(s){ const out=new Set(); (String(s).match(/[א-תA-Za-z0-9]+/g)||[]).forEach(w=>{ if(w.length<2) return; out.add(w); if(w.length>3 && PRE.includes(w[0])) out.add(w.slice(1)); }); return out; }
const STOP=new Set(['של','את','על','עם','הוא','היא','זה','או','גם','כי','לא','כל','מה','מי','אשר','בין','היה','היו','את','לפי']);
function similarity(ans, model){
  const a=toks(ans), m=[...toks(model)].filter(w=>!STOP.has(w));
  if(!m.length) return 0; let hit=0; m.forEach(w=>{ if(a.has(w)) hit++; });
  return hit/m.length;
}
function answerText(q){ if(q.opts) return q.ans.map(i=>q.opts[i]).join(' / '); if(q.order) return q.order.map((x,i)=>(i+1)+'. '+x).join('  '); return q.a; }

/* ---------- views ---------- */
let cur='home', curArg=null;
const TABS=[['home','🏠','היום'],['plan','🗓️','לו"ז'],['topics','🎯','נושאים'],['teacher','🎖️','המורה'],['more','⚙️','עוד']];
function nav(){ $('#nav').innerHTML=TABS.map(([k,i,l])=>`<button data-k="${k}" class="${cur===k?'on':''}"><span class="i">${i}</span>${l}</button>`).join(''); $('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.k)); }
function go(k,arg){ cur=k; curArg=arg; render(); window.scrollTo(0,0); }
function countdowns(){
  const now=new Date(); const e1=parseD(S.settings.exam1), e2=parseD(S.settings.exam2);
  const d1=daysBetween(now,e1), d2=daysBetween(now,e2);
  const pct=Math.round(100*doneCount()/UNITS.length);
  const lg=S.log[dkey(Date.now())]||{q:0,c:0}; const seen=Object.keys(S.q).length;
  $('#cds').innerHTML=`<div class="cd"><small>מבחן ראשון ${e1.getDate()}.${e1.getMonth()+1}</small><b>${d1>=0?d1:'✓'}</b> ${d1>=0?'ימים':''}</div><div class="cd"><small>מבחן שני ${e2.getDate()}.${e2.getMonth()+1}</small><b>${d2>=0?d2:'✓'}</b> ${d2>=0?'ימים':''}</div><div class="cd"><small>נושאים שנלמדו</small><b>${pct}%</b></div>`+
   `<div class="live"><span>היום: <b>${lg.q}</b> שאלות • <b>${lg.q?Math.round(100*lg.c/lg.q):0}%</b> הצלחה</span><span>מאגר: <b>${seen}</b>/${BANK.length} • <span id="saved" style="opacity:.55;transition:opacity .3s">${cloudLabel()}</span></span><div class="prog" style="height:6px;margin-top:5px;background:rgba(255,255,255,.25)"><i style="width:${Math.round(100*seen/BANK.length)}%"></i></div></div>`;
}
function render(){ nav(); countdowns(); const v=VIEWS[cur]||VIEWS.home; $('#app').innerHTML=''; v(curArg); }

const GREET=()=>{ const h=new Date().getHours(); return h<12?'בוקר טוב':h<17?'צהריים טובים':h<21?'ערב טוב':'לילה טוב'; };
const MOTTO=['חיילת חזקה, לב ענק ♥','צעד אחרי צעד – ככה כובשים מבחנים 🎖️','את מסוגלת לכל דבר ♥','משמעת היום = ביטחון מחר','אלופה. ממשיכים 💪','כל שאלה שתרגלת היא נקודה במבחן'];

function itemAction(it){
  if(it.k==='learn'||it.k==='review') return `<button class="btn sm ghost" data-go="unit:${it.u}">לחומר</button> <button class="btn sm" data-go="quiz:${it.u}">תרגול</button>`;
  if(it.k==='practice') return `<button class="btn sm" data-go="quiz:${it.u}">התחילי</button>`;
  if(it.k==='exam') return `<button class="btn sm olive" data-go="exam">למבחן</button>`;
  if(it.k==='quiz') return `<button class="btn sm" data-go="quizweek">התחילי</button>`;
  if(it.k==='flash') return `<button class="btn sm ghost" data-go="memory">משחק</button> <button class="btn sm ghost" data-go="flash">כרטיסיות</button>`;
  if(it.k==='weak') return `<button class="btn sm" data-go="mistakes">טעויות</button>`;
  if(it.k==='drill') return `<button class="btn sm" data-go="drill:${it.p}">התחילי</button>`;
  if(it.k==='extra') return `<button class="btn sm" data-go="quizsmart2">התחילי</button>`;
  return '';
}
function bindGo(root){
  root.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
    const [k,a]=b.dataset.go.split(':');
    if(k==='unit') go('unit',a);
    else if(k==='quiz') startQuiz({units:[a], n:15, title:'תרגול: '+UMAP[a].name});
    else if(k==='quizweek'){ const ids=UNITS.filter(u=>ust(u.id).st>0).map(u=>u.id); startQuiz({units:ids.length?ids:UNITS.map(u=>u.id), n:25, title:'מבחן תרגול קצר'}); }
    else if(k==='exam') startExam();
    else if(k==='memory') startMemory();
    else if(k==='flash') startFlash();
    else if(k==='mistakes') startMistakes();
    else if(k==='drill') startQuiz({pool:BANK.filter(q=>(QP[q.id]||[]).includes(a)), n:12, title:'תרגול ממוקד: '+PATN[a]});
    else if(k==='quizsmart2') startSmart();
    else if(k==='report') go('report');
    else if(k==='tellteacher') { go('teacher'); setTimeout(()=>{ const t=$('#tellbox'); if(t){ t.scrollIntoView({behavior:'smooth'}); t.focus(); } },100); }
    else go(k,a);
  });
}

const VIEWS={};
VIEWS.home=function(){
  const plan=ensurePlan(); const today=plan.days[0]; const app=$('#app');
  const lg=S.log[dkey(Date.now())]||{q:0,c:0};
  let h=`<div class="card"><h2>${GREET()} ${esc(S.settings.name)} <span class="heart">♥</span></h2><div class="muted">${MOTTO[new Date().getDate()%MOTTO.length]}</div>
  <div class="row" style="margin-top:10px"><span class="pill olive">היום: ${lg.q} שאלות</span><span class="pill rose">${lg.q?Math.round(100*lg.c/lg.q):0}% הצלחה</span><span class="pill">${doneCount()}/${UNITS.length} נושאים</span></div></div>`;
  h+=cloudPromptHTML();
  plan.recs.forEach(r=>h+=`<div class="alert ${r.lv}">${r.lv==='warn'?'⚠️ ':r.lv==='love'?'♥ ':'💡 '}${esc(r.t)}${r.go?` <button class="btn sm" data-go="${r.go}">לדו"ח המורה</button>`:''}</div>`);
  if(today){
    const isToday = today.d===dkey(Date.now());
    h+=`<div class="card"><h2>🗓️ ${isToday?'התוכנית להערב':'התוכנית למחר'} – ${fmtD(parseD(today.d))}</h2>`;
    h+=`<div class="muted">זמני לימוד: ${esc(winText(parseD(today.d)))}</div>
    <div class="row" style="margin:8px 0"><button class="btn sm olive" id="moreTime">⏱️ התפנה לי זמן</button><button class="btn sm ghost" id="noTime">🚫 לא יכולה ללמוד</button><button class="btn sm ghost" data-go="tellteacher">💬 ספרי למורה</button></div>`;
    if(today.warm) h+=`<div class="slot"><div class="tm">${today.warm}</div><div class="what">חימום – חזרה מרווחת<small>${dueQs().length} שאלות ממתינות לחזרה</small></div><div><button class="btn sm ghost" data-go="flash">כרטיסיות</button></div></div>`;
    today.items.forEach((it,i)=>{ h+=`<div class="slot"><div class="tm">${it.tm||''}</div><div class="what">${esc(it.t)}<small>${esc(it.m||'')}</small></div><div>${itemAction(it)}</div></div>`; });
    h+=`</div>`;
  }
  h+=`<div class="card"><h2>🎖️ קיצורי דרך</h2><div class="grid2">
   <div class="tile" data-go="quizsmart"><span class="em">🧠</span><b>תרגול חכם</b><small>שאלות לפי מה שהכי צריך עכשיו</small></div>
   <div class="tile" data-go="exam"><span class="em">📝</span><b>מבחן מלא</b><small>${examSize().n} שאלות, ${examSize().min} דק׳</small></div>
   <div class="tile" data-go="memory"><span class="em">🃏</span><b>משחק זיכרון</b><small>מצאי את הזוגות</small></div>
   <div class="tile" data-go="flash"><span class="em">⚡</span><b>כרטיסיות</b><small>חזרה מרווחת</small></div></div></div>`;
  h+=`<div class="muted center">הלו"ז מתעדכן אוטומטית כל יום ב־23:00 לפי ההתקדמות. עודכן לאחרונה: ${new Date(plan.gen).toLocaleString('he-IL',{weekday:'short',hour:'2-digit',minute:'2-digit'})}</div>`;
  app.innerHTML=h; bindGo(app); bindCloud(app);
  app.querySelectorAll('[data-go="quizsmart"]').forEach(b=>b.onclick=()=>startSmart());
  const mt=$('#moreTime'); if(mt) mt.onclick=()=>openTimeForm({mode:'once'});
  const nt=$('#noTime'); if(nt) nt.onclick=()=>openBlockForm({});
};
VIEWS.plan=function(){
  const plan=ensurePlan(); const app=$('#app'); const todayK=dkey(Date.now());
  let h=`<div class="card"><h2>🗓️ הלו"ז המלא</h2><div class="muted">נבנה מחדש כל לילה ב־23:00 לפי מה שסימנת ולפי התוצאות בתרגולים, ומיד כשמוסיפים זמן. ימי א׳–ה׳: 19:00–23:00. ${S.settings.fri?'שישי: 10:00–15:00. ':''}${S.settings.sat?'שבת: 18:00–22:00. ':''}${(S.settings.windows||[]).length?'+ חלונות קבועים שהוספת.':''}</div>
  <div class="row" style="margin-top:8px"><button class="btn sm ghost" id="rebuild">עדכני עכשיו</button><button class="btn sm olive" id="moreTime">⏱️ התפנה לי זמן</button><button class="btn sm ghost" id="noTime">🚫 לא יכולה ללמוד</button><button class="btn sm ghost" data-go="tellteacher">💬 חלון קבוע חדש</button></div></div>`;
  h+=cloudPromptHTML();
  plan.recs.forEach(r=>h+=`<div class="alert ${r.lv}">${esc(r.t)}</div>`);
  plan.days.forEach(d=>{
    const cls = d.type==='exam'?'exam':(d.d===todayK?'today':'');
    const wt=d.type!=='exam'?winText(parseD(d.d)):'';
    h+=`<div class="day ${cls}"><h4><span>${fmtD(parseD(d.d))}</span><span class="muted">${d.dl>0?d.dl+' ימים למבחן':''}</span></h4>${wt?`<div class="muted" style="font-size:12px">${esc(wt)}</div>`:''}<ul>${d.items.map(it=>`<li>${it.tm?`<b style="color:var(--olive)">${it.tm}</b> `:''}${esc(it.t)}</li>`).join('')}</ul></div>`;
  });
  app.innerHTML=h; bindGo(app); $('#rebuild').onclick=()=>{ buildPlan(); render(); toast('הלו"ז עודכן'); };
  $('#moreTime').onclick=()=>openTimeForm({mode:'once'}); $('#noTime').onclick=()=>openBlockForm({});
};
VIEWS.topics=function(){
  const app=$('#app'); let h=`<div class="card"><h2>🎯 סימנון נושאים</h2><div class="muted">סמני לכל נושא: לא התחלתי / בלמידה / נלמד ✓. הלו"ז נבנה מחדש לפי הסימונים.</div>
  <div class="prog" style="margin-top:10px"><i style="width:${Math.round(100*doneCount()/UNITS.length)}%"></i></div></div>`;
  let lastGate='';
  UNITS.forEach(u=>{
    if(u.gate!==lastGate){ if(lastGate) h+='</div>'; h+=`<div class="card"><h3>${esc(u.gate==='צבאי'?'נושאים צבאיים':'מקראות ישראל – '+u.gate)}</h3>`; lastGate=u.gate; }
    const s=ust(u.id).st, a=unitAcc(u.id);
    h+=`<div class="unit"><div class="nm" data-u="${u.id}">${esc(u.name)}<small>${(unitQs[u.id]||[]).length} שאלות במאגר${a.n?` • ${Math.round(a.acc*100)}% הצלחה (${a.n})`:''}</small></div>
    <div class="seg" data-s="${u.id}"><button data-v="0" class="${s===0?'on0':''}">טרם</button><button data-v="1" class="${s===1?'on1':''}">בלמידה</button><button data-v="2" class="${s===2?'on2':''}">נלמד ✓</button></div></div>`;
  });
  h+='</div>';
  app.innerHTML=h;
  app.querySelectorAll('.nm').forEach(e=>e.onclick=()=>go('unit',e.dataset.u));
  app.querySelectorAll('.seg').forEach(seg=>seg.querySelectorAll('button').forEach(b=>b.onclick=()=>{ const u=ust(seg.dataset.s); u.st=+b.dataset.v; u.at=Date.now(); save(); buildPlan(); render(); if(u.st===2) toast('כל הכבוד! 🎖️'); }));
};
/* קישור לקובץ ה-PDF המקורי שבו נמצא החומר של כל נושא: [קובץ, שם, עמוד ראשון, עמוד אחרון] */
const MS='mikraot-summary.pdf', MSN='סיכום מקראות ישראל – 7 שערים';
const SRC={s1a:[MS,MSN,1,4],s1b:[MS,MSN,4,5],s2a:[MS,MSN,6,8],s2b:[MS,MSN,8,11],s2c:[MS,MSN,12,15],s3a:[MS,MSN,15,18],s3b:[MS,MSN,18,20],
  s4a:[MS,MSN,21,23],s4b:[MS,MSN,23,26],s5a:[MS,MSN,27,28],s5b:[MS,MSN,28,31],s6a:[MS,MSN,32,36],s6b:[MS,MSN,36,39],s6c:[MS,MSN,40,46],
  s6d:[MS,MSN,46,47],s7a:[MS,MSN,48,51],s7b:[MS,MSN,51,54],s7c:[MS,MSN,54,57],
  weapon:['weapon-m16.pdf','נשק M16 ועקרונות הקליעה',1,10],firstaid:['first-aid.pdf','עזרה ראשונה',1,3],topo:['topography.pdf','טופוגרפיה וניווט',1,2],tahkir:['tahkir.pdf','מבנה דו"ח תחקיר',1,2]};
function srcHTML(id){
  const x=SRC[id]; if(!x) return ''; const [f,nm,a,b]=x; const pages=a===b?`עמוד ${a}`:`עמודים ${a}–${b}`;
  return `<div class="srcbox"><div><b>📄 החומר בקובץ המקורי</b><small>${esc(nm)} • ${pages}</small></div><a class="btn sm olive" href="src/${f}#page=${a}" target="_blank" rel="noopener">פתיחת ה-PDF</a></div>`+
    (a>1?`<div class="muted" style="font-size:.8rem;margin-top:4px">אם הקובץ נפתח בעמוד הראשון, דפדפי לעמוד ${a}.</div>`:'');
}
VIEWS.unit=function(id){
  const u=UMAP[id]; const app=$('#app'); const s=ust(id).st;
  app.innerHTML=`<div class="card"><div class="top"><span>${esc(u.gate)}</span><button class="btn sm ghost" id="back">חזרה</button></div><h2>${esc(u.name)}</h2>
  <div class="row"><button class="btn sm" id="pr">תרגול 15 שאלות</button><button class="btn sm ghost" id="fl">כרטיסיות לנושא</button><button class="btn sm olive" id="mk">${s===2?'סומן כנלמד ✓':'סמני כנלמד'}</button></div>
  ${srcHTML(id)}</div>
  <div class="card"><div class="material">${esc(u.text)}</div></div>`;
  $('#back').onclick=()=>go('topics');
  $('#pr').onclick=()=>startQuiz({units:[id],n:15,title:'תרגול: '+u.name});
  $('#fl').onclick=()=>startFlash([id]);
  $('#mk').onclick=()=>{ ust(id).st=2; save(); buildPlan(); toast('כל הכבוד! 🎖️'); go('unit',id); };
  if(s===0){ ust(id).st=1; save(); }
};
VIEWS.teacher=function(){
  const app=$('#app'); const es=examSize();
  const tdy=daySlots(new Date()); const leftMin=minutesLeftToday();
  let h=`<div class="card"><h2>🎖️ המורה של נועה</h2><div class="muted">כל השאלות מבוססות על חומרי המקראות ועל שאלות אמיתיות ממבחנים. המורה בוחרת שאלות לפי מה שהכי צריך תרגול, ואחרי כל טעות מראה את התשובה ואת המקור מהחומר.</div>
  <div class="alert love" style="margin-top:10px">${teacherAdvice(tdy,leftMin)}</div></div>
  <div class="grid2">
   <div class="tile" id="t1"><span class="em">🧠</span><b>תרגול חכם</b><small>15 שאלות: חלשות, שהגיע זמנן ואמיתיות</small></div>
   <div class="tile" id="t2"><span class="em">📝</span><b>${es.label}</b><small>${es.n} שאלות • ${es.min} דק׳ • הגשה וציון</small></div>
   <div class="tile" id="t3"><span class="em">🃏</span><b>משחק זיכרון</b><small>הפכי קלפים ומצאי זוגות שאלה-תשובה</small></div>
   <div class="tile" id="t4"><span class="em">⚡</span><b>כרטיסיות</b><small>חזרה מרווחת (${dueQs().length} ממתינות)</small></div>
   <div class="tile" id="t5"><span class="em">⭐</span><b>שאלות אמיתיות</b><small>מתוך מבחנים שנשאלו בפועל</small></div>
   <div class="tile" id="t6"><span class="em">🔁</span><b>הטעויות שלי</b><small>שאלות שטעית בהן לאחרונה</small></div>
  </div>
  <div class="card"><h3>תרגול לפי נושא</h3><select id="tsel">${UNITS.map(u=>`<option value="${u.id}">${esc(u.gate+' – '+u.name)}</option>`).join('')}</select>
  <div class="row" style="margin-top:8px"><button class="btn sm" id="tgo">תרגול</button><button class="btn sm ghost" id="tmem">זיכרון</button><button class="btn sm ghost" id="topen">שאלות פתוחות</button></div></div>`;
  const lastRep=(S.reports||[]).slice(-1)[0]; const pp=pendingProps().length;
  h+=`<div class="card"><h3>📋 הערכת המורה</h3><div class="muted">המורה עוקבת אחרי כל תשובה, מחשבת רמת שליטה לכל נושא ומזהה דפוסי טעויות. פעם בשבוע מתקבל דו"ח עם המלצות לשינוי הלו"ז, וכל המלצה נכנסת רק אם תאשרי אותה.</div>
   <div class="row" style="margin-top:8px">${lastRep?`<button class="btn sm${pp?'':' ghost'}" id="openRep">לדו"ח האחרון${pp?` (${pp} ממתינות)`:''}</button>`:''}<button class="btn sm ghost" id="newRep">הערכה עכשיו</button></div>
   <div class="muted" style="margin-top:6px">${lastRep?'דו"ח אחרון: '+new Date(lastRep.date).toLocaleDateString('he-IL'):'הדו"ח השבועי הראשון ייווצר אחרי 20 תשובות.'}</div>
   <details style="margin-top:8px"><summary>רמת השליטה שלך לפי נושא</summary>${assessmentHTML()}</details></div>`;
  h+=`<div class="card" id="tellcard"><h3>💬 ספרי למורה על שינוי בזמנים</h3><div class="muted">למשל: "כל יום שלישי אני פנויה מ־16:00 עד 18:00", "היום התפנה לי מ־14 עד 17", "מחר יש לי 3 שעות מ־10", "בוטל החלון של שלישי". המורה תעדכן את הלו"ז, את שעות הערב ואת אורך התרגולים.</div>
   <textarea id="tellbox" placeholder="כתבי למורה..." style="margin-top:8px;min-height:60px"></textarea>
   <div class="row" style="margin-top:6px"><button class="btn sm" id="tellgo">שליחה למורה</button><button class="btn sm ghost" id="tellform">בחירה ידנית</button></div><div id="tellres"></div>
   ${windowsList()}</div>`;
  if(S.exams.length){
    h+=`<div class="card"><h3>היסטוריית מבחנים</h3>${S.exams.slice(-8).reverse().map(e=>`<div class="bar"><span class="l">${new Date(e.date).toLocaleDateString('he-IL')} • ${e.n} שאלות</span><span class="p"><span class="prog"><i style="width:${e.score}%"></i></span></span><b>${e.score}</b></div>`).join('')}</div>`;
  }
  app.innerHTML=h;
  $('#tellgo').onclick=()=>{ const r=parseTell($('#tellbox').value); if(!r){ $('#tellres').innerHTML='<div class="alert warn">לא הצלחתי להבין את הזמנים 🙈 נסי למשל: "כל שלישי מ־16:00 עד 18:00" או לחצי על "בחירה ידנית".</div>'; return; } if(r.remove){ removeFixedByDays(r.d); return; } if(r.mode==='block'){ openBlockForm(r); return; } openTimeForm(r); };
  $('#tellform').onclick=()=>openTimeForm({mode:'fixed'});
  const orp=$('#openRep'); if(orp) orp.onclick=()=>go('report',lastRep.id);
  $('#newRep').onclick=()=>{ if(totalAnswers()<10){ toast('צריך לפחות 10 תשובות כדי שהמורה תוכל להעריך'); return; } const r=generateReport(true); go('report',r.id); };
  bindWinList($('#app'));
  $('#t1').onclick=()=>startSmart(); $('#t2').onclick=()=>startExam(); $('#t3').onclick=()=>startMemory(); $('#t4').onclick=()=>startFlash(); $('#t5').onclick=()=>startQuiz({pool:BANK.filter(q=>q.real), n:20, title:'שאלות אמיתיות ממבחנים'}); $('#t6').onclick=()=>startMistakes();
  $('#tgo').onclick=()=>{ const id=$('#tsel').value; startQuiz({units:[id],n:15,title:'תרגול: '+UMAP[id].name}); };
  $('#tmem').onclick=()=>startMemory([$('#tsel').value]);
  $('#topen').onclick=()=>{ const id=$('#tsel').value; startQuiz({units:[id],n:10,types:['open'],title:'שאלות פתוחות: '+UMAP[id].name}); };
};
VIEWS.more=function(){
  const app=$('#app'); const st=S.settings;
  const total=Object.values(S.q).reduce((s,x)=>s+x.n,0), corr=Object.values(S.q).reduce((s,x)=>s+x.c,0);
  app.innerHTML=`${cloudCardHTML()}<div class="card"><h2>📊 ההתקדמות שלי</h2>
   <div class="row"><span class="pill olive">${total} תשובות</span><span class="pill rose">${total?Math.round(100*corr/total):0}% הצלחה</span><span class="pill">${Object.keys(S.q).length}/${BANK.length} שאלות נראו</span><span class="pill">${S.exams.length} מבחנים</span></div>
   <h3>הצלחה לפי נושא</h3>${UNITS.map(u=>{const a=unitAcc(u.id);return `<div class="bar"><span class="l">${esc(u.name)}</span><span class="p"><span class="prog"><i style="width:${a.n?Math.round(a.acc*100):0}%"></i></span></span><span>${a.n?Math.round(a.acc*100)+'%':'–'}</span></div>`;}).join('')}</div>
  <div class="card">${CL.user?'<h3>🗂️ גיבוי ידני בקוד (לא חובה)</h3><div class="muted">הסנכרון בענן פעיל, אז אין צורך בזה. הקוד שימושי רק כגיבוי נוסף.</div>':'<h2>📱 סנכרון בקוד</h2><div class="muted">ההתקדמות נשמרת בכל מכשיר. כדי להעביר ידנית: במכשיר אחד לחצי "העתיקי קוד", ובמכשיר השני הדביקי ולחצי "טעני".</div>'}
   <div class="row" style="margin-top:8px"><button class="btn sm" id="exp">העתיקי קוד</button><button class="btn sm ghost" id="dl">שמירה כקובץ</button></div>
   <textarea id="code" placeholder="הדביקי כאן קוד סנכרון..." style="margin-top:8px"></textarea>
   <div class="row" style="margin-top:6px"><button class="btn sm olive" id="imp">טעני את הקוד</button></div></div>
  <div class="card"><h2>⚙️ הגדרות</h2>
   <label>שם<input type="text" id="nm" value="${esc(st.name)}"></label>
   <div class="grid2" style="margin-top:8px"><label>מבחן ראשון<input type="date" id="e1" value="${st.exam1}"></label><label>מבחן שני<input type="date" id="e2" value="${st.exam2}"></label></div>
   <div style="margin-top:8px"><label><input type="checkbox" id="fri" ${st.fri?'checked':''}> לומדת בשישי (10:00–15:00)</label><br><label><input type="checkbox" id="sat" ${st.sat?'checked':''}> לומדת בשבת בערב (18:00–22:00)</label></div>
   <div class="row" style="margin-top:10px"><button class="btn sm" id="sv">שמירה</button><button class="btn sm ghost" id="rst">איפוס כל ההתקדמות</button></div></div>
  <div class="muted center">נבנה באהבה ♥ למען נועה</div>`;
  bindCloud(app);
  $('#sv').onclick=()=>{ st.name=$('#nm').value||'נועה'; st.exam1=$('#e1').value||st.exam1; st.exam2=$('#e2').value||st.exam2; st.fri=$('#fri').checked; st.sat=$('#sat').checked; save(); buildPlan(); render(); toast('נשמר והלו"ז עודכן'); };
  $('#rst').onclick=()=>{ if(prompt('לאיפוס מלא הקלידי: איפוס')==='איפוס'){ S=defState(); S.resetAt=Date.now(); save(); render(); } };
  const code=()=>btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  $('#exp').onclick=async()=>{ const c=code(); $('#code').value=c; try{ await navigator.clipboard.writeText(c); toast('הקוד הועתק – הדביקי במכשיר השני'); }catch(e){ $('#code').select(); toast('סמני והעתיקי את הקוד'); } };
  $('#dl').onclick=()=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([code()],{type:'text/plain'})); a.download='noa-mikraot-backup.txt'; a.click(); };
  $('#imp').onclick=()=>{ try{ const o=JSON.parse(decodeURIComponent(escape(atob($('#code').value.trim())))); if(!o.settings) throw 0; S=Object.assign(defState(),o); save(); buildPlan(); render(); toast('ההתקדמות נטענה ✓'); }catch(e){ toast('הקוד לא תקין'); } };
};

/* ---------- הערכה פנימית של המורה: רמת שליטה, דפוסי טעויות והמלצות באישור ---------- */
const PATN={year:'תאריכים ושנים',who:'אישים ("מי...")',neg:'שאלות שלילה ("לא/אינו")',multi:'שאלות עם כמה תשובות נכונות',order:'שאלות סידור שלבים',open:'שאלות פתוחות',num:'מספרים וכמויות ("כמה")',def:'מושגים והגדרות'};
const PTIP={
  year:'בני ציר זמן קצר לכל שער (5–6 תאריכי מפתח) וחזרי עליו בקול. שימי לב במיוחד לשנים קרובות – שם רוב הבלבולים.',
  who:'חברי כל אישיות לאירוע אחד בולט ("לוי אשכול – ששת הימים"). הכרטיסיות עובדות מצוין לזה.',
  neg:'בשאלת "לא/אינו" מחפשים את היוצאת דופן. קראי את השאלה פעמיים וסמני לעצמך את המילה "לא" לפני שאת עונה.',
  multi:'בשאלות "בחרי 2" בדקי כל תשובה בנפרד: נכון או לא נכון. אל תסתפקי בתשובה הראשונה שנראית טובה.',
  order:'דמייני את התהליך בפועל, צעד אחרי צעד, ואמרי אותו בקול. הסדר הנכון נבנה מהשלב הראשון.',
  open:'בשאלה פתוחה כתבי 2–3 מילות מפתח: מי, מה ומתי. הבדיקה מחפשת את המושגים, לא ניסוח יפה.',
  num:'מספרים נזכרים טוב יותר בקבוצות. חברי כל מספר לסיפור קצר ("49 ימים = 7 שבועות של ספירת העומר").',
  def:'לכל מושג: הגדרה במשפט אחד ודוגמה אחת. נסי להסביר אותו למישהו אחר.'
};
function patterns(q){
  const P=[]; const qq=q.q||''; const ans=q.opts?q.ans.map(i=>q.opts[i]).join(' '):(q.a||'');
  if(q.order) P.push('order'); else if(!q.opts) P.push('open');
  if(q.opts && q.ans.length>1) P.push('multi');
  if(/באיז[והה] שנה|באילו שנים|מתי|תאריך|בשנת/.test(qq) || /\b(1[5-9]\d\d|20\d\d)\b/.test(ans)) P.push('year');
  if(/(^|\s)(מי|ע"י מי|על ידי מי)\s/.test(qq)) P.push('who');
  if(/(^|\s)(לא|אינו|אינה|איננו|אינם|אין|איננה)\s/.test(qq)) P.push('neg');
  if(/(^|\s)כמה\s/.test(qq)) P.push('num');
  if(/^(מהו|מהי|מהם|מהן|מה פירוש|מה משמעות|מה היה|מה הייתה)\s/.test(qq) && !P.includes('year')) P.push('def');
  return P;
}
const QP={}; BANK.forEach(q=>QP[q.id]=patterns(q));
function mastery(id){
  const h=(S.uh&&S.uh[id])||[]; const qs=unitQs[id]||[];
  if(h.length<5) return {m:null,n:h.length};
  let w=0,sw=0; h.forEach((r,i)=>{ const wt=1+i/h.length; w+=wt*r; sw+=wt; });
  const recent=w/sw;
  const seen=qs.filter(q=>S.q[q.id]); const cov=Math.min(1,seen.length/Math.max(10,qs.length*0.5));
  const box=seen.length?seen.reduce((s,q)=>s+(S.q[q.id].b||0),0)/seen.length/5:0;
  return {m:Math.round(100*(0.7*recent+0.15*cov+0.15*box)), n:h.length, recent:Math.round(recent*100)};
}
const LEVEL=m=>m==null?['לא נבדק','']:m>=80?['חזק 💪','ok']:m>=60?['בינוני','']:['דורש חיזוק','bad'];
function patternStats(sinceMs){
  const st={}; let N=0,C=0;
  Object.entries(S.q).forEach(([id,s])=>{ if(sinceMs && (s.l||0)<sinceMs) return; N+=s.n; C+=s.c; (QP[id]||[]).forEach(p=>{ st[p]=st[p]||{n:0,c:0}; st[p].n+=s.n; st[p].c+=s.c; }); });
  const overall=N?C/N:0;
  const list=Object.entries(st).map(([p,v])=>({p,n:v.n,acc:v.c/v.n})).filter(x=>x.n>=5);
  const weak=list.filter(x=>x.acc<0.6 || x.acc<overall-0.12).sort((a,b)=>a.acc-b.acc);
  return {overall,N,list,weak};
}
function yearConfusions(){
  let n=0; Object.entries(S.q).forEach(([id,s])=>{ if(!s.w) return; const q=BANK[id]; if(!q||!q.opts) return; const cy=(q.opts[q.ans[0]]||'').match(/\b(1[5-9]\d\d|20\d\d)\b/); const wy=String(s.w).match(/\b(1[5-9]\d\d|20\d\d)\b/); if(cy&&wy&&Math.abs(+cy[1]-+wy[1])<=5&&cy[1]!==wy[1]) n++; });
  return n;
}
function totalAnswers(){ return Object.values(S.q).reduce((s,x)=>s+x.n,0); }
function nextFri(){ let d=startOf(new Date()); while(d.getDay()!==5) d=addDays(d,1); return d; }
function makeProps(src){
  const props=[]; const id=()=>Date.now()+Math.floor(Math.random()*1e6);
  const ms=UNITS.map(u=>({u:u.id,...mastery(u.id),st:ust(u.id).st}));
  const tested=ms.filter(x=>x.m!=null).sort((a,b)=>a.m-b.m);
  const rel=tested.filter(x=>x.st===2 && x.m<45).slice(0,2);
  rel.forEach(x=>props.push({id:id(),type:'relearn',u:x.u,text:`להחזיר את "${UMAP[x.u].name}" ל"בלמידה" וללמוד אותו מחדש`,why:`הנושא סומן כנלמד, אבל רמת השליטה ${x.m}/100 – החומר עוד לא ישב`}));
  tested.filter(x=>x.m<60 && !rel.includes(x)).slice(0,3).forEach(x=>props.push({id:id(),type:'boost',u:x.u,n:2,text:`תגבור "${UMAP[x.u].name}": 2 מפגשי חיזוק בשבוע הקרוב`,why:`רמת שליטה ${x.m}/100 (${x.recent}% הצלחה בתשובות האחרונות)`}));
  ms.filter(x=>x.st===2 && x.m==null).slice(0,2).forEach(x=>props.push({id:id(),type:'boost',u:x.u,n:1,text:`בדיקת ידע ב"${UMAP[x.u].name}": מפגש תרגול אחד`,why:'סומן כנלמד אבל עוד לא תרגלת בו מספיק שאלות'}));
  const ps=patternStats(src==='weekly'?Date.now()-7*DAY:0);
  ps.weak.slice(0,2).forEach(x=>props.push({id:id(),type:'drill',p:x.p,n:2,text:`2 תרגולים ממוקדים על ${PATN[x.p]}`,why:`${Math.round(x.acc*100)}% הצלחה בסוג הזה (לעומת ${Math.round(ps.overall*100)}% בממוצע)`}));
  tested.filter(x=>x.m>=88 && !(S.light||{})[x.u]).slice(0,2).forEach(x=>props.push({id:id(),type:'light',u:x.u,text:`להפחית חזרות על "${UMAP[x.u].name}"`,why:`את שולטת בזה (${x.m}/100). הזמן יעבור לנושאים חלשים יותר`}));
  const ph=phase(); const avg=tested.length?tested.reduce((s,x)=>s+x.m,0)/tested.length:null;
  if(ph.p<3 && ph.left<=21 && ((avg!=null && avg<70) || ms.filter(x=>x.st<2).length>3)){ props.push({id:id(),type:'weekend',text:`להקדיש את סוף השבוע הקרוב (${fmtD(nextFri())}–${fmtD(addDays(nextFri(),1))}) לתגבורים בנושאים החלשים`,why:`נשארו ${ph.left} ימים למבחן${avg!=null?' וממוצע השליטה '+Math.round(avg)+'/100':''}`}); }
  return props.map(p=>({...p,status:'pending',src,date:Date.now()}));
}
function generateReport(manual){
  const ms=UNITS.map(u=>({u:u.id,...mastery(u.id)}));
  const tested=ms.filter(x=>x.m!=null);
  const strong=tested.filter(x=>x.m>=80).sort((a,b)=>b.m-a.m).map(x=>x.u);
  const weakU=tested.filter(x=>x.m<60).sort((a,b)=>a.m-b.m).map(x=>x.u);
  const ps=patternStats(Date.now()-7*DAY); const psAll=patternStats(0);
  const wk=Object.entries(S.log).filter(([k])=>parseD(k)>=addDays(startOf(new Date()),-7)).reduce((s,[,v])=>({q:s.q+(v.q||0),c:s.c+(v.c||0)}),{q:0,c:0});
  const prev=(S.reports||[]).filter(r=>r.kind==='weekly').slice(-1)[0];
  const props=makeProps('weekly');
  const rep={id:Date.now()*1000+Math.floor(Math.random()*1000),kind:manual?'manual':'weekly',date:Date.now(),wk,acc:wk.q?Math.round(100*wk.c/wk.q):null,prevAcc:prev?prev.acc:null,strong,weakU,patterns:(ps.weak.length?ps:psAll).weak.map(x=>({p:x.p,acc:Math.round(x.acc*100),n:x.n})),overall:Math.round(100*(ps.N?ps.overall:psAll.overall)),yc:yearConfusions(),props:props.map(p=>p.id)};
  S.props=(S.props||[]).filter(p=>p.status!=='pending'||p.src!=='weekly').concat(props);
  S.reports=(S.reports||[]).concat([rep]); save(); buildPlan();
  return rep;
}
function maybeWeekly(){
  const last=(S.reports||[]).filter(r=>r.kind==='weekly').slice(-1)[0];
  if(totalAnswers()<20) return false;
  if(last && Date.now()-last.date<7*DAY) return false;
  generateReport(false); return true;
}
function applyProp(p){
  const until=dkey(addDays(new Date(),7));
  if(p.type==='boost'){ S.boost=(S.boost||[]).concat([{u:p.u,n:p.n,until}]); }
  else if(p.type==='drill'){ S.drills=(S.drills||[]).concat([{p:p.p,n:p.n,until}]); }
  else if(p.type==='relearn'){ ust(p.u).st=1; }
  else if(p.type==='light'){ S.light=S.light||{}; S.light[p.u]=1; }
  else if(p.type==='weekend'){
    const fr=nextFri(); const sa=addDays(fr,1); S.wkboost=dkey(sa);
    // אם סוף השבוע לא מוגדר כזמן לימוד – פותחים בו חלונות חד-פעמיים לתגבור
    const add=[]; if(!windowsFor(fr).length) add.push({id:Date.now()+1,date:dkey(fr),f:'10:00',t:'15:00',wk:1});
    if(!windowsFor(sa).length) add.push({id:Date.now()+2,date:dkey(sa),f:'18:00',t:'22:00',wk:1});
    S.extra=(S.extra||[]).concat(add);
  }
}
function decideProp(id,yes){
  const p=(S.props||[]).find(x=>x.id==id); if(!p||p.status!=='pending') return;
  p.status=yes?'yes':'no'; if(yes) applyProp(p); save(); buildPlan();
}
function pendingProps(){ return (S.props||[]).filter(p=>p.status==='pending'); }
function propHTML(p){
  const st=p.status==='yes'?'<span class="pill ok">אושר ✓ נכנס ללו"ז</span>':p.status==='no'?'<span class="pill">לא עכשיו</span>':`<button class="btn sm olive" data-yes="${p.id}">מסכימה ✓</button><button class="btn sm ghost" data-no="${p.id}">לא עכשיו</button>`;
  return `<div class="prop"><div><b>${esc(p.text)}</b><small>למה? ${esc(p.why||'')}</small></div><div class="row">${st}</div></div>`;
}
function bindProps(root,after){
  root.querySelectorAll('[data-yes]').forEach(b=>b.onclick=()=>{ decideProp(b.dataset.yes,true); toast('אושר – הלו"ז עודכן ✓'); after(); });
  root.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>{ decideProp(b.dataset.no,false); toast('בסדר, לא משנים'); after(); });
  const all=root.querySelector('[data-allyes]'); if(all) all.onclick=()=>{ pendingProps().forEach(p=>{ p.status='yes'; applyProp(p); }); save(); buildPlan(); toast('כל ההמלצות אושרו – הלו"ז עודכן ✓'); after(); };
}
function assessmentHTML(){
  const ms=UNITS.map(u=>({u,...mastery(u.id)}));
  const groups=[['דורש חיזוק',x=>x.m!=null&&x.m<60],['בינוני',x=>x.m!=null&&x.m>=60&&x.m<80],['חזק 💪',x=>x.m!=null&&x.m>=80],['עוד לא נבדק',x=>x.m==null]];
  return groups.map(([g,f])=>{ const L=ms.filter(f); if(!L.length) return ''; return `<h3>${g} (${L.length})</h3>`+L.map(x=>`<div class="bar"><span class="l">${esc(x.u.name)}</span><span class="p"><span class="prog"><i style="width:${x.m||0}%;${x.m!=null&&x.m<60?'background:linear-gradient(90deg,#e9a0a8,#c8414b)':''}"></i></span></span><span>${x.m==null?(x.n?x.n+'/5':'–'):x.m}</span></div>`).join(''); }).join('');
}
VIEWS.report=function(rid){
  const rep=(S.reports||[]).find(r=>r.id==rid) || (S.reports||[]).slice(-1)[0];
  const app=$('#app');
  if(!rep){ app.innerHTML=`<div class="card"><h2>📋 דו"ח המורה</h2><div class="muted">עוד אין דו"ח. הדו"ח הראשון נוצר אחרי 20 תשובות, ומשם פעם בשבוע.</div></div>`; return; }
  const props=(S.props||[]).filter(p=>rep.props.includes(p.id));
  const trend = rep.prevAcc!=null && rep.acc!=null ? (rep.acc>rep.prevAcc?` (עלייה מ־${rep.prevAcc}% בשבוע שעבר 📈)`:rep.acc<rep.prevAcc?` (בשבוע שעבר ${rep.prevAcc}%)`:''):'';
  let h=`<div class="card"><div class="top"><span>${rep.kind==='weekly'?'דו"ח שבועי':'הערכה'} • ${new Date(rep.date).toLocaleDateString('he-IL')}</span><button class="btn sm ghost" id="back">חזרה</button></div>
   <h2>📋 מה המורה רואה</h2>
   <div class="row"><span class="pill olive">${rep.wk.q} תשובות השבוע</span>${rep.acc!=null?`<span class="pill rose">${rep.acc}% הצלחה${esc(trend)}</span>`:''}</div>
   ${rep.strong.length?`<h3>💪 מה את כבר יודעת טוב</h3><div>${rep.strong.slice(0,6).map(u=>`<span class="pill ok">${esc(UMAP[u].name)}</span>`).join('')}</div>`:''}
   ${rep.weakU.length?`<h3>🎯 איפה הכי כדאי להשקיע</h3><div>${rep.weakU.slice(0,6).map(u=>`<span class="pill bad">${esc(UMAP[u].name)}</span>`).join('')}</div>`:''}
  </div>`;
  if(rep.patterns.length||rep.yc){
    h+=`<div class="card"><h2>🔍 דפוסי הטעויות שלך</h2>`;
    rep.patterns.forEach(x=>{ h+=`<div class="alert warn"><b>${esc(PATN[x.p])}: ${x.acc}% הצלחה</b> (ממוצע ${rep.overall}%)<br>💡 ${esc(PTIP[x.p])}</div>`; });
    if(rep.yc>=2) h+=`<div class="alert warn"><b>בלבול בין שנים קרובות (${rep.yc} פעמים)</b><br>💡 כשיש כמה שנים קרובות באופציות, חפשי עוגן: מה קרה לפני ומה אחרי.</div>`;
    h+=`</div>`;
  } else h+=`<div class="card"><h2>🔍 דפוסי טעויות</h2><div class="muted">לא זוהה דפוס בולט – הטעויות מפוזרות. ממשיכים כך!</div></div>`;
  h+=`<div class="card"><h2>🗓️ ההמלצות שלי לשינוי הלו"ז</h2><div class="muted">שום דבר לא משתנה בלי האישור שלך. מה שתאשרי ייכנס ללו"ז מיד.</div>${props.length?props.map(propHTML).join(''):'<div class="muted" style="margin-top:8px">אין המלצות לשינוי השבוע – הלו"ז הנוכחי מתאים 🎖️</div>'}
   ${props.some(p=>p.status==='pending')?'<div class="row" style="margin-top:10px"><button class="btn" data-allyes="1">אישור כל ההמלצות</button></div>':''}</div>`;
  h+=`<div class="card"><h2>📊 רמת השליטה לפי נושא</h2><div class="muted">ציון 0–100 שהמורה מחשבת מהתשובות שלך: התשובות האחרונות שוקלות יותר, ונלקחים בחשבון גם כיסוי השאלות והחזרה המרווחת.</div>${assessmentHTML()}</div>`;
  app.innerHTML=h; $('#back').onclick=()=>go('teacher'); bindProps(app,()=>go('report',rep.id));
};

/* ---------- זמן נוסף וחלונות קבועים ("ספרי למורה") ---------- */
function minutesLeftToday(){
  const now=new Date(), nm=now.getHours()*60+now.getMinutes();
  return windowsFor(now).reduce((s,x)=>s+Math.max(0, x.t-Math.max(x.f,nm)),0);
}
function teacherAdvice(tdy,left){
  const ph=phase(); const es=examSize();
  if(!tdy.min) return 'היום אין זמן לימוד מתוכנן – מנוחה זה גם חלק מהאימון ♥. התפנה לך זמן? לחצי "התפנה לי זמן" בדף הבית.';
  if(left<=0) return `זמני הלימוד של היום (${winText(new Date())}) כבר עברו. אם יש לך עוד קצת כוח – 10 כרטיסיות לפני השינה יעשו פלאים.`;
  let t=`נשארו לך היום כ־${left} דקות לימוד (${winText(new Date())}). `;
  if(left>=es.min+15 && ph.left<=35) t+=`זה מספיק למבחן מלא (${es.n} שאלות) – מומלץ!`;
  else if(left>=120) t+='הצעה: נושא חדש + 25 שאלות תרגול חכם + משחק זיכרון.';
  else if(left>=60) t+='הצעה: 15 שאלות תרגול חכם ואז כרטיסיות.';
  else t+='הצעה: 10 שאלות קצרות או סבב כרטיסיות.';
  if(tdy.extraMin) t+=` ⏱️ כולל ${tdy.extraMin} דק׳ זמן נוסף שהוספת – הלו"ז של היום כבר מנצל אותן.`;
  return t;
}
const DN=['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳'];
function windowsList(){
  const fx=S.settings.windows||[], ex=(S.extra||[]).filter(x=>x.date>=dkey(Date.now())), bl=(S.blocks||[]).filter(x=>x.date>=dkey(Date.now())).sort((a,b)=>a.date<b.date?-1:1);
  if(!fx.length && !ex.length && !bl.length) return '';
  return `<h3 style="margin-top:14px">הזמנים שהוספת</h3>`+
    fx.map(x=>`<div class="unit"><div class="nm">🔁 קבוע: כל ${x.d.map(i=>DN[i]).join(', ')} • ${LR(x.f+'–'+x.t)}</div><button class="btn sm ghost" data-delw="${x.id}">הסרה</button></div>`).join('')+
    ex.map(x=>`<div class="unit"><div class="nm">⏱️ חד-פעמי: ${fmtD(parseD(x.date))} • ${LR(x.f+'–'+x.t)}</div><button class="btn sm ghost" data-dele="${x.id}">הסרה</button></div>`).join('')+
    bl.map(x=>`<div class="unit"><div class="nm">🚫 לא פנויה: ${fmtD(parseD(x.date))} • ${x.f?LR(x.f+'–'+x.t):'כל היום'}</div><button class="btn sm ghost" data-delb="${x.id}">ביטול</button></div>`).join('');
}
function bindWinList(root){
  root.querySelectorAll('[data-delw]').forEach(b=>b.onclick=()=>{ const before=snapshot(); S.settings.windows=(S.settings.windows||[]).filter(x=>x.id!=b.dataset.delw); save(); buildPlan(); render(); toast('החלון הוסר והלו"ז עודכן'); });
  root.querySelectorAll('[data-delb]').forEach(b=>b.onclick=()=>{ S.blocks=(S.blocks||[]).filter(x=>x.id!=b.dataset.delb); save(); buildPlan(); render(); toast('בוטל – הזמן חזר ללו"ז'); });
  root.querySelectorAll('[data-dele]').forEach(b=>b.onclick=()=>{ S.extra=(S.extra||[]).filter(x=>x.id!=b.dataset.dele); save(); buildPlan(); render(); toast('הזמן הוסר והלו"ז עודכן'); });
}
function removeFixedByDays(days){
  const before=(S.settings.windows||[]).length;
  S.settings.windows=(S.settings.windows||[]).filter(x=>!x.d.some(d=>days.includes(d)));
  const n=before-S.settings.windows.length; save(); buildPlan(); render();
  setTimeout(()=>{ const r=$('#tellres'); if(r) r.innerHTML=`<div class="alert ${n?'love':'warn'}">${n?`🎖️ המורה: הסרתי ${n} חלון/ות קבוע/ים ועדכנתי את הלו"ז.`:'לא מצאתי חלון קבוע ביום הזה.'}</div>`; },50);
}
/* פענוח טקסט חופשי בעברית: ימים, שעות, היום/מחר, קבוע/חד-פעמי */
function parseTell(txt){
  if(!txt||!txt.trim()) return null;
  let t=' '+txt.replace(/[״"']/g,'').replace(/[–—]/g,'-')+' ';
  const days=[]; const names=[['ראשון',0],['שני',1],['שלישי',2],['רביעי',3],['חמישי',4],['שישי',5],['שבת',6]];
  names.forEach(([n,i])=>{ if(new RegExp('(^|[\\s,ו]|ב|יום\\s)'+n+'(?![א-ת])').test(t) && !(n==='שני'&&/שני\s*(חלונות|שעות|ימים)/.test(t))) days.push(i); });
  if(/כל הימים|כל (?:יום|ערב)(?!\s*(?:ב?ראשון|ב?שני|ב?שלישי|ב?רביעי|ב?חמישי|ב?שישי|ב?שבת))/.test(t)) days.push(0,1,2,3,4,5,6);
  if(/סופ?ש|סוף שבוע|סוף השבוע/.test(t)) days.push(5,6);
  const ud=[...new Set(days)].sort();
  if(/בוטל|ביטול|לבטל|כבר לא פנויה|תסיר|הסר/.test(t) && ud.length) return {remove:true,d:ud};
  if(/לא יכולה|לא אוכל|לא אהיה|לא פנויה|לא זמינה|אין לי זמן|תפוסה|עסוקה|לא אספיק|לא ללמוד|לא לומדת/.test(t)) return parseBlock(t,ud);
  const fixed=/כל |קבוע|בכל|מעכשיו והלאה|כל שבוע/.test(t);
  let f=null,to=null;
  const m=t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|עד|ל-?)\s*(\d{1,2})(?:[:.](\d{2}))?/);
  const fix=h=>{ h=+h; if(h<8) h+=12; return h; };
  if(m){ f=fix(m[1])*60+(+m[2]||0); to=fix(m[3])*60+(+m[4]||0); if(to<=f) to+=12*60; }
  else {
    const st=t.match(/(?:מ-?|משעה\s*|בשעה\s*|מה-?)\s*(\d{1,2})(?:[:.](\d{2}))?/);
    let dur=120; const dm=t.match(/(\d+(?:\.\d)?)\s*שעות/); if(dm) dur=Math.round(parseFloat(dm[1])*60); else if(/שעתיים/.test(t)) dur=120; else if(/שעה וחצי/.test(t)) dur=90; else if(/חצי שעה/.test(t)) dur=30; else if(/\sשעה\s/.test(t)) dur=60;
    const dmin=t.match(/(\d+)\s*דקות/); if(dmin) dur=+dmin[1];
    if(st){ f=fix(st[1])*60+(+st[2]||0); to=f+dur; }
    else if(/עכשיו|כרגע/.test(t)||dm||dmin||/שעתיים|שעה/.test(t)){ const n=new Date(); f=Math.ceil((n.getHours()*60+n.getMinutes())/15)*15; to=f+dur; }
  }
  if(f==null) return null;
  to=Math.min(to,24*60-1);
  if(fixed && ud.length) return {mode:'fixed', d:ud, f:toHM(f), t:toHM(to)};
  let date=startOf(new Date());
  if(/מחרתיים/.test(t)) date=addDays(date,2); else if(/מחר/.test(t)) date=addDays(date,1);
  else if(ud.length){ let x=new Date(date); for(let i=0;i<7;i++){ if(x.getDay()===ud[0]) break; x=addDays(x,1);} date=x; }
  const dm2=t.match(/(\d{1,2})[./](\d{1,2})(?![:\d])/); if(dm2 && !(m && dm2.index>=m.index && dm2.index<m.index+m[0].length)){ const y=new Date().getFullYear(); let d=new Date(y,+dm2[2]-1,+dm2[1]); if(d<startOf(new Date())) d=new Date(y+1,+dm2[2]-1,+dm2[1]); date=d; }
  return {mode:'once', date:dkey(date), f:toHM(f), t:toHM(to)};
}
function snapshot(){
  const p=S.plan||buildPlan(); const learnDays=p.days.filter(d=>d.items.some(i=>i.k==='learn'));
  const last=learnDays.length?learnDays[learnDays.length-1].d:null;
  return {last, reviews:p.days.reduce((s,d)=>s+d.items.filter(i=>i.k==='review').length,0), exams:p.days.reduce((s,d)=>s+d.items.filter(i=>i.k==='exam').length,0), behind:p.recs.some(r=>r.t.includes('פיגור'))};
}

/* ---------- "לא יכולה ללמוד": ימים ושעות תפוסים ---------- */
function parseBlock(t,ud){
  const today=startOf(new Date()); const dates=new Set();
  if(/היום|הערב/.test(t)) dates.add(dkey(today));
  if(/מחרתיים/.test(t)) dates.add(dkey(addDays(today,2))); else if(/מחר/.test(t)) dates.add(dkey(addDays(today,1)));
  if(/כל השבוע|השבוע כולו|כל השבוע הזה/.test(t)){ for(let d=new Date(today); ; d=addDays(d,1)){ dates.add(dkey(d)); if(d.getDay()===6) break; } }
  ud.forEach(w=>{ let x=new Date(today); for(let i=0;i<7;i++){ if(x.getDay()===w) break; x=addDays(x,1); } if(/שבוע הבא/.test(t)) x=addDays(x,7); dates.add(dkey(x)); });
  const re=/(\d{1,2})[./](\d{1,2})(?![:\d])/g; let mm; while((mm=re.exec(t))){ const y=today.getFullYear(); let d=new Date(y,+mm[2]-1,+mm[1]); if(d<today) d=new Date(y+1,+mm[2]-1,+mm[1]); dates.add(dkey(d)); }
  let f=null,to=null; const m=t.replace(/(\d{1,2})[./](\d{1,2})(?![:\d])/g,' ').match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|עד)\s*(\d{1,2})(?:[:.](\d{2}))?/);
  const fix=h=>{ h=+h; if(h<8) h+=12; return h; };
  if(m){ f=fix(m[1])*60+(+m[2]||0); to=fix(m[3])*60+(+m[4]||0); if(to<=f) to+=12*60; to=Math.min(to,24*60-1); }
  else { const a=t.match(/(?:אחרי|מ-?|משעה)\s*(\d{1,2})(?:[:.](\d{2}))?/); const b=t.match(/(?:עד|לפני)\s*(\d{1,2})(?:[:.](\d{2}))?/);
    if(a && /אחרי|מ-?\d|משעה/.test(t)){ f=fix(a[1])*60+(+a[2]||0); to=24*60-1; } else if(b){ f=0; to=fix(b[1])*60+(+b[2]||0); } }
  return {mode:'block', dates:[...dates].sort(), f:f==null?null:toHM(f), t:to==null?null:toHM(to)};
}
function openBlockForm(pre){
  pre=pre||{}; const today=startOf(new Date()); const sel=new Set(pre.dates&&pre.dates.length?pre.dates:[]);
  let part=!!pre.f; const days=[]; for(let i=0;i<14;i++) days.push(addDays(today,i));
  const ov=document.createElement('div'); ov.className='modal';
  ov.innerHTML=`<div class="sheet"><h2>🚫 לא יכולה ללמוד</h2>
   <div class="muted">סמני את הימים שבהם את לא פנויה. המורה תעביר את המשימות שלהם לימים אחרים.</div>
   <div class="daygrid" id="bDays">${days.map(d=>{ const k=dkey(d); const has=windowsFor(d).length||isBlocked(d); return `<button class="btn sm ${sel.has(k)?'rose':'ghost'} ${has?'':'dim'}" data-bd="${k}">${DN[d.getDay()]} ${d.getDate()}.${d.getMonth()+1}</button>`; }).join('')}</div>
   <div class="seg" style="margin:12px 0 6px;width:max-content"><button data-p="0" class="${part?'':'on1'}">כל היום</button><button data-p="1" class="${part?'on2':''}">רק בשעות מסוימות</button></div>
   <div class="grid2" id="bHours" style="display:${part?'':'none'}"><label>משעה<input type="time" id="bF" value="${pre.f||'19:00'}"></label><label>עד שעה<input type="time" id="bT" value="${pre.t||'21:00'}"></label></div>
   <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn ghost" id="bX">ביטול</button><button class="btn" id="bOk">עדכני את הלו"ז</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelectorAll('[data-bd]').forEach(b=>b.onclick=()=>{ const k=b.dataset.bd; sel.has(k)?sel.delete(k):sel.add(k); b.classList.toggle('rose',sel.has(k)); b.classList.toggle('ghost',!sel.has(k)); });
  ov.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ part=b.dataset.p==='1'; ov.querySelectorAll('[data-p]').forEach(x=>x.className=''); b.className=part?'on2':'on1'; $('#bHours',ov).style.display=part?'':'none'; });
  $('#bX',ov).onclick=()=>ov.remove(); ov.onclick=e=>{ if(e.target===ov) ov.remove(); };
  $('#bOk',ov).onclick=()=>{
    if(!sel.size){ toast('בחרי לפחות יום אחד'); return; }
    let f=null,t=null; if(part){ f=$('#bF',ov).value; t=$('#bT',ov).value; if(!f||!t||toMin(t)<=toMin(f)){ toast('בדקי את השעות'); return; } }
    const before=snapshot(); const lostMin=[...sel].reduce((s,k)=>s+daySlots(parseD(k)).min,0);
    const keys=[...sel].sort();
    S.blocks=(S.blocks||[]).filter(b=>!(keys.includes(b.date) && (!f || !b.f))).concat(keys.map((k,i)=>({id:Date.now()*1000+Math.floor(Math.random()*900)+i,date:k,f,t})));
    save(); buildPlan(); const after=snapshot(); ov.remove();
    const gone=lostMin-keys.reduce((s,k)=>s+daySlots(parseD(k)).min,0);
    let msg=`🎖️ המורה: קיבלתי. ${keys.map(k=>fmtD(parseD(k))).join(', ')} – ${f?`לא פנויה ${LR(f+'–'+t)}`:'לא פנויה כל היום'}. `;
    if(gone>0) msg+=`ירדו ${gone} דק׳ לימוד, והעברתי את המשימות לימים הפנויים. `; else msg+='בזמנים האלה ממילא לא היה לימוד מתוכנן, אז הלו"ז לא השתנה. ';
    if(before.last && after.last && after.last>before.last) msg+=`סיום כל הנושאים זז ל־${fmtD(parseD(after.last))} (במקום ${fmtD(parseD(before.last))}). `;
    if(!before.behind && after.behind){ const fr=nextFri(); msg+=`⚠️ עכשיו יש פיגור קטן – אפשר להשלים בסוף השבוע (${fmtD(fr)}–${fmtD(addDays(fr,1))}) או ללחוץ "התפנה לי זמן" כשיתפנה ערב. `; }
    else if(gone>0) msg+='אין פיגור – הכול עדיין מסתדר עד המבחן ♥';
    S.lastTeacherMsg=msg; save(); render(); toast('הלו"ז עודכן ✓');
    setTimeout(()=>{ const r=$('#tellres'); if(r) r.innerHTML=`<div class="alert love">${esc(msg)}</div>`; else { $('#app').insertAdjacentHTML('afterbegin',`<div class="alert love">${esc(msg)}</div>`); } },60);
  };
}
function openTimeForm(pre){
  pre=pre||{}; const mode=pre.mode||'once';
  const n=new Date(); const f0=pre.f||toHM(Math.min(22*60,Math.ceil((n.getHours()*60+n.getMinutes())/30)*30)); const t0=pre.t||toHM(Math.min(23*60+30,toMin(f0)+120));
  const date0=pre.date||dkey(n); const d0=pre.d||[n.getDay()];
  const ov=document.createElement('div'); ov.className='modal';
  ov.innerHTML=`<div class="sheet"><h2>⏱️ ${mode==='fixed'?'חלון זמן קבוע חדש':'התפנה לי זמן'}</h2>
   <div class="seg" style="margin:6px 0 10px;width:max-content"><button data-m="once" class="${mode==='once'?'on1':''}">חד-פעמי</button><button data-m="fixed" class="${mode==='fixed'?'on2':''}">קבוע כל שבוע</button></div>
   <div id="fOnce" style="display:${mode==='once'?'':'none'}"><label>תאריך<input type="date" id="fDate" value="${date0}"></label></div>
   <div id="fFixed" style="display:${mode==='fixed'?'':'none'}"><div class="muted">באילו ימים?</div><div class="row" id="fDays">${DN.map((x,i)=>`<button class="btn sm ${d0.includes(i)?'olive':'ghost'}" data-dd="${i}">${x}</button>`).join('')}</div></div>
   <div class="grid2" style="margin-top:8px"><label>משעה<input type="time" id="fF" value="${f0}"></label><label>עד שעה<input type="time" id="fT" value="${t0}"></label></div>
   <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn ghost" id="fX">ביטול</button><button class="btn" id="fOk">עדכני את הלו"ז</button></div></div>`;
  document.body.appendChild(ov);
  let m=mode; const sel=new Set(d0);
  ov.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ m=b.dataset.m; ov.querySelectorAll('[data-m]').forEach(x=>x.className=''); b.className=m==='once'?'on1':'on2'; $('#fOnce',ov).style.display=m==='once'?'':'none'; $('#fFixed',ov).style.display=m==='fixed'?'':'none'; $('h2',ov).textContent=m==='fixed'?'⏱️ חלון זמן קבוע חדש':'⏱️ התפנה לי זמן'; });
  ov.querySelectorAll('[data-dd]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.dd; sel.has(i)?sel.delete(i):sel.add(i); b.className='btn sm '+(sel.has(i)?'olive':'ghost'); });
  $('#fX',ov).onclick=()=>ov.remove(); ov.onclick=e=>{ if(e.target===ov) ov.remove(); };
  $('#fOk',ov).onclick=()=>{
    const f=$('#fF',ov).value, t=$('#fT',ov).value; if(!f||!t||toMin(t)<=toMin(f)){ toast('בדקי את השעות'); return; }
    const before=snapshot(); const id=Date.now();
    if(m==='fixed'){ if(!sel.size){ toast('בחרי לפחות יום אחד'); return; } S.settings.windows=(S.settings.windows||[]).concat([{id,d:[...sel].sort(),f,t}]); }
    else { S.extra=(S.extra||[]).concat([{id,date:$('#fDate',ov).value||dkey(new Date()),f,t}]); }
    save(); buildPlan(); const after=snapshot(); ov.remove();
    const mins=toMin(t)-toMin(f);
    let msg=`🎖️ המורה: מעולה! ${m==='fixed'?`הוספתי חלון קבוע של ${mins} דק׳ בכל ${[...sel].sort().map(i=>DN[i]).join(', ')}`:`הוספתי ${mins} דק׳ ב${fmtD(parseD($('#fDate',ov).value||dkey(new Date())))}`} (${LR(f+'–'+t)}). `;
    if(before.last && after.last && after.last<before.last) msg+=`בזכות זה סיום כל הנושאים הוקדם ל־${fmtD(parseD(after.last))} (במקום ${fmtD(parseD(before.last))}). `;
    if(after.reviews>before.reviews) msg+=`נוספו ${after.reviews-before.reviews} מפגשי חזרה וחיזוק. `;
    if(before.behind && !after.behind) msg+='והפיגור נסגר! ♥ ';
    msg+='הלו"ז, שעות הערב ואורך התרגולים עודכנו.';
    S.lastTeacherMsg=msg; save(); render(); toast('הלו"ז עודכן לפי הזמן החדש ✓');
    setTimeout(()=>{ const r=$('#tellres'); if(r) r.innerHTML=`<div class="alert love">${esc(msg)}</div>`; else { $('#app').insertAdjacentHTML('afterbegin',`<div class="alert love">${esc(msg)}</div>`); } },60);
  };
}

/* ---------- quiz engine ---------- */
function startSmart(){
  const active=UNITS.filter(u=>ust(u.id).st>0).map(u=>u.id);
  const units=active.length?active:UNITS.slice(0,4).map(u=>u.id);
  const lm=minutesLeftToday(); const n = lm>=150?25 : lm>=60?15 : lm>0?10 : 15;
  startQuiz({units, n, title:'תרגול חכם'});
}
function startMistakes(){
  const pool=BANK.filter(q=>{const s=S.q[q.id]; return s && s.b===0;}).sort((a,b)=>(S.q[b.id].l||0)-(S.q[a.id].l||0));
  if(!pool.length){ toast('אין טעויות פתוחות – מעולה! 🎖️'); return; }
  startQuiz({pool:pool.slice(0,20), n:20, ordered:true, title:'תיקון טעויות'});
}
function startQuiz(cfg){
  let qs = cfg.pool ? (cfg.ordered?cfg.pool:cfg.pool.map(q=>[scoreForPick(q),q]).sort((a,b)=>b[0]-a[0]).map(x=>x[1])).slice(0,cfg.n) : selectQs(cfg.units, cfg.n, cfg);
  if(!qs.length){ toast('אין שאלות מתאימות'); return; }
  cur='quiz'; nav();
  const st={qs, i:0, right:0, title:cfg.title};
  showQ(st);
}
function showQ(st){
  const app=$('#app'); const q=st.qs[st.i]; const u=UMAP[q.t];
  if(!q){ return; }
  let h=`<div class="card"><div class="top"><span>${esc(st.title)} • ${st.i+1}/${st.qs.length} • <b style="color:var(--ok)">✓ ${st.right}</b></span><span>${q.real?'<span class="pill rose">⭐ נשאלה במבחן</span>':''}<span class="pill">${esc(u?u.name:'')}</span></span></div>
  <div class="prog" style="margin:8px 0"><i style="width:${Math.round(100*st.i/st.qs.length)}%"></i></div><div class="q">${esc(q.q)}</div><div id="body"></div><div id="fb"></div>
  <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn sm ghost" id="quit">יציאה</button><button class="btn" id="next" style="display:none">${st.i+1<st.qs.length?'לשאלה הבאה ←':'סיום'}</button></div></div>`;
  app.innerHTML=h;
  $('#quit').onclick=()=>finishQuiz(st,true);
  $('#next').onclick=()=>{ st.i++; if(st.i>=st.qs.length) finishQuiz(st); else { showQ(st); window.scrollTo(0,0);} };
  const done=(ok,extra='',chosen)=>{
    record(q,ok,chosen); if(ok) st.right++;
    $('#fb').innerHTML=`<div class="fb ${ok?'ok':'bad'}">${ok?'✅ נכון! '+praise():'❌ לא מדויק. התשובה הנכונה: <b>'+esc(answerText(q))+'</b>'}${extra}${q.x?`<div class="src">📖 מהחומר: ${esc(q.x)}</div>`:''}</div>`;
    $('#next').style.display='';
  };
  renderAnswerUI(q, $('#body'), done, false);
}
function praise(){ return pick(['אלופה 🎖️','כל הכבוד ♥','בול!','מצוין, חיילת!','יפה מאוד 💪'],1)[0]; }
function renderAnswerUI(q, el, done, examMode, prev){
  const t=qtype(q);
  if(t==='mc'){
    const multi=q.ans.length>1; const order=q._ord || (q._ord=shuffle(q.opts.map((_,i)=>i)));
    const sel=new Set(prev||[]);
    el.innerHTML=(multi?'<div class="muted">בחרי '+q.ans.length+' תשובות</div>':'')+order.map(i=>`<button class="opt ${sel.has(i)?'sel':''}" data-i="${i}">${esc(q.opts[i])}</button>`).join('')+(multi&&!examMode?'<button class="btn sm" id="chk" style="margin-top:6px">בדיקה</button>':'');
    const btns=[...el.querySelectorAll('.opt')];
    const finish=()=>{ const ok=sel.size===q.ans.length && q.ans.every(i=>sel.has(i)); btns.forEach(b=>{ const i=+b.dataset.i; b.disabled=true; if(q.ans.includes(i)) b.classList.add('right'); else if(sel.has(i)) b.classList.add('wrong'); }); const c=$('#chk',el); if(c) c.remove(); done(ok,'',[...sel]); };
    btns.forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i;
      if(multi){ sel.has(i)?sel.delete(i):sel.add(i); b.classList.toggle('sel'); if(examMode) done([...sel]); }
      else { sel.clear(); sel.add(i); btns.forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); if(examMode) done([i]); else finish(); }
    });
    const c=$('#chk',el); if(c) c.onclick=finish;
  } else if(t==='open'){
    el.innerHTML=`<textarea placeholder="כתבי את התשובה שלך...">${esc(prev||'')}</textarea>`+(examMode?'':'<div class="row" style="margin-top:8px"><button class="btn sm" id="chk">בדיקה</button><button class="btn sm ghost" id="idk">לא יודעת – הראי לי</button></div>');
    const ta=$('textarea',el);
    if(examMode){ ta.oninput=()=>done(ta.value); return; }
    const check=(given)=>{
      const sim=similarity(given,q.a); const ok=sim>=0.5;
      $('#chk',el).remove(); $('#idk',el).remove(); ta.disabled=true;
      const extra = `<div style="margin-top:6px">התאמה לתשובת המודל: ${Math.round(sim*100)}%. ${sim>=0.5?'':'מילות מפתח שחסרו: '+esc(missing(given,q.a).join(', '))}</div>`+
        `<div class="row" style="margin-top:8px"><button class="btn sm ghost" id="ovr">${ok?'בעצם טעיתי':'בעצם צדקתי'}</button></div>`;
      done(ok, `<div style="margin-top:6px">תשובת המודל: <b>${esc(q.a)}</b></div>`+extra);
      const o=$('#ovr'); if(o) o.onclick=()=>{ const s=S.q[q.id]; if(ok){ s.c--; s.b=0; s.d=Date.now(); } else { s.c++; s.b=Math.min(5,s.b+1); s.d=Date.now()+BOX_DAYS[s.b]*DAY; } save(); o.textContent='עודכן ✓'; o.disabled=true; };
    };
    $('#chk',el).onclick=()=>check(ta.value); $('#idk',el).onclick=()=>check('');
  } else {
    const items = prev || shuffle(q.order.map((_,i)=>i));
    const draw=()=>{ el.innerHTML='<div class="muted">סדרי בעזרת החיצים</div>'+items.map((i,p)=>`<div class="ordr"><span class="n">${p+1}</span><span class="t">${esc(q.order[i])}</span><button data-u="${p}">▲</button><button data-d="${p}">▼</button></div>`).join('')+(examMode?'':'<button class="btn sm" id="chk" style="margin-top:6px">בדיקה</button>');
      el.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{ const p=+b.dataset.u; if(p>0){[items[p-1],items[p]]=[items[p],items[p-1]]; draw(); if(examMode) done(items.slice());} });
      el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{ const p=+b.dataset.d; if(p<items.length-1){[items[p+1],items[p]]=[items[p],items[p+1]]; draw(); if(examMode) done(items.slice());} });
      const c=$('#chk',el); if(c) c.onclick=()=>{ const ok=items.every((v,p)=>v===p); el.querySelectorAll('button').forEach(b=>b.disabled=true); c.remove(); done(ok); };
    };
    draw(); if(examMode) done(items.slice());
  }
}
function missing(given,model){ const a=toks(given); return [...toks(model)].filter(w=>!STOP.has(w)&&w.length>2&&!a.has(w)).slice(0,6); }
function finishQuiz(st,early){
  const n=early?st.i:st.qs.length; const pct=n?Math.round(100*st.right/n):0;
  const wrongUnits={}; st.qs.slice(0,n).forEach(q=>{ const s=S.q[q.id]; if(s && s.b===0) wrongUnits[q.t]=(wrongUnits[q.t]||0)+1; });
  const weak=Object.entries(wrongUnits).sort((a,b)=>b[1]-a[1]).slice(0,3);
  cur='teacher'; nav();
  $('#app').innerHTML=`<div class="card center"><h2 style="justify-content:center">${pct>=80?'🎖️ מצוין!':pct>=60?'💪 יפה, ממשיכים':'♥ זה בדיוק בשביל זה מתרגלים'}</h2><div class="big">${pct}%</div><div class="muted">${st.right} נכונות מתוך ${n}</div></div>
  ${weak.length?`<div class="card"><h3>מה כדאי לחזק</h3>${weak.map(([u,c])=>`<div class="unit"><div class="nm">${esc(UMAP[u].name)}<small>${c} טעויות</small></div><button class="btn sm ghost" data-go="unit:${u}">לחומר</button></div>`).join('')}</div>`:''}
  <div class="row" style="justify-content:center"><button class="btn" id="again">עוד סבב</button><button class="btn ghost" id="home">לדף הבית</button></div>`;
  bindGo($('#app'));
  $('#again').onclick=()=>startQuiz({units:[...new Set(st.qs.map(q=>q.t))], n:st.qs.length||15, title:st.title});
  $('#home').onclick=()=>go('home');
}

/* ---------- full exam ---------- */
function examSize(){
  const ph=phase();
  if(ph.p===3 || ph.left<=21) return {n:50,min:60,label:'מבחן מקראות מלא'};
  if(ph.left<=35) return {n:35,min:42,label:'מבחן חלקי (35 שאלות)'};
  return {n:25,min:30,label:'מבחן היכרות (25 שאלות)'};
}
function startExam(){
  const es=examSize();
  // התפלגות כמו במבחנים האמיתיים: כ־80% מקראות, כ־20% נשק / ע"ר / טופוגרפיה, ~15% שאלות פתוחות
  const mk=UNITS.filter(u=>u.kind==='mikraot').map(u=>u.id), mil=UNITS.filter(u=>u.kind==='military').map(u=>u.id);
  const nMil=Math.round(es.n*0.2), nOpen=Math.round(es.n*0.15), nMk=es.n-nMil;
  const chosen=new Set(); const add=arr=>arr.forEach(q=>chosen.add(q));
  const take=(pool,n)=>pool.filter(q=>!chosen.has(q)).map(q=>[scoreForPick(q),q]).sort((a,b)=>b[0]-a[0]).slice(0,n).map(x=>x[1]);
  add(take(BANK.filter(q=>mk.includes(q.t)&&qtype(q)==='open'), nOpen));
  // פיזור על כל השערים
  const per=Math.max(1,Math.floor((nMk-nOpen)/mk.length));
  mk.forEach(u=>add(take(BANK.filter(q=>q.t===u&&qtype(q)==='mc'),per)));
  add(take(BANK.filter(q=>mk.includes(q.t)&&qtype(q)==='mc'), nMk-chosen.size));
  add(take(BANK.filter(q=>q.t==='weapon'), Math.ceil(nMil*0.55)));
  add(take(BANK.filter(q=>q.t==='firstaid'), Math.ceil(nMil*0.3)));
  add(take(BANK.filter(q=>q.t==='topo'||q.t==='tahkir'), es.n-chosen.size));
  const qs=shuffle([...chosen]).slice(0,es.n);
  qs.forEach(q=>delete q._ord);
  cur='exam'; nav();
  const ex={qs, ans:{}, i:0, end:Date.now()+es.min*60000, label:es.label};
  ex.timer=setInterval(()=>{ const t=$('#tmr'); if(!t){ clearInterval(ex.timer); return; } const left=ex.end-Date.now(); if(left<=0){ clearInterval(ex.timer); toast('הזמן נגמר – המבחן הוגש'); submitExam(ex); return; } t.textContent=Math.floor(left/60000)+':'+String(Math.floor(left%60000/1000)).padStart(2,'0'); },1000);
  showExamQ(ex);
}
function showExamQ(ex){
  const q=ex.qs[ex.i]; const answered=Object.keys(ex.ans).length;
  $('#app').innerHTML=`<div class="card"><div class="top"><span>📝 ${esc(ex.label)} • שאלה ${ex.i+1}/${ex.qs.length}</span><span class="pill olive">⏱ <span id="tmr">--</span></span></div>
  <div class="prog" style="margin:8px 0"><i style="width:${Math.round(100*answered/ex.qs.length)}%"></i></div>
  <div class="q">${esc(q.q)}</div><div id="body"></div>
  <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn sm ghost" id="prev" ${ex.i===0?'disabled':''}>→ הקודמת</button><span class="muted">נענו ${answered}</span><button class="btn sm ${ex.i+1===ex.qs.length?'olive':''}" id="nxt">${ex.i+1===ex.qs.length?'הגשה':'הבאה ←'}</button></div>
  <div class="row" style="margin-top:10px;justify-content:center"><button class="btn sm ghost" id="sub">הגשת המבחן</button></div></div>`;
  renderAnswerUI(q,$('#body'),val=>{ ex.ans[q.id]=val; },true,ex.ans[q.id]);
  $('#prev').onclick=()=>{ ex.i--; showExamQ(ex); };
  $('#nxt').onclick=()=>{ if(ex.i+1===ex.qs.length) confirmSubmit(ex); else { ex.i++; showExamQ(ex);} };
  $('#sub').onclick=()=>confirmSubmit(ex);
}
function confirmSubmit(ex){ const un=ex.qs.length-Object.keys(ex.ans).length; if(un>0 && !confirm(`נשארו ${un} שאלות בלי תשובה. להגיש בכל זאת?`)) return; clearInterval(ex.timer); submitExam(ex); }
function gradeQ(q,val){
  const t=qtype(q);
  if(val==null || val==='' ) return 0;
  if(t==='mc'){ const s=new Set(val); if(q.ans.length===1) return s.has(q.ans[0])&&s.size===1?1:0; const hit=q.ans.filter(i=>s.has(i)).length, bad=[...s].filter(i=>!q.ans.includes(i)).length; return Math.max(0,(hit-bad)/q.ans.length); }
  if(t==='open'){ const sim=similarity(val,q.a); return sim>=0.5?1:sim>=0.25?0.5:0; }
  const right=val.filter((v,p)=>v===p).length; return right/val.length;
}
function submitExam(ex){
  let pts=0; const byU={}; const wrong=[];
  ex.qs.forEach(q=>{ const g=gradeQ(q,ex.ans[q.id]); pts+=g; byU[q.t]=byU[q.t]||{n:0,p:0}; byU[q.t].n++; byU[q.t].p+=g; record(q,g>=0.99,ex.ans[q.id]); if(g<0.99) wrong.push({q,g,val:ex.ans[q.id]}); });
  const score=Math.round(100*pts/ex.qs.length);
  S.exams.push({date:Date.now(),score,n:ex.qs.length,byU:Object.fromEntries(Object.entries(byU).map(([k,v])=>[k,Math.round(100*v.p/v.n)]))});
  const weakU=Object.entries(byU).map(([k,v])=>[k,v.p/v.n,v.n]).filter(x=>x[1]<0.7).sort((a,b)=>a[1]-b[1]);
  const eprops=weakU.slice(0,3).map(([k,a])=>({id:Date.now()+Math.floor(Math.random()*1e6),type:'boost',u:k,n:2,text:`תגבור "${UMAP[k].name}": 2 מפגשי חיזוק`,why:`${Math.round(a*100)}% במבחן הזה`,status:'pending',src:'exam',date:Date.now()}));
  S.props=(S.props||[]).concat(eprops); save(); buildPlan();
  const tips=[];
  if(score>=85) tips.push('ציון מצוין! שמרי על הקצב עם חזרה מרווחת ומבחן מלא פעם בשבוע.');
  else if(score>=70) tips.push('עברת יפה. כדי לקפוץ ל־85+ התמקדי בנושאים שמתחת ל־70% – המורה הציעה להם תגבור למטה.');
  else tips.push('זה בדיוק הזמן לגלות פערים ולא ביום המבחן. המורה הציעה למטה תגבורים לנושאים החלשים – אשרי את מה שמתאים לך.');
  const openW=wrong.filter(w=>qtype(w.q)==='open').length; if(openW>=3) tips.push('בשאלות הפתוחות כדאי לכתוב את מילות המפתח (שם, שנה, מקום, מושג) – הבודק מחפש אותן.');
  const realW=wrong.filter(w=>w.q.real).length; if(realW) tips.push(`טעית ב־${realW} שאלות שנשאלו במבחנים אמיתיים – תחזרי עליהן במיוחד, הן נוטות לחזור.`);
  const unans=ex.qs.filter(q=>ex.ans[q.id]==null||ex.ans[q.id]==='').length; if(unans) tips.push(`${unans} שאלות נשארו בלי תשובה. במבחן תמיד עדיף לנחש – אין הורדת נקודות.`);
  if(weakU.length && phase().left<=10) tips.push('המבחן קרוב: מומלץ להקדיש את סוף השבוע הקרוב להשלמות בנושאים החלשים.');
  cur='teacher'; nav();
  $('#app').innerHTML=`<div class="card center"><h2 style="justify-content:center">ציון המבחן</h2><div class="big">${score}</div><div class="muted">${ex.qs.length} שאלות • ${wrong.length} לתיקון</div></div>
  <div class="card"><h3>💡 הצעות לשיפור</h3>${tips.map(t=>`<div class="alert info">${esc(t)}</div>`).join('')}</div>
  ${eprops.length?`<div class="card" id="eprops"><h3>🗓️ המורה מציעה לשנות את הלו"ז</h3><div class="muted">רק מה שתאשרי ייכנס ללו"ז.</div>${eprops.map(propHTML).join('')}</div>`:''}
  <div class="card"><h3>לפי נושא</h3>${Object.entries(byU).sort((a,b)=>a[1].p/a[1].n-b[1].p/b[1].n).map(([k,v])=>{const p=Math.round(100*v.p/v.n);return `<div class="bar"><span class="l">${esc(UMAP[k].name)}</span><span class="p"><span class="prog"><i style="width:${p}%"></i></span></span><span>${p}%</span></div>`;}).join('')}</div>
  <div class="card"><h3>תיקון טעויות</h3>${wrong.map(w=>`<div style="padding:10px 0;border-bottom:1px dashed #eadfd2"><b>${esc(w.q.q)}</b>${w.q.real?' <span class="pill rose">⭐ אמיתית</span>':''}<div class="muted">התשובה שלך: ${esc(fmtAns(w.q,w.val))}</div><div style="color:var(--ok)">✔ ${esc(answerText(w.q))}</div>${w.q.x?`<div class="src">📖 ${esc(w.q.x)}</div>`:''}</div>`).join('')||'<div class="muted">אין טעויות! 🎖️</div>'}</div>
  <div class="row" style="justify-content:center"><button class="btn" id="fix">תרגול הטעויות עכשיו</button><button class="btn ghost" id="home">לדף הבית</button></div>`;
  const ep=$('#eprops'); if(ep){ const redraw=()=>{ ep.innerHTML=`<h3>🗓️ המורה מציעה לשנות את הלו"ז</h3><div class="muted">רק מה שתאשרי ייכנס ללו"ז.</div>`+eprops.map(p=>propHTML((S.props||[]).find(x=>x.id===p.id)||p)).join(''); bindProps(ep,redraw); }; bindProps(ep,redraw); }
  $('#fix').onclick=()=>startQuiz({pool:wrong.map(w=>w.q),n:wrong.length,ordered:true,title:'תיקון טעויות מהמבחן'});
  $('#home').onclick=()=>go('home');
  window.scrollTo(0,0);
}
function fmtAns(q,v){ if(v==null||v==='') return '(לא נענתה)'; const t=qtype(q); if(t==='mc') return v.map(i=>q.opts[i]).join(' / '); if(t==='open') return v; return v.map(i=>q.order[i]).join(' ← '); }

/* ---------- memory game ---------- */
function memPool(units){
  let pool=BANK.filter(q=>q.opts && q.ans.length===1 && q.q.length<=80 && q.opts[q.ans[0]].length<=45);
  if(units) pool=pool.filter(q=>units.includes(q.t));
  else { const act=UNITS.filter(u=>ust(u.id).st>0).map(u=>u.id); if(act.length) pool=pool.filter(q=>act.includes(q.t)); }
  return pool;
}
function startMemory(units){
  const pool=memPool(units); if(pool.length<4){ toast('אין מספיק שאלות לנושא הזה'); return; }
  const pairs=pool.map(q=>[scoreForPick(q),q]).sort((a,b)=>b[0]-a[0]).slice(0,6).map(x=>x[1]);
  const cards=shuffle(pairs.flatMap(q=>[{q,side:'q',txt:q.q},{q,side:'a',txt:q.opts[q.ans[0]]}]));
  cur='memory'; nav();
  const g={cards, open:[], found:0, moves:0, t0:Date.now(), pairs};
  $('#app').innerHTML=`<div class="card"><div class="top"><span>🃏 משחק זיכרון – מצאי לכל שאלה את התשובה שלה</span><span id="mv">0 מהלכים</span></div></div><div class="mem" id="mem">${cards.map((c,i)=>`<div class="mc" data-i="${i}"><div class="in"><div class="f">${c.side==='q'?'❓':'🎖️'}</div><div class="b ${c.side==='q'?'qq':''}">${esc(c.txt)}</div></div></div>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm ghost" id="home">יציאה</button></div>`;
  $('#home').onclick=()=>go('teacher');
  const els=[...document.querySelectorAll('.mc')];
  els.forEach(el=>el.onclick=()=>{
    const i=+el.dataset.i; if(g.open.length>=2 || el.classList.contains('flip')) return;
    el.classList.add('flip'); g.open.push(i);
    if(g.open.length===2){
      g.moves++; $('#mv').textContent=g.moves+' מהלכים';
      const [a,b]=g.open; const ca=g.cards[a], cb=g.cards[b];
      if(ca.q===cb.q && ca.side!==cb.side){ els[a].classList.add('done'); els[b].classList.add('done'); g.open=[]; g.found++; record(ca.q,true);
        if(g.found===g.pairs.length){ const sec=Math.round((Date.now()-g.t0)/1000); setTimeout(()=>{ $('#app').insertAdjacentHTML('afterbegin',`<div class="card center"><h2 style="justify-content:center">🎉 כל הזוגות נמצאו!</h2><div class="muted">${g.moves} מהלכים • ${sec} שניות</div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn" id="again">משחק נוסף</button></div></div>`); $('#again').onclick=()=>startMemory(units); window.scrollTo(0,0); },500); }
      } else setTimeout(()=>{ els[a].classList.remove('flip'); els[b].classList.remove('flip'); g.open=[]; },1100);
    }
  });
}

/* ---------- flashcards ---------- */
function startFlash(units){
  let pool=BANK.filter(q=>!units||units.includes(q.t));
  const due=pool.filter(q=>{const s=S.q[q.id]; return s&&s.d<=Date.now();});
  let deck = due.length>=5 ? shuffle(due).slice(0,20) : pool.map(q=>[scoreForPick(q),q]).sort((a,b)=>b[0]-a[0]).slice(0,15).map(x=>x[1]);
  cur='flash'; nav(); let i=0, known=0;
  const show=()=>{
    if(i>=deck.length){ $('#app').innerHTML=`<div class="card center"><h2 style="justify-content:center">⚡ סיימת את החבילה</h2><div class="big">${known}/${deck.length}</div><div class="muted">ידעת</div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn" id="again">חבילה נוספת</button><button class="btn ghost" id="home">חזרה</button></div></div>`; $('#again').onclick=()=>startFlash(units); $('#home').onclick=()=>go('home'); return; }
    const q=deck[i]; let flipped=false;
    $('#app').innerHTML=`<div class="card"><div class="top"><span>⚡ כרטיסיות • ${i+1}/${deck.length}</span><span class="pill">${esc(UMAP[q.t].name)}</span></div>
    <div class="flash" id="fc">${esc(q.q)}<br><br><span class="muted">(הקישי כדי לראות תשובה)</span></div>
    <div class="row" id="rate" style="justify-content:center;margin-top:12px;visibility:hidden"><button class="btn olive" id="y">ידעתי ✓</button><button class="btn" id="n">לא ידעתי</button></div>
    <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm ghost" id="home">יציאה</button></div></div>`;
    $('#home').onclick=()=>go('home');
    $('#fc').onclick=()=>{ if(flipped) return; flipped=true; $('#fc').innerHTML=`<div><div class="muted" style="font-weight:400">${esc(q.q)}</div><div style="margin-top:10px;color:var(--olive-dark)">${esc(answerText(q))}</div>${q.x?`<div class="src" style="font-weight:400">${esc(q.x)}</div>`:''}</div>`; $('#rate').style.visibility='visible'; };
    $('#y').onclick=()=>{ record(q,true); known++; i++; show(); };
    $('#n').onclick=()=>{ record(q,false); i++; show(); };
  };
  show();
}


/* ---------- סנכרון אוטומטי בענן (Firebase) ---------- */
// ההתקדמות נשמרת קודם כול במכשיר (localStorage). אחרי התחברות, כל שינוי עולה לענן
// ומגיע לשאר המכשירים בזמן אמת. כשמגיע מצב ממכשיר אחר – ממזגים (לא דורסים).
const CL={status:'off',user:null,last:0,err:'',busy:false};
let FBX=null, fauth=null, fdb=null, unsub=null, pushT=null, lastCloudCanon=null;
const DEV=(()=>{ try{ let d=localStorage.getItem('noa_dev'); if(!d){ d=Math.random().toString(36).slice(2,10); localStorage.setItem('noa_dev',d); } return d; }catch(e){ return 'x'; } })();
const cloudCfg=()=>{ const c=window.FB_CONFIG; return c&&c.apiKey&&c.projectId?c:null; };
const BUSY=()=>['quiz','exam','memory','flash'].includes(cur);
function cloudLabel(){
  if(CL.user){ if(CL.status==='err') return '⚠️ לא מסונכרן'; if(CL.status==='sync'||pushT) return '☁️ מסנכרן…'; return '☁️ מסונכרן'; }
  return '💾 נשמר במכשיר';
}
function refreshCloudUI(){ if(document.getElementById('welcome')) renderWelcome(); if(!BUSY() && (cur==='more'||cur==='home')) render(); else countdowns(); }
function errMsg(e){
  const c=(e&&e.code)||''; const M={
    'auth/popup-closed-by-user':'החלון נסגר לפני שההתחברות הסתיימה','auth/cancelled-popup-request':'החלון נסגר לפני שההתחברות הסתיימה',
    'auth/popup-blocked':'הדפדפן חסם את חלון ההתחברות. נסי שוב, או התחברי עם מייל וסיסמה',
    'auth/unauthorized-domain':'כתובת האתר לא מאושרת ב-Firebase (Authorized domains)',
    'auth/operation-not-allowed':'שיטת ההתחברות הזו לא הופעלה ב-Firebase',
    'auth/invalid-email':'כתובת המייל לא תקינה','auth/weak-password':'הסיסמה צריכה להיות באורך 6 תווים לפחות',
    'auth/wrong-password':'הסיסמה שגויה','auth/too-many-requests':'יותר מדי ניסיונות. נסי שוב בעוד כמה דקות',
    'auth/network-request-failed':'אין חיבור לאינטרנט כרגע','unavailable':'אין חיבור לאינטרנט כרגע – ננסה שוב אוטומטית',
    'permission-denied':'אין הרשאה לשמור בענן (כללי Firestore)'};
  return M[c]||('שגיאה: '+(c||(e&&e.message)||e));
}
function loadScript(src){ return new Promise((res,rej)=>{ const x=document.createElement('script'); x.src=src; x.onload=res; x.onerror=rej; document.head.appendChild(x); }); }
async function cloudInit(){
  const cfg=cloudCfg(); if(!cfg) return;
  CL.status='loading';
  try{ if(!window.FBSDK) await loadScript('fb.js?v=1'); }catch(e){ CL.status='err'; CL.err='לא הצלחתי לטעון את רכיב הסנכרון (אין אינטרנט?)'; refreshCloudUI(); return; }
  FBX=window.FBSDK; const app=FBX.initializeApp(cfg); fauth=FBX.getAuth(app); fdb=FBX.getFirestore(app);
  if(cfg.emulator){ FBX.connectAuthEmulator(fauth,'http://127.0.0.1:9099',{disableWarnings:true}); FBX.connectFirestoreEmulator(fdb,'127.0.0.1',8080); }
  FBX.onAuthStateChanged(fauth, u=>{ CL.user=u||null; if(unsub){ unsub(); unsub=null; } lastCloudCanon=null; if(u){ closeWelcome(true); startSync(u); } else { CL.status='out'; refreshCloudUI(); } });
}
const userRef=()=>FBX.doc(fdb,'users',CL.user.uid);
function slim(st){ const o={}; Object.keys(st).forEach(k=>{ if(k!=='plan') o[k]=st[k]; }); return o; }
async function startSync(u){
  CL.status='sync'; CL.err=''; refreshCloudUI();
  try{
    const snap=await FBX.getDoc(userRef());
    if(snap.exists()) applyRemote(JSON.parse(snap.data().s));
    await pushNow(true);
  }catch(e){ CL.status='err'; CL.err=errMsg(e); refreshCloudUI(); }
  unsub=FBX.onSnapshot(userRef(), snap=>{
    if(!snap.exists() || snap.metadata.hasPendingWrites) return;
    const d=snap.data(); CL.last=Date.now();
    if(d.dev!==DEV){ try{ applyRemote(JSON.parse(d.s)); }catch(e){} }
    CL.status='ok'; CL.err=''; countdowns(); if(cur==='more'&&!BUSY()) render();
  }, e=>{ CL.status='err'; CL.err=errMsg(e); refreshCloudUI(); });
}
function applyRemote(r){
  const remoteCanon=canon(Object.assign(defState(),r));
  const m=mergeStates(S,r); const before=canon(S); const keepPlan=S.plan;
  S=Object.assign(defState(),m); S.settings=Object.assign(defState().settings,S.settings||{}); S.plan=keepPlan;
  lastCloudCanon=remoteCanon; snapFields(); lastLocalCanon=canon(S);
  try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){}
  if(lastLocalCanon!==before){ buildPlan(); if(!BUSY()) render(); else countdowns(); }
  if(lastLocalCanon!==remoteCanon) queuePush(); // יש אצלנו משהו שעוד לא בענן
}
function queuePush(){ if(!CL.user) return; clearTimeout(pushT); pushT=setTimeout(()=>pushNow(),2500); countdowns(); }
window.__cloudQueue=queuePush;
async function pushNow(force){
  clearTimeout(pushT); pushT=null; if(!CL.user||!FBX) return;
  const c=canon(S); if(!force && c===lastCloudCanon){ CL.status='ok'; countdowns(); return; }
  if(force && c===lastCloudCanon) { CL.status='ok'; refreshCloudUI(); return; }
  try{
    await FBX.setDoc(userRef(),{s:JSON.stringify(slim(S)),dev:DEV,t:Date.now(),at:FBX.serverTimestamp()});
    lastCloudCanon=c; CL.status='ok'; CL.err=''; CL.last=Date.now();
  }catch(e){ CL.status='err'; CL.err=errMsg(e); }
  countdowns(); if(cur==='more'&&!BUSY()) render();
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden' && pushT) pushNow(); });

/* מיזוג שני מצבים: שום תשובה, סימון או דו"ח לא הולכים לאיבוד */
function mergeStates(a,b){
  a=a||{}; b=b||{};
  const ra=a.resetAt||0, rb=b.resetAt||0;
  if(ra!==rb) return JSON.parse(JSON.stringify(ra>rb?a:b)); // אחרי איפוס – המצב החדש מנצח
  const newer=((a.mt||0)>(b.mt||0)) || ((a.mt||0)===(b.mt||0) && stable(slim(a))>=stable(slim(b))) ? a : b;
  const o={v:Math.max(a.v||1,b.v||1)}; if(ra) o.resetAt=ra;
  const ma=a.mts||{}, mb=b.mts||{};
  new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{ if(UNION_KEYS.has(k)) return;
    const ta=ma[k]||0, tb=mb[k]||0; const useA = ta!==tb ? ta>tb : stable(a[k])>=stable(b[k]);
    const v=useA?a[k]:b[k]; if(v!==undefined) o[k]=JSON.parse(JSON.stringify(v)); });
  o.mts={}; new Set([...Object.keys(ma),...Object.keys(mb)]).forEach(k=>o.mts[k]=Math.max(ma[k]||0,mb[k]||0));
  // שאלות: הרשומה עם יותר תשובות (ואז האחרונה)
  o.q={}; const kq=new Set([...Object.keys(a.q||{}),...Object.keys(b.q||{})]);
  kq.forEach(k=>{ const x=(a.q||{})[k], y=(b.q||{})[k]; if(!x||!y){ o.q[k]=x||y; return; }
    const sc=r=>[r.n||0,r.l||0,r.c||0]; const [p,q]=[sc(x),sc(y)];
    o.q[k] = (p[0]!==q[0]?p[0]>q[0]:p[1]!==q[1]?p[1]>q[1]:p[2]!==q[2]?p[2]>q[2]:stable(x)>=stable(y)) ? x : y; });
  // נושאים: הסימון האחרון
  o.units={}; new Set([...Object.keys(a.units||{}),...Object.keys(b.units||{})]).forEach(k=>{ const x=(a.units||{})[k], y=(b.units||{})[k];
    if(!x||!y){ o.units[k]=x||y; return; } o.units[k]=((x.at||0)!==(y.at||0)?(x.at||0)>(y.at||0):(x.st||0)>=(y.st||0))?x:y; });
  // יומן יומי: המקסימום לכל יום
  // יומן יומי: מסכמים את הספירה של כל מכשיר (ומה שנספר לפני שהיה פירוק לפי מכשיר)
  const sumBy=(B,f)=>Object.values(B||{}).reduce((t,v)=>t+(v[f]||0),0);
  o.log={}; new Set([...Object.keys(a.log||{}),...Object.keys(b.log||{})]).forEach(k=>{ const x=(a.log||{})[k]||{}, y=(b.log||{})[k]||{};
    const by={}; [x.by||{},y.by||{}].forEach(B=>Object.entries(B).forEach(([d,v])=>{ const p=by[d]||{}; const r={}; ['q','c','min'].forEach(f=>{ const m=Math.max(p[f]||0,v[f]||0); if(m) r[f]=m; }); by[d]=r; }));
    const L={by}; ['q','c','min'].forEach(f=>{ const leg=Math.max((x[f]||0)-sumBy(x.by,f),(y[f]||0)-sumBy(y.by,f),0); L[f]=leg+sumBy(by,f); });
    o.log[k]=L; });
  // היסטוריית הצלחה לפי נושא: הארוכה יותר
  o.uh={}; new Set([...Object.keys(a.uh||{}),...Object.keys(b.uh||{})]).forEach(k=>{ const x=(a.uh||{})[k]||[], y=(b.uh||{})[k]||[]; o.uh[k]=(x.length!==y.length?x.length>y.length:x.join('')>=y.join(''))?x:y; });
  // מבחנים, דו"חות והמלצות: איחוד
  const uni=(xa,xb,key,pickf)=>{ const m=new Map(); (xa||[]).concat(xb||[]).forEach(x=>{ const k=key(x); const p=m.get(k); m.set(k, p?pickf(p,x):x); }); return [...m.values()]; };
  o.exams=uni(a.exams,b.exams,e=>e.date+'|'+e.n,(p,x)=>p).sort((x,y)=>x.date-y.date);
  o.reports=uni(a.reports,b.reports,r=>r.id,(p,x)=>p).sort((x,y)=>x.id-y.id);
  o.props=uni(a.props,b.props,p=>p.id,(p,x)=>{ if(p.status===x.status) return p; if(p.status==='pending') return x; if(x.status==='pending') return p; return (newer.props||[]).find(z=>z.id===p.id)||p; }).sort((x,y)=>x.id-y.id);
  o.created=Math.min(a.created||Date.now(),b.created||Date.now());
  o.mt=Math.max(a.mt||0,b.mt||0); o.saved=Math.max(a.saved||0,b.saved||0);
  return o;
}
/* מסך פתיחה בכניסה הראשונה למכשיר: כניסה עם Google (מומלץ), מייל, או המשך בלי חשבון */
function showWelcome(){
  if(!cloudCfg() || S.welcomed || CL.user || document.getElementById('welcome')) return;
  const w=document.createElement('div'); w.id='welcome'; w.className='welcome'; document.body.appendChild(w); renderWelcome();
}
function renderWelcome(){
  const w=document.getElementById('welcome'); if(!w) return; const ready=!!FBX && CL.status!=='loading';
  const keepE=(w.querySelector('#cEmail')||{}).value;
  w.innerHTML=`<div class="wbox">
    <div class="tag">♥</div>
    <h2>ברוכה הבאה, ${esc(S.settings.name)}!</h2>
    <p>כאן מתחילים את המסלול למבחן המקראות. כדי שההתקדמות תישמר ותתעדכן <b>בזמן אמת בין הטלפון למחשב</b>, היכנסי עם חשבון Google. בכל מכשיר נכנסים עם אותו חשבון.</p>
    ${CL.err?`<div class="alert warn">${esc(CL.err)}</div>`:''}
    ${CL.status==='err'&&!FBX?`<div class="alert warn">${esc(CL.err||'אין חיבור כרגע')}</div>`:''}
    <button class="btn gbtn" data-cg="1" ${ready?'':'disabled'}><span class="g">G</span>${ready?'כניסה עם Google':'טוען…'}</button>
    <details ${CL.formOpen?'open':''}><summary>כניסה עם מייל וסיסמה</summary>
      <input type="email" id="cEmail" placeholder="מייל" autocomplete="email" dir="ltr" value="${esc(keepE||CL.email||'')}">
      <input type="password" id="cPass" placeholder="סיסמה (6 תווים לפחות)" autocomplete="current-password" dir="ltr">
      <div class="row"><button class="btn sm olive" data-cem="1" ${ready?'':'disabled'}>כניסה / יצירת חשבון</button><button class="btn sm ghost" data-creset="1" ${ready?'':'disabled'}>שכחתי סיסמה</button></div>
    </details>
    <button class="linkbtn" id="wskip">המשך בלי חשבון (ההתקדמות תישמר רק במכשיר הזה)</button>
  </div>`;
  bindCloud(w);
  w.querySelector('#wskip').onclick=()=>closeWelcome(false);
}
function closeWelcome(signed){
  const w=document.getElementById('welcome'); if(!w && S.welcomed) return;
  if(w) w.remove(); if(!S.welcomed){ S.welcomed=signed?'google':'skip'; save(); }
  if(!signed) toast('אפשר להתחבר בכל רגע מלשונית "עוד"');
}
function cloudPromptHTML(){
  if(!cloudCfg() || CL.user || CL.status!=='out' || S.cloudLater) return '';
  return `<div class="card cloud"><h3>☁️ שההתקדמות תעבור לבד בין הטלפון למחשב?</h3><div class="muted">מתחברים פעם אחת בכל מכשיר – ומשם הכול מסתנכרן אוטומטית.</div>
   <div class="row" style="margin-top:8px"><button class="btn sm" data-cg="1">התחברות עם Google</button><button class="btn sm ghost" data-go="more">עם מייל וסיסמה</button><button class="btn sm ghost" data-clater="1">לא עכשיו</button></div></div>`;
}
function cloudCardHTML(){
  if(!cloudCfg()) return '';
  let h=`<div class="card cloud"><h2>☁️ סנכרון אוטומטי בין המכשירים</h2>`;
  if(CL.user){
    const who=CL.user.email||CL.user.displayName||'';
    h+=`<div class="row"><span class="pill ok">מחוברת${who?' • '+esc(who):''}</span><span class="pill">${CL.status==='err'?'⚠️ לא מסונכרן':CL.status==='sync'||pushT?'מסנכרן…':'✓ מסונכרן'}${CL.last?' • '+new Date(CL.last).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}):''}</span></div>
     ${CL.err?`<div class="alert warn" style="margin-top:8px">${esc(CL.err)}</div>`:''}
     <div class="muted" style="margin-top:6px">כל תשובה, סימון נושא ודו"ח נשמרים בענן ומגיעים לשאר המכשירים שבהם התחברת עם אותו חשבון.</div>
     <div class="row" style="margin-top:8px"><button class="btn sm ghost" data-csync="1">סנכרון עכשיו</button><button class="btn sm ghost" data-cout="1">התנתקות</button></div>`;
  } else if(CL.status==='loading'||CL.status==='off'){
    h+=`<div class="muted">טוען…</div>`;
  } else {
    h+=`<div class="muted">מתחברים פעם אחת בכל מכשיר (טלפון ומחשב) עם אותו חשבון – וההתקדמות עוברת לבד, בזמן אמת. מה שכבר יש במכשיר הזה יתמזג לענן.</div>
     ${CL.err?`<div class="alert warn" style="margin-top:8px">${esc(CL.err)}</div>`:''}
     <div class="row" style="margin-top:10px"><button class="btn" data-cg="1">התחברות עם Google</button></div>
     <details style="margin-top:10px" ${CL.formOpen?'open':''}><summary>או עם מייל וסיסמה</summary>
      <input type="email" id="cEmail" placeholder="מייל" autocomplete="email" style="margin-top:8px" dir="ltr" value="${esc(CL.email||'')}">
      <input type="password" id="cPass" placeholder="סיסמה (6 תווים לפחות)" autocomplete="current-password" style="margin-top:6px" dir="ltr">
      <div class="row" style="margin-top:8px"><button class="btn sm olive" data-cem="1">כניסה / יצירת חשבון</button><button class="btn sm ghost" data-creset="1">שכחתי סיסמה</button></div>
     </details>`;
  }
  return h+`</div>`;
}
async function cloudAct(fn){ if(CL.busy) return; CL.busy=true; CL.err=''; try{ await fn(); }catch(e){ CL.err=errMsg(e); if(CL.status!=='ok') CL.status='out'; refreshCloudUI(); toast(CL.err); } finally{ CL.busy=false; } }
function bindCloud(root){
  root.querySelectorAll('[data-cg]').forEach(b=>b.onclick=()=>cloudAct(async()=>{ if(!FBX) throw {message:'רכיב הסנכרון עוד נטען, נסי שוב בעוד רגע'}; const pr=new FBX.GoogleAuthProvider(); pr.setCustomParameters({prompt:'select_account'}); await FBX.signInWithPopup(fauth,pr); toast('מחוברת ✓ ההתקדמות מסתנכרנת'); }));
  root.querySelectorAll('[data-clater]').forEach(b=>b.onclick=()=>{ S.cloudLater=1; save(); render(); });
  root.querySelectorAll('[data-cout]').forEach(b=>b.onclick=()=>cloudAct(async()=>{ await pushNow(); await FBX.signOut(fauth); toast('התנתקת. ההתקדמות נשארת במכשיר'); }));
  root.querySelectorAll('[data-csync]').forEach(b=>b.onclick=()=>cloudAct(async()=>{ await pushNow(true); toast('מסונכרן ✓'); }));
  const em=root.querySelector('[data-cem]'); if(em) em.onclick=()=>cloudAct(async()=>{
    const e=$('#cEmail').value.trim(), p=$('#cPass').value; CL.formOpen=1; CL.email=e; if(!e||!p) throw {message:'צריך מייל וסיסמה'};
    try{ await FBX.signInWithEmailAndPassword(fauth,e,p); }
    catch(err){
      if(!['auth/invalid-credential','auth/user-not-found','auth/invalid-login-credentials'].includes(err.code)) throw err;
      try{ await FBX.createUserWithEmailAndPassword(fauth,e,p); toast('נוצר חשבון חדש ✓'); }
      catch(e2){ if(e2.code==='auth/email-already-in-use') throw {code:'auth/wrong-password'}; throw e2; }
    }
    toast('מחוברת ✓ ההתקדמות מסתנכרנת');
  });
  const rs=root.querySelector('[data-creset]'); if(rs) rs.onclick=()=>cloudAct(async()=>{ const e=$('#cEmail').value.trim(); if(!e) throw {message:'כתבי קודם את המייל'}; await FBX.sendPasswordResetEmail(fauth,e); toast('נשלח מייל לאיפוס סיסמה'); });
}

/* ---------- boot ---------- */
ensurePlan(); render();
cloudInit(); showWelcome();
window.__noa={parseTell,openBlockForm,daySlots,windowsFor,generateReport,mastery,mergeStates,canon,S:()=>S,CL};
if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost')){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
})();
