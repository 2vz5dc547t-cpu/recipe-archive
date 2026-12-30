/* Local backup transfer: iCloud Drive is selected by the user in the system file UI. */
(() => {
 'use strict';
 const names={book:'Book-Archive',recipe:'Recipe-Archive',wedding:'Wedding-Archive'};
 const key=id=>'personalArchive.backupStatus.v1.'+id;
 const read=id=>{try{return JSON.parse(localStorage.getItem(key(id))||'{}')||{}}catch{return {}}};
 const write=(id,data)=>{try{localStorage.setItem(key(id),JSON.stringify(data))}catch{} refresh(id)};
 const time=value=>{let t=typeof value==='number'?value:Date.parse(value);return Number.isFinite(t)&&t>0?t:0};
 const format=value=>{let t=time(value);return t?new Date(t).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}):'unbekannt'};
 function refresh(id){const m=read(id);const items=[];items.push(m.exported?'Letzte bereitgestellte Sicherung: '+format(m.exported):'Noch keine Sicherung auf diesem Gerät bereitgestellt.');if(m.loaded)items.push('Zuletzt geladen: '+format(m.loaded)+(m.source?' (Sicherungsstand: '+format(m.source)+')':''));if(time(m.changed)>Math.max(time(m.baseline),time(m.exportedChange)))items.push('Seitdem wurden lokale Daten geändert.');for(let el of document.querySelectorAll('[data-archive-status="'+id+'"]'))el.textContent=items.join(' · ')}
 function changed(id){write(id,{...read(id),changed:Date.now()})}
 function imported(id,data){let now=Date.now();write(id,{...read(id),loaded:now,source:time(data?.exportedAt),changed:now,baseline:now})}
 function confirmImport(id,data,description){
  let m=read(id),date=time(data?.exportedAt),local=time(m.changed),last=Math.max(time(m.baseline),time(m.exportedChange)),lines=[description,'Sicherungsstand: '+format(date)+'.'];
  if(local&&date&&local>date)lines.push('Achtung: Auf diesem Gerät wurden nach diesem Sicherungsstand Änderungen gespeichert.');
  if(local>last)lines.push('Auf diesem Gerät gibt es Änderungen seit der letzten bereitgestellten oder geladenen Sicherung.');
  if(!date)lines.push('Diese ältere Backup-Datei enthält kein verlässliches Sicherungsdatum.');
  lines.push('Tipp: Sichere vor dem Laden den aktuellen Stand, falls du lokale Änderungen behalten möchtest.','Sicherung jetzt laden?');return confirm(lines.join('\n\n'))
 }
 function download(file){let url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
 function timestamp(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'_'+String(d.getHours()).padStart(2,'0')+'-'+String(d.getMinutes()).padStart(2,'0')+'-'+String(d.getSeconds()).padStart(2,'0')}
 async function save(id,makeData,notice=alert){
  let before=read(id),exportedAt=new Date().toISOString(),data={...makeData(),exportedAt,archiveSync:id};let file=new File([JSON.stringify(data)],names[id]+'-Backup-'+timestamp()+'.json',{type:'application/json'});
  let appleMobile=/iPad|iPhone|iPod/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),shared=false;
  if(appleMobile&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
   try{if(navigator.canShare({files:[file]})){await navigator.share({files:[file]});shared=true}}catch(e){if(e?.name==='AbortError')return false}
  }
  if(!shared){download(file);notice('Sicherung als Datei bereitgestellt. Speichere oder verschiebe sie in iCloud Drive → My Archives → '+names[id]+'.')}
  else notice('Sicherung über das Teilen-Menü bereitgestellt. Prüfe, dass sie in iCloud Drive gespeichert wurde.');
  write(id,{...read(id),exported:time(exportedAt),exportedChange:time(before.changed)});return true
 }
 window.ArchiveBackup={changed,imported,confirmImport,save,refresh,format};
})();
