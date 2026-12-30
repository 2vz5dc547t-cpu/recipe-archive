(() => {
'use strict';
const el=id=>document.getElementById(id);
const make=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n};
const KEY='bookArchive.tracker.v1',UNITS={pages:'Seiten',minutes:'Minuten',days:'Lesetage',books:'Bücher'};
const METRIC_NAMES={pages:'Seiten lesen',minutes:'Minuten lesen',days:'Lesetage',books:'Bücher beenden'};
const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const dateKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dateKey(new Date());
const asDate=k=>new Date(Number(k.slice(0,4)),Number(k.slice(5,7))-1,Number(k.slice(8,10)),12);
const shiftDay=(k,n)=>{let d=asDate(k);d.setDate(d.getDate()+n);return dateKey(d)};
const monthKey=k=>k.slice(0,7);
const monthText=k=>MONTHS[Number(k.slice(5,7))-1]+' '+k.slice(0,4);
const fullDate=k=>asDate(k).toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const shortDate=k=>asDate(k).toLocaleDateString('de-DE',{day:'numeric',month:'short'});
const firstOf=k=>k+'-01';
const nextMonth=(k,n)=>{let d=asDate(firstOf(k));d.setMonth(d.getMonth()+n);return monthKey(dateKey(d))};
const monthEnd=k=>shiftDay(firstOf(nextMonth(k,1)),-1);
const weekStart=k=>shiftDay(k,-((asDate(k).getDay()+6)%7));
const uniqueId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const num=v=>Math.max(0,Math.floor(Number(v)||0));
const safeText=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const validDate=k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)&&dateKey(asDate(k))===k;
const empty=()=>({version:1,logs:[],daily:null,weekly:null,monthly:[]});
function normalizeGoal(g,scope){if(!g||!Object.hasOwn(UNITS,g.metric)||!Number.isInteger(g.target)||g.target<1||g.target>1000000)return null;return {id:safeText(g.id,120)||uniqueId(),metric:g.metric,target:g.target,name:safeText(g.name,60),...(scope==='month'?{month:g.month}:{})}}
function normalize(data){
 if(!data||typeof data!=='object')throw Error('Ungültiger Tracker');
 const out=empty();out.daily=normalizeGoal(data.daily,'day');out.weekly=normalizeGoal(data.weekly,'week');
 if(Array.isArray(data.logs))for(const l of data.logs.slice(0,50000)){if(!l||!validDate(l.date)||!l.id||!l.bookId||!l.title)continue;out.logs.push({id:safeText(l.id,120),bookId:safeText(l.bookId,200),title:safeText(l.title,160),author:safeText(l.author,120),date:l.date,pages:Math.min(100000,num(l.pages)),minutes:Math.min(1440,num(l.minutes)),finished:!!l.finished,note:safeText(l.note,1000),created:num(l.created)})}
 if(Array.isArray(data.monthly))for(const g of data.monthly.slice(0,5000)){if(!g||!validDate(g.month+'-01'))continue;const n=normalizeGoal(g,'month');if(n)out.monthly.push(n)}
 out.logs=[...new Map(out.logs.map(l=>[l.id,l])).values()];out.monthly=[...new Map(out.monthly.map(g=>[g.id,g])).values()];return out
}
let state=empty(),storageMessage='',screen='library',shownMonth=monthKey(today()),selectedDay=today(),editingLog='',editingGoal=null;
try{const raw=localStorage.getItem(KEY);if(raw)state=normalize(JSON.parse(raw))}catch(e){storageMessage='Die Tracker-Daten konnten nicht gelesen werden. Bitte prüfe deinen Gerätespeicher.'}
function setAlert(message=''){el('trackerAlert').textContent=message||storageMessage}
function persist(next){try{localStorage.setItem(KEY,JSON.stringify(next));state=next;storageMessage='';window.ArchiveBackup?.changed('book');return true}catch(e){storageMessage='Speichern nicht möglich. Prüfe den freien Gerätespeicher.';setAlert();return false}}
function clone(){return JSON.parse(JSON.stringify(state))}
function logsBetween(from,to){return state.logs.filter(l=>l.date>=from&&l.date<=to)}
function score(logs,metric){if(metric==='days')return new Set(logs.map(l=>l.date)).size;if(metric==='books')return new Set(logs.filter(l=>l.finished).map(l=>l.bookId)).size;return logs.reduce((sum,l)=>sum+(l[metric]||0),0)}
function currentAndBest(){const days=new Set(state.logs.map(l=>l.date).filter(k=>k<=today()));let k=today();if(!days.has(k))k=shiftDay(k,-1);let current=0;while(days.has(k)){current++;k=shiftDay(k,-1)}const year=today().slice(0,4);let previous='',run=0,best=0;for(const day of [...days].filter(d=>d.startsWith(year+'-')).sort()){run=previous&&shiftDay(previous,1)===day?run+1:1;best=Math.max(run,best);previous=day}return {current,best}}
function button(cls,label,fn){const b=make('button',cls,label);b.type='button';b.onclick=fn;return b}
function unit(metric,v){return metric==='days'&&v===1?'Lesetag':metric==='books'&&v===1?'Buch':metric==='minutes'&&v===1?'Minute':metric==='pages'&&v===1?'Seite':UNITS[metric]}
function goalTitle(g){return g.name||g.target+' '+unit(g.metric,g.target)}
function liveBook(id){return books.find(b=>b.id===id)}
function miniCover(log,cls='calendar-cover'){
 const b=liveBook(log.bookId);
 if(b&&validCover(b.cover)){const img=make('img',cls);img.src=b.cover;img.alt='';img.loading='lazy';return img}
 const n=make('span','calendar-cover-fallback',(b?.title||log.title).trim().slice(0,2).toUpperCase());if(b)n.style.backgroundColor=safeColor(b.color);return n
}
const ns='http://www.w3.org/2000/svg';
function circle(svg,cls,attrs){const n=document.createElementNS(ns,'circle');n.setAttribute('class',cls);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n}
function ring(scope,title,range,goal,from,to,color){
 const node=make('article','ring-card'),info=make('div','ring-info'),visual=make('div','ring-visual');visual.style.setProperty('--ring-color',color);
 const count=goal?score(logsBetween(from,to),goal.metric):0,frac=goal?Math.min(1,count/goal.target):0;
 info.append(make('h2','',title),make('p','',range),button('track-plain',goal?'Ziel ändern':'Ziel setzen',()=>openGoal(scope)));
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
 circle(svg,'ring-track',{cx:50,cy:50,r:41,fill:'none','stroke-width':9});
 circle(svg,'ring-fill',{cx:50,cy:50,r:41,fill:'none','stroke-width':9,'stroke-linecap':'round',pathLength:100,'stroke-dasharray':frac?String(frac*100)+' 100':'0 100'});
 const label=make('div','ring-label');label.append(make('strong','',goal?count+'/'+goal.target:'– / –'),make('small','',goal?UNITS[goal.metric]:'kein Ziel'));visual.append(svg,label);visual.setAttribute('aria-label',goal?count+' von '+goal.target+' '+UNITS[goal.metric]:'Noch kein Ziel');node.append(info,visual);return node
}
function renderRings(){
 const now=today(),monday=weekStart(now),sunday=shiftDay(monday,6),parent=el('trackerRings');parent.replaceChildren(ring('day','Heute',shortDate(now),state.daily,now,now,'#467e59'),ring('week','Diese Woche',shortDate(monday)+' – '+shortDate(sunday),state.weekly,monday,sunday,'#4286a8'))
}
function renderCalendar(){
 el('trackerMonth').textContent=monthText(shownMonth);const st=currentAndBest();el('trackerStreak').textContent=st.current+' '+(st.current===1?'Tag':'Tage')+' in Folge · Rekord '+st.best+' '+(st.best===1?'Tag':'Tage')+' '+today().slice(0,4);
 const monthLogs=logsBetween(firstOf(shownMonth),monthEnd(shownMonth)),summary=el('trackerMonthSummary');summary.replaceChildren(...['days','pages','minutes','books'].map(k=>{const n=score(monthLogs,k);return make('span','summary-chip',n+' '+unit(k,n))}));
 const cells=el('trackerCalendar');cells.replaceChildren();let start=asDate(firstOf(shownMonth)),offset=(start.getDay()+6)%7,last=Number(monthEnd(shownMonth).slice(-2));for(let i=0;i<offset;i++)cells.append(make('span','calendar-blank'));
 const byDay=new Map();for(const log of monthLogs){if(!byDay.has(log.date))byDay.set(log.date,[]);byDay.get(log.date).push(log)}
 for(let i=1;i<=last;i++){
  const day=shownMonth+'-'+String(i).padStart(2,'0'),logs=byDay.get(day)||[],b=button('calendar-day'+(logs.length?' is-reading':'')+(day===today()?' is-today':'')+(day>today()?' is-future':''),'',()=>{selectedDay=day;renderCalendar();renderDay()});
  b.setAttribute('aria-pressed',String(day===selectedDay));b.setAttribute('aria-label',fullDate(day)+(logs.length?', '+logs.length+' Leseeinträge':', keine Leseeinträge'));
  b.append(make('span','day-number',String(i)));if(logs.length){const distinct=[...new Map(logs.map(l=>[l.bookId,l])).values()],covers=make('div','day-covers');for(const l of distinct.slice(0,2))covers.append(miniCover(l));b.append(covers);if(distinct.length>2)b.append(make('span','day-multiple','+'+(distinct.length-2)))}cells.append(b)
 }
}
function renderDay(){
 const parent=el('trackerDayEntries');parent.replaceChildren();el('trackerDayTitle').textContent=selectedDay===today()?'Heute, '+shortDate(selectedDay):fullDate(selectedDay);el('logSelected').disabled=selectedDay>today();
 const entries=state.logs.filter(l=>l.date===selectedDay).sort((a,b)=>a.created-b.created);
 if(!entries.length){parent.append(make('p','tracker-empty',selectedDay>today()?'Für zukünftige Tage können noch keine Einträge angelegt werden.':'Für diesen Tag ist noch keine Lesezeit eingetragen.'));return}
 for(const log of entries){
  const row=make('article','entry-row'),cover=make('div','entry-cover'),b=liveBook(log.bookId);
  if(b&&validCover(b.cover)){let img=make('img');img.src=b.cover;img.alt='';cover.append(img)}else cover.append(make('span','',log.title.slice(0,2).toUpperCase()));
  const meta=make('div','entry-meta');meta.append(make('h4','',b?.title||log.title),make('p','',[log.pages?log.pages+' '+unit('pages',log.pages):'',log.minutes?log.minutes+' '+unit('minutes',log.minutes):'',log.finished?'Buch beendet':''].filter(Boolean).join(' · ')||'Gelesen'));
  if(log.note)meta.append(make('p','entry-note',log.note));const edit=button('entry-edit','Bearbeiten',()=>openLog(log.date,log.bookId,log.id));row.append(cover,meta,edit);parent.append(row)
 }
}
function renderMonthly(){
 el('trackerGoalMonth').textContent=monthText(shownMonth);const parent=el('trackerMonthlyGoals');parent.replaceChildren();const goals=state.monthly.filter(g=>g.month===shownMonth),logs=logsBetween(firstOf(shownMonth),monthEnd(shownMonth));
 if(!goals.length){parent.append(make('p','tracker-empty','Lege ein Monatsziel fest. Wenn du es erreichst, wird deine erste Postkarte freigeschaltet.'));return}
 for(const g of goals){const n=score(logs,g.metric),earned=n>=g.target,article=make('article','month-goal'+(earned?' is-earned':'')),head=make('div','month-goal-head'),copy=make('div');copy.append(make('h3','',goalTitle(g)),make('small','',METRIC_NAMES[g.metric]));const edit=button('goal-edit','✎',()=>openGoal('month',g.id));edit.setAttribute('aria-label','Ziel bearbeiten: '+goalTitle(g));head.append(copy,edit);const bar=make('div','goal-bar'),fill=make('i');fill.style.width=Math.min(100,n/g.target*100)+'%';bar.append(fill);const lbl=make('div','goal-progress-label');lbl.append(make('span','',n+' / '+g.target+' '+UNITS[g.metric]),make('span',earned?'goal-earned':'',earned?'✓ Erreicht':Math.floor(n/g.target*100)+' %'));article.append(head,bar,lbl);parent.append(article)}
}
function earnedGoals(){return state.monthly.filter(g=>score(logsBetween(firstOf(g.month),monthEnd(g.month)),g.metric)>=g.target).sort((a,b)=>b.month.localeCompare(a.month))}
function renderWall(){
 const all=earnedGoals(),parent=el('trackerWallCards');parent.replaceChildren();el('wallCount').textContent=all.length+' '+(all.length===1?'Karte':'Karten');
 if(!all.length){const emptyCard=make('div','wall-empty');const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 40 40');const path=document.createElementNS(ns,'path');path.setAttribute('d','M4 10h32v22H4zM4 10l16 13 16-13M27 5h9v10');svg.append(path);const copy=make('div');copy.append(make('strong','','Platz für deine erste Postkarte'),make('p','','Erreiche ein Monatsziel und sammle hier deine Lesemomente.'));emptyCard.append(svg,copy);parent.append(emptyCard);return}
 const groups=new Map();for(const g of all){if(!groups.has(g.month))groups.set(g.month,[]);groups.get(g.month).push(g)}
 for(const [month,goals] of groups){const group=make('section','wall-month'),grid=make('div','postcard-grid');group.append(make('h3','',monthText(month)));for(const [i,g] of goals.entries()){
  const idx=(Number(month.slice(5,7))-1+i*3)%12,card=make('article','postcard'),art=make('div','postcard-art'),caption=make('div','postcard-caption');
  art.style.setProperty('--post-position',(idx%3)*50+'% '+Math.floor(idx/3)*(100/3)+'%');art.append(make('span','',MONTHS[Number(month.slice(5,7))-1]+' '+month.slice(0,4)));caption.append(make('strong','',goalTitle(g)),make('small','','✓ Monatsziel erreicht'));card.append(art,caption);card.setAttribute('aria-label',monthText(month)+', '+goalTitle(g)+' erreicht');grid.append(card)
 }group.append(grid);parent.append(group)}
}
function renderTracker(){if(screen!=='tracker')return;renderRings();renderCalendar();renderDay();renderMonthly();renderWall();setAlert()}
window.renderReadingTracker=renderTracker;
function selectScreen(next,scroll=true){screen=next;document.body.dataset.screen=screen;el('libraryScreen').classList.toggle('hidden',screen==='tracker');el('trackerScreen').classList.toggle('hidden',screen==='library');el('libraryMode').setAttribute('aria-pressed',String(screen==='library'));el('trackerMode').setAttribute('aria-pressed',String(screen==='tracker'));el('add').textContent=screen==='tracker'?'＋ Eintrag':'＋ Buch';if(screen==='tracker')renderTracker();else render();if(scroll)window.scrollTo({top:0,behavior:'auto'});try{const url=new URL(location.href);url.hash=screen==='tracker'?'tracker':'';history.replaceState(null,'',url)}catch(e){}}
el('libraryMode').onclick=()=>selectScreen('library');el('trackerMode').onclick=()=>selectScreen('tracker');
el('add').onclick=()=>screen==='tracker'?openLog(selectedDay>today()?today():selectedDay):openForm();
el('monthPrev').onclick=()=>changeMonth(-1);el('monthNext').onclick=()=>changeMonth(1);
function changeMonth(dir){shownMonth=nextMonth(shownMonth,dir);selectedDay=shownMonth===monthKey(today())?today():firstOf(shownMonth);renderTracker()}
el('trackerToday').onclick=()=>{shownMonth=monthKey(today());selectedDay=today();renderTracker()};
el('logSelected').onclick=()=>openLog(selectedDay);el('addMonthlyGoal').onclick=()=>openGoal('month');
window.openReadingLogForBook=id=>{shownMonth=monthKey(today());selectedDay=today();selectScreen('tracker');openLog(today(),id)};
function openLog(day,bookId='',id=''){
 if(!storageReady){setAlert('Die Bibliothek wird noch geladen. Versuche es gleich erneut.');return}
 if(day>today())day=today();editingLog=id;const log=state.logs.find(l=>l.id===id);el('readingLogForm').reset();el('readingLogTitle').textContent=log?'Leseeintrag bearbeiten':'Leseeintrag';el('logDate').max=today();el('logDate').value=log?.date||day;const select=el('logBook');select.replaceChildren();const placeholder=make('option','',books.length?'Buch auswählen …':'Noch keine Bücher angelegt');placeholder.value='';placeholder.disabled=true;select.append(placeholder);
 const orderStatus={current:0,list:1,read:2};for(const b of [...books].sort((a,b)=>orderStatus[a.status]-orderStatus[b.status]||a.title.localeCompare(b.title,'de'))){const o=make('option','',b.title+' · '+b.author);o.value=b.id;select.append(o)}
 if(log&&!liveBook(log.bookId)){const o=make('option','',log.title+' (nicht mehr in Bibliothek)');o.value=log.bookId;select.append(o)}
 select.value=log?.bookId||bookId||'';el('logPages').value=log?.pages||'';el('logMinutes').value=log?.minutes||'';el('logFinished').checked=!!log?.finished;el('logNote').value=log?.note||'';el('logError').textContent='';el('deleteReadingLog').classList.toggle('hidden',!log);el('saveReadingLog').disabled=!books.length&&!log;el('readingLogDialog').showModal();el('readingLogDialog').querySelector('.tracker-form-body').scrollTop=0
}
el('closeReadingLog').onclick=()=>el('readingLogDialog').close();
el('logAddBook').onclick=()=>{el('readingLogDialog').close();selectScreen('library');openForm()};
el('readingLogForm').onsubmit=e=>{
 e.preventDefault();const d=el('logDate').value,id=el('logBook').value,old=state.logs.find(l=>l.id===editingLog),b=liveBook(id);
 if(!validDate(d)||d>today()||(!b&&(!old||old.bookId!==id))){el('logError').textContent='Bitte ein vorhandenes Buch und ein gültiges Datum auswählen.';return}
 const log={id:old?.id||uniqueId(),bookId:id,title:b?.title||old.title,author:b?.author||old.author,date:d,pages:num(el('logPages').value),minutes:num(el('logMinutes').value),finished:el('logFinished').checked,note:el('logNote').value.trim(),created:old?.created||Date.now()};
 const next=clone();next.logs=next.logs.filter(l=>l.id!==log.id);next.logs.push(log);const previously=earnedGoals().map(g=>g.id);
 if(!persist(next)){el('logError').textContent=storageMessage;return}
 selectedDay=d;shownMonth=monthKey(d);el('readingLogDialog').close();renderTracker();const unlocked=earnedGoals().filter(g=>!previously.includes(g.id)).length;setAlert(unlocked?unlocked+' '+(unlocked===1?'neue Postkarte freigeschaltet!':'neue Postkarten freigeschaltet!'):'Leseeintrag gespeichert.')
};
el('deleteReadingLog').onclick=()=>{if(!editingLog||!confirm('Diesen Leseeintrag löschen? Deine Ziele werden entsprechend neu berechnet.'))return;const next=clone();next.logs=next.logs.filter(l=>l.id!==editingLog);if(persist(next)){el('readingLogDialog').close();renderTracker();setAlert('Eintrag gelöscht.')}else el('logError').textContent=storageMessage};
function goalLimits(){const metric=el('goalMetric').value,scope=editingGoal.scope;el('goalTarget').max=metric==='days'?(scope==='day'?1:scope==='week'?7:Number(monthEnd(editingGoal.month).slice(-2))):1000000}
function openGoal(scope,id=''){
 const old=scope==='day'?state.daily:scope==='week'?state.weekly:state.monthly.find(g=>g.id===id);
 editingGoal={scope,id:old?.id||'',month:scope==='month'?(old?.month||shownMonth):''};el('readingGoalForm').reset();el('readingGoalTitle').textContent=scope==='day'?'Tagesziel':scope==='week'?'Wochenziel':'Monatsziel';el('goalPeriod').textContent=scope==='day'?'Wiederholt sich jeden Tag':scope==='week'?'Wiederholt sich Montag bis Sonntag':monthText(editingGoal.month);el('goalMetric').value=old?.metric||'pages';el('goalTarget').value=old?.target||'';el('goalTarget').placeholder=scope==='day'?'z. B. 20':scope==='week'?'z. B. 100':'z. B. 300';el('goalName').value=old?.name||'';el('goalNameField').classList.toggle('hidden',scope!=='month');el('goalHint').textContent=scope==='month'?'Für dieses Ziel erscheint bei Erreichen eine eigene Postkarte.':'Dein Fortschrittsring zählt automatisch deine passenden Leseeinträge.';el('goalError').textContent='';el('deleteReadingGoal').classList.toggle('hidden',!old);goalLimits();el('readingGoalDialog').showModal()
}
el('goalMetric').onchange=goalLimits;el('closeReadingGoal').onclick=()=>el('readingGoalDialog').close();
el('readingGoalForm').onsubmit=e=>{
 e.preventDefault();if(!editingGoal)return;const {scope,id,month}=editingGoal,goal={id:id||uniqueId(),metric:el('goalMetric').value,target:Number(el('goalTarget').value),name:scope==='month'?el('goalName').value.trim():''};if(scope==='month')goal.month=month;
 if(!normalizeGoal(goal,scope)||goal.target>Number(el('goalTarget').max)){el('goalError').textContent='Bitte einen gültigen Zielwert eingeben.';return}
 const previously=earnedGoals().map(g=>g.id),next=clone();if(scope==='day')next.daily=goal;else if(scope==='week')next.weekly=goal;else{next.monthly=next.monthly.filter(g=>g.id!==goal.id);next.monthly.push(goal)}
 if(!persist(next)){el('goalError').textContent=storageMessage;return}el('readingGoalDialog').close();renderTracker();const unlocked=earnedGoals().filter(g=>!previously.includes(g.id)).length;setAlert(unlocked?'Neue Postkarte freigeschaltet!':'Ziel gespeichert.')
};
el('deleteReadingGoal').onclick=()=>{if(!editingGoal||!confirm('Dieses Ziel entfernen? Eine zugehörige Postkarte wird ebenfalls entfernt.'))return;const next=clone();if(editingGoal.scope==='day')next.daily=null;else if(editingGoal.scope==='week')next.weekly=null;else next.monthly=next.monthly.filter(g=>g.id!==editingGoal.id);if(persist(next)){el('readingGoalDialog').close();renderTracker()}else el('goalError').textContent=storageMessage};
window.getReadingTrackerBackup=()=>clone();
window.replaceReadingTrackerBackup=data=>{const incoming=normalize(data);if(!persist(incoming))throw Error(storageMessage);renderTracker()};
window.mergeReadingTrackerBackup=data=>{const incoming=normalize(data),next=clone();next.logs=[...new Map([...next.logs,...incoming.logs].map(l=>[l.id,l])).values()];next.monthly=[...new Map([...next.monthly,...incoming.monthly].map(g=>[g.id,g])).values()];if(incoming.daily)next.daily=incoming.daily;if(incoming.weekly)next.weekly=incoming.weekly;if(!persist(next))throw Error(storageMessage);renderTracker()};
window.addEventListener('storage',e=>{if(e.key!==KEY)return;try{state=e.newValue?normalize(JSON.parse(e.newValue)):empty();renderTracker()}catch(error){setAlert('Die Tracker-Daten konnten nicht aktualisiert werden.')}});
window.addEventListener('focus',()=>{if(screen==='tracker')renderTracker()});
selectScreen(location.hash==='#tracker'?'tracker':'library',false);
})();
