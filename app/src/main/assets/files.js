'use strict';
/* Exports PDF et Excel, sauvegarde et restauration. */
const PDF='application/pdf',XLS='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FOOT=()=>'INSTA Maintenance AI 2027 · '+(cfg().company||'')+' · édité par '+me.name+' le '+dt(Date.now());
const HF=['N°','Prio.','État','Date et heure','Équipement','Nom court','Emplacement','Type de panne','Responsable','Arrêt (min)','Disponibilité','Technicien'];
const rowF=f=>[f.no,f.prio,C.toCheck(f)?'À valider':C.STATUS[f.status],new Date(f.downSince),f.equipName||'',f.shortName||'',f.plant||'',f.type?f.type.fr:'',f.responsible||'',Math.round(C.downtime(f)),C.AVAIL[C.curAvail(f)]||'',techOf(f)];
const HP=['Position','Référence','Désignation','Quantité','Réservées','Minimum','Magasin','Fournisseur','Prix unitaire'];
const rowsP=()=>C.live(D.p).sort((a,b)=>cmp(a.ref,b.ref)).map(p=>{const s=C.stock(D,p.id);return [p.pos||'',p.ref,p.name,s.known?s.qty:'à compter',C.reserved(D,p.id),p.min||0,p.store||'',p.supplier||'',p.price||0]});
/* Android : le fichier part par morceaux dans le cache, puis le système demande où l'enregistrer. PC : téléchargement. */
function out(name,mime,bytes){
 window._out={name,mime,bytes};
 if(N){const S=196608;for(let i=0;i<bytes.length||i===0;i+=S){const c=bytes.subarray(i,i+S);let s='';for(let j=0;j<c.length;j+=8192)s+=String.fromCharCode.apply(null,c.subarray(j,j+8192));if(!N.outAppend(btoa(s),i===0))return toast('Export impossible : pas assez de place',true)}N.outSave(name,mime);return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);toast('Fichier enregistré : '+name)}
const dims=u=>new Promise(ok=>{const i=new Image();i.onload=()=>ok({url:u,w:i.naturalWidth,h:i.naturalHeight});i.onerror=()=>ok(null);i.src=u});
const phFor=async(ids,label)=>{const o=[];for(const id of ids||[]){const u=await Store.photo(id),d=u&&await dims(u);if(d){d.label=label;o.push(d)}}return o};
const ivCost=i=>C.ivMin(i)/60*(+i.rate||0)+(+i.extCost||0)+(i.parts||[]).reduce((s,x)=>s+x.qty*(+x.price||0),0);
async function pdfFail(f){
 const I=C.ivOf(D,f.id),p=new Export.Pdf({title:'Rapport d’intervention · Panne '+f.no,sub:cfg().company+' · '+eqOf(f)}),V=(x,a,b)=>x?(x.ok?a:b)+', '+x.by+', '+dt(x.at):'À faire';
 p.kpi([['Priorité',f.prio+' = '+C.PRIO[f.prio]],['Temps d’arrêt',dur(C.downtime(f))],['Temps passé',dur(I.reduce((s,i)=>s+C.ivMin(i),0))],['Coût',money(C.cost(D,f).total)]]);
 p.h2('Rapport de panne');p.kv([['État',C.toCheck(f)?'À valider':C.STATUS[f.status]],['Date et heure',dt(f.createdAt)],['Équipement',f.equipName],['Nom court',f.shortName],['Emplacement',f.plant],['Centre de coûts',f.cost],['Déclarant',f.declarant],['Responsable',f.responsible],['Arrêt depuis',dt(f.downSince)],['Fin de l’arrêt',dt(f.endAt)],['Type de panne',f.type?f.type.fr:''],['Catégorie',(f.cats||[]).map(c=>C.CATS[c]).join(', ')],['Disponibilité',C.AVAIL[C.curAvail(f)]],['Date cible',f.target?dstr(fromD(f.target)):'']]);
 if(f.desc){p.para('Description',10,1);p.para(f.desc)}if((f.hints||[]).length){p.para('Résolution',10,1);p.para(f.hints.join(', '))}p.photos(await phFor(f.photos,'Panne'));
 for(let n=0;n<I.length;n++){const i=I[n];p.h2('Intervention '+(n+1)+' · '+i.tech);p.kv([['Début',dt(i.start)],['Fin',i.end?dt(i.end):'En cours'],['Temps passé',dur(C.ivMin(i))],['Coût',money(ivCost(i))]]);
  [['Diagnostic',i.diagnosis],['Cause probable',i.cause],['Action réalisée',actTxt(i)],['Observations',i.obs]].forEach(x=>{if(x[1]){p.para(x[0],10,1);p.para(x[1])}});
  if((i.parts||[]).length)p.table(['Référence','Désignation','Quantité','Prix unitaire'],i.parts.map(x=>[x.ref,x.name,String(x.qty),x.price?money(x.price):'']),[2,5,1,2]);
  p.photos((await phFor(i.before,'Avant')).concat(await phFor(i.after,'Après')));if(i.signature)p.photos(await phFor([i.signature],'Signature : '+(i.signedBy||i.tech)+', '+dt(i.signedAt)))}
 const A=(f.ai||[]).filter(a=>a.ok);if(A.length){p.h2('Suggestions de l’assistant retenues');A.forEach(a=>p.para('• '+a.text+' ('+a.by+', '+dt(a.at)+')'))}
 p.h2('Contrôle');p.kv([['Test',V(f.test,'Réussi','Échoué')],['Validation',f.noValidation?'Non demandée':V(f.validation,'Validée','Refusée')]]);if(f.prevention){p.para('Mesures de prévention',10,1);p.para(f.prevention)}
 out('panne-'+f.no+'.pdf',PDF,p.out(FOOT()))}
const pdfList=()=>C.cached(D,()=>{const L=listF(),p=new Export.Pdf({landscape:true,title:'Vue d’ensemble des pannes',sub:cfg().company+' · '+pl(L.length,'panne')+' · '+dt(Date.now())});p.table(HF.map((x,i)=>i===9?'Arrêt':x),L.map(f=>rowF(f).map((v,i)=>v instanceof Date?dt(+v):i===9?dur(v):String(v))),[6,4,9,9,15,11,10,12,10,7,10,11]);out('pannes-'+iso(Date.now())+'.pdf',PDF,p.out(FOOT()))});
const xlsList=()=>C.cached(D,()=>{const L=listF();out('pannes-'+iso(Date.now())+'.xlsx',XLS,Export.xlsx([{name:'Pannes',head:HF.concat(['Déclarant','Description','Cause','Actions','Fin de l’arrêt','Coût','Texte allemand']),w:[10,8,16,17,30,20,20,24,20,12,22,20,20,34,28,34,17,10,50],rows:L.map(f=>{const I=C.ivOf(D,f.id);return rowF(f).concat([f.declarant,f.desc,I.map(i=>i.cause).filter(Boolean).join(' ; '),I.map(actTxt).filter(Boolean).join(' ; '),f.endAt?new Date(f.endAt):'',C.cost(D,f).total,C.german(D,f)])})}]))});
function xlsEquips(){out('equipements-'+iso(Date.now())+'.xlsx',XLS,Export.xlsx([{name:'Équipements',w:[14,34,24,20,20],head:['Code','Nom','Nom court','Famille','Disponibilité','Centre de coûts','Usine','Atelier','Ligne','Emplacement','Référence','Marque','Modèle','Numéro de série','Remarques'],rows:C.live(D.e).sort((a,b)=>cmp(a.name,b.name)).map(e=>[e.code,e.name,e.shortName,e.family,C.AVAIL[e.avail||'ok'],e.cost,e.plant,e.workshop,e.line,e.location,e.ref,e.brand,e.model,e.serial,e.notes])}]))}
const xlsParts=()=>C.cached(D,()=>{out('pieces-'+iso(Date.now())+'.xlsx',XLS,Export.xlsx([{name:'Pièces',w:[10,20,40],head:HP,rows:rowsP()},{name:'Mouvements',w:[18,20,12,12,24,40],head:['Date','Référence','Type','Quantité','Par','Motif'],rows:C.live(D.m).sort((a,b)=>b.at-a.at).map(q=>[new Date(q.at),(D.p[q.pid]||{}).ref||'',MV[q.type],q.qty,q.by,q.why])}]))});
const pdfParts=()=>C.cached(D,()=>{const p=new Export.Pdf({landscape:true,title:'Pièces de rechange',sub:cfg().company+' · '+dt(Date.now())});p.table(HP,rowsP().map(r=>r.map(String)),[5,12,24,7,7,7,12,12,8]);out('pieces-'+iso(Date.now())+'.pdf',PDF,p.out(FOOT()))});
function xlsAudit(){out('journal-'+iso(Date.now())+'.xlsx',XLS,Export.xlsx([{name:'Journal',w:[18,24,26,20,50],head:['Date','Utilisateur','Opération','Fiche','Détail'],rows:C.live(D.a).sort((a,b)=>b.at-a.at).map(a=>[new Date(a.at),a.by,a.what,a.target,a.detail])}]))}
const perTxt=q=>'du '+dstr(q.from)+' au '+dstr(q.to)+(q.plant?' · '+q.plant:'')+(q.equipId?' · '+eqLabel(D.e[q.equipId]):'')+(q.tech?' · '+q.tech:'');
const pdfStats=()=>C.cached(D,()=>{
 const q=statQ(),S=C.stats(D,q),p=new Export.Pdf({title:'Rapport de maintenance',sub:cfg().company+' · '+perTxt(q)});
 p.kpi([['Pannes',String(S.n)],['Temps d’arrêt',dur(S.down)],['MTTR',S.mttr==null?'—':dur(S.mttr)],['MTBF',S.mtbf==null?'—':dur(S.mtbf)]]);p.kpi([['Disponibilité',S.avail==null?'—':num(S.avail*100,2)+' %'],['Coût total',money(S.cost.total)],['Interventions',String(S.nIv)],['Pannes répétitives',String(S.rep.length)]]);
 [['Temps d’arrêt par machine',S.byEquip],['Temps d’arrêt par type de panne',S.byType],['Temps d’arrêt par usine',S.byPlant]].forEach(x=>{if(x[1].length){p.h2(x[0]);p.bars(x[1].slice(0,10).map(g=>({k:g.k,v:g.min,t:dur(g.min)+', '+pl(g.n,'panne')})))}});
 if(S.rep.length){p.h2('Pannes répétitives');S.rep.forEach(r=>p.para('• '+r.k+' : '+r.n+' fois en '+cfg().repeatDays+' jours'))}
 if(S.techs.length){p.h2('Techniciens');p.table(['Technicien','Interventions','Pannes','Clôturées','Temps passé','Reprises'],S.techs.map(t=>[t.k,String(t.n),String(t.fails),String(t.closed),dur(t.min),String(t.rework)]),[4,2,2,2,2,2])}
 if(S.parts.length){p.h2('Pièces consommées');p.table(['Pièce','Quantité','Coût'],S.parts.map(x=>[x.k,String(x.n),money(x.cost)]),[6,1,2])}
 if(S.list.length){p.h2('Pannes de la période');p.table(['N°','Prio.','Date','Équipement','Type','Arrêt','Technicien'],S.list.map(f=>[f.no,f.prio,dt(f.downSince),eqOf(f),f.type?f.type.fr:'',dur(C.downtime(f)),techOf(f)]),[2,1,3,5,4,2,3])}
 out('rapport-maintenance-'+iso(Date.now())+'.pdf',PDF,p.out(FOOT()))});
const xlsStats=()=>C.cached(D,()=>{
 const q=statQ(),S=C.stats(D,q),g=(n,t,L)=>({name:n,w:[44,12,14],head:[t,'Pannes','Arrêt (min)'],rows:L.map(x=>[x.k,x.n,Math.round(x.min)])});
 out('rapport-maintenance-'+iso(Date.now())+'.xlsx',XLS,Export.xlsx([{name:'Résumé',w:[40,40],head:['Indicateur','Valeur'],rows:[['Période',perTxt(q)],['Pannes',S.n],['Temps d’arrêt (min)',Math.round(S.down)],['MTTR (min)',S.mttr==null?'':Math.round(S.mttr)],['MTBF (h)',S.mtbf==null?'':S.mtbf/60],['Disponibilité (%)',S.avail==null?'':S.avail*100],['Coût main-d’œuvre',S.cost.labor],['Coût pièces',S.cost.parts],['Coût externe',S.cost.ext],['Coût total',S.cost.total],['Interventions',S.nIv]]},{name:'Pannes',w:[10,8,16,17,30,20,20,24,20,12,22,20],head:HF,rows:S.list.map(rowF)},g('Par machine','Machine',S.byEquip),g('Par type','Type de panne',S.byType),g('Par usine','Usine',S.byPlant),{name:'Répétitives',w:[60,12],head:['Panne','Fois'],rows:S.rep.map(r=>[r.k,r.n])},{name:'Techniciens',w:[28],head:['Technicien','Interventions','Pannes','Clôturées','Temps passé (min)','Reprises'],rows:S.techs.map(t=>[t.k,t.n,t.fails,t.closed,t.min,t.rework])},{name:'Pièces',w:[50],head:['Pièce','Quantité','Coût'],rows:S.parts.map(x=>[x.k,x.n,x.cost])}]))});

/* ---- sauvegarde ---- */
const te=s=>new TextEncoder().encode(s);
const B64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const U8=s=>{const b=atob(s),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o};
const aes=async(pass,salt,use)=>{const k=await crypto.subtle.importKey('raw',te(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:200000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,[use])};
async function doBackup(pass,ph){
 const o={app:'insta',v:2,at:Date.now(),docs:[],photos:{}};C.KINDS.forEach(k=>Object.keys(D[k]).forEach(i=>o.docs.push([k,D[k][i]])));if(ph)for(const id of await Store.photoIds())o.photos[id]=await Store.photo(id);
 let s=JSON.stringify(o);if(pass){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await aes(pass,salt,'encrypt'),te(s));s=JSON.stringify({app:'insta',v:2,enc:1,salt:B64(salt),iv:B64(iv),data:B64(new Uint8Array(c))})}
 await act('auditOnly',['Sauvegarde créée','',pass?'protégée par mot de passe':'sans mot de passe']);out('insta-sauvegarde-'+iso(Date.now())+'.json','application/json',te(s));if(!N)await bkDone()}
const bkDone=async()=>{lastBk=String(Date.now());await Store.setMeta('lastBackup',lastBk);if(view.v==='backup')redraw()};
const askPass=()=>new Promise(ok=>{openDlg('<form id="bpf"><h2>Sauvegarde protégée</h2>'+tin('Mot de passe du fichier','p','','type="password" autofocus')+'<div class="row"><button type="button" class="b" data-act="dlgx">Retour</button><button class="b p">Ouvrir</button></div></form>','',()=>ok(null));$('bpf').onsubmit=e=>{e.preventDefault();const v=e.target.p.value;dlgBack=null;closeDlg();ok(v)}});
async function restoreText(t){
 const bad=()=>toast('Ce fichier n’est pas une sauvegarde valide',true),full='Non enregistré ! Libérez de l’espace sur l’appareil';let o;try{o=JSON.parse(t)}catch(e){return bad()}if(!o||typeof o!=='object')return bad();
 if(!me||me.role!=='admin')return toast('Votre rôle ne permet pas cette opération',true);
 if(o.app==='insta'&&o.enc){if(!window.crypto||!crypto.subtle)return toast('Ouvrez cette sauvegarde sur le téléphone ou en https',true);const p=await askPass();if(!p)return;try{o=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:U8(o.iv)},await aes(p,U8(o.salt),'decrypt'),U8(o.data))))}catch(e){return toast('Mot de passe du fichier incorrect',true)}}
 if(Array.isArray(o.log)){let r;try{r=C.importV1(D,o)}catch(e){return bad()}if(!await ask('Sauvegarde de Pannes 1.x : ajouter '+pl(r.log,'panne')+(r.timers?' et '+pl(r.timers,'chrono en cours','chronos en cours'):'')+' ?','Ajouter'))return;if(!await Store.putLocal(r.puts,me.id))return toast(full,true);await act('auditOnly',['Sauvegarde restaurée','Pannes 1.x',pl(r.log,'panne')]);Q={};go('fails');return toast('Sauvegarde ajoutée')}
 if(o.app!=='insta'||!Array.isArray(o.docs)||!o.docs.every(x=>Array.isArray(x)&&x[1]&&typeof x[1].id==='string'))return bad();
 const L=o.docs.filter(x=>D[x[0]]),nf=L.filter(x=>x[0]==='f'&&!x[1]._del).length,v=await pick({title:'Sauvegarde du '+dt(o.at)+' : '+pl(nf,'panne'),items:[{id:'add',t:'Ajouter ce qui manque',s:'Vos fiches actuelles ne changent pas'}].concat(Store.server?[]:[{id:'all',t:'Tout remplacer',s:'Les données actuelles sont effacées'}])});if(!v)return;
 if(v==='all'){if(!L.some(x=>x[0]==='u'&&x[1].role==='admin'&&x[1].active!==false&&!x[1]._del&&x[1].pw)||!L.some(x=>x[0]==='s'&&x[1].id==='main'))return toast('Cette sauvegarde est incomplète',true);if(!await ask('Tout remplacer par cette sauvegarde ?','Remplacer',{danger:true,sub:'Cette opération est définitive. Les mots de passe redeviennent ceux de la sauvegarde.'}))return}
 for(const id of Object.keys(o.photos||{})){const u=o.photos[id];if(/^[\w-]{1,80}$/.test(id)&&/^data:image\//.test(u)&&!await Store.photo(id))await Store.photoRaw(id,u,true)}
 const w=v==='all'?await Store.replaceAll(L):await Store.putLocal(L.filter(x=>!D[x[0]][x[1].id]&&!(x[0]==='u'&&C.live(D.u).some(u=>u.login===x[1].login))),me.id);if(!w)return toast(full,true);
 if(v==='all'){const u=D.u[me.id];if(!u||u._del||u.active===false){await logout();return toast('Sauvegarde restaurée, reconnectez-vous')}me=u;Store.user=u;await saveSession(u)}
 await act('auditOnly',['Sauvegarde restaurée',dt(o.at),v==='all'?'remplacement':'ajout']);hist=[];view={v:'home',p:{}};render();toast('Sauvegarde restaurée')}
/* Messages venus d'Android. Ils attendent que la page soit prête et que quelqu'un soit connecté. */
window.onNative=()=>{if(!window._ready)return;const E=window._ev||[];if(!me&&E.indexOf('import')>=0)return;E.splice(0).forEach(async e=>{
 if(e==='saved'){toast('Fichier enregistré');if(!window._out||/sauvegarde/.test(window._out.name))await bkDone()}
 else if(e==='fileerror')toast('Opération impossible sur ce fichier',true);else if(e==='nofileapp')toast('Aucune application ne peut ouvrir une image',true);
 else if(e==='import'){const n=N.inSize(),S=3*262144,u=new Uint8Array(n);for(let i=0;i<n;i+=S)u.set(U8(N.inRead(i,S)),i);N.inDone();await restoreText(new TextDecoder().decode(u))}})};
