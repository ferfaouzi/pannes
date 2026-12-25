'use strict';
/* Réactions aux boutons et aux formulaires, session, démarrage. Règles métier : core.js. Stockage : store.js. */
let tries=0,lockT=0;
const saveSession=u=>Store.setMeta('session',JSON.stringify({id:u.id,until:Date.now()+(cfg().sessionHours||12)*36e5,h:C.sha256(u.pw?u.pw.hash:'')}));
async function enter(u,keep){me=u;Store.user=u;logErr='';tries=0;hist=[];form=null;view={v:'home',p:{}};if(!keep)await saveSession(u);render();window.onNative();if(Store.server)Store.sync()}
async function logout(){me=null;Store.user=null;recov=false;form=null;await Store.setMeta('session','');render()}
async function newCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',c=C.rnd(12).map(x=>A[x%32]).join(''),o=C.makePw(c);o.uid=me.id;await Store.setMeta('recover',JSON.stringify(o));recAvail=true;setTimeout(()=>openDlg('<h2>Notez votre code de secours</h2><p class="mt">Il permet de retrouver l’accès si vous oubliez le mot de passe. Il ne sera plus affiché.</p><p class="mt" style="text-align:center;font-size:24px;font-weight:700" id="rcode">'+c.replace(/(.{4})(?=.)/g,'$1-')+'</p><button type="button" class="b p w mt" data-act="dlgx">Je l’ai noté</button>'),50)}
const allActs=()=>{const A=[];cfg().actions.concat(cfg().hints,form&&form.actions||[]).forEach(a=>{if(!A.some(b=>b.fr===a.fr))A.push(a)});return A};
const addPhoto=async(k,u)=>{const id=await Store.photoAdd(u);form[k]=view.v==='fequip'||view.v==='fpart'?[id]:(form[k]||[]).concat([id]);redraw()};
const copy=s=>{window._copied=s;if(N)N.copy(s);else if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(s).catch(()=>{});else{const t=document.createElement('textarea');t.value=s;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove()}};
const file=(accept,fn)=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.style.display='none';document.body.appendChild(i);i.onchange=()=>{const x=i.files[0];i.remove();if(x)fn(x)};i.click()};
const openFail=(r,msg)=>{form=null;view={v:'fail',p:{id:r.id}};render();m().scrollTop=0;toast(msg)};
const AVI=()=>Object.keys(C.AVAIL).map(a=>({id:a,t:C.AVAIL[a]}));

const ON={
 /* navigation */
 back(){onBack()},
 async nav(d){if(!await leave())return;const p={};if(d.av)p.av=d.av;if(d.low)p.low=1;go(d.v,p);if(d.v==='home')hist=[]},
 me(){openDlg('<h2>'+h(me.name)+'</h2><p class="mute">'+C.ROLES[me.role]+'</p><div class="g2 mt">'+btn('dlgnav','Réglages','','set',{v:'settings'})+btn('dlgnav','Aide','','help',{v:'help'})+btn('logout','Se déconnecter','d','out')+btn('dlgx','Fermer','t')+'</div>')},
 dlgnav(d){closeDlg();return ON.nav(d)},dlgx(){closeDlg()},
 async logout(){if(!$('dlg').hidden)closeDlg();if(me.mustChange||await leave())await logout()},
 recov(){recov=!recov;logErr='';render()},
 async newcode(){if(await ask('Créer un nouveau code de secours ?','Créer',{sub:'L’ancien ne marchera plus.'}))await newCode()},
 more(){shown+=60;redraw()},
 tip(d,el){document.querySelectorAll('.ch g.on').forEach(g=>g.classList.remove('on'));el.classList.add('on');const r=el.getBoundingClientRect(),t=$('tip');t.textContent=d.tip;t.hidden=false;t.style.top=Math.max(4,r.top-t.offsetHeight-6)+'px';t.style.left=Math.max(6,Math.min(innerWidth-t.offsetWidth-6,r.left+r.width/2-t.offsetWidth/2))+'px'},
 drill(d){const q=JSON.parse(d.q);if(view.v==='stats'){const s=statQ();['from','to','plant','equipId','tech'].forEach(k=>{if(s[k]&&!q[k])q[k]=s[k]});q.archive='all'}Q=q;go('fails')},
 fail(d){go('fail',{id:d.id})},equip(d){go('equip',{id:d.id})},part(d){go('part',{id:d.id})},fedit(d){go('ffail',{id:d.id})},fdecl(d){go('ffail',{equipId:d.id})},fequip(d){go('fequip',{id:d.id})},fpart(d){go('fpart',{id:d.id})},fuser(d){go('fuser',{id:d.id})},quick(d){go('quick',{id:d.id})},past(){go('quick')},iv(d){go('iv',{fid:d.fid,id:d.id})},
 /* listes et filtres */
 qs(d){Q.status=d.val;shown=40;redraw()},ftog(){view.p.open=!view.p.open;redraw()},fclr(){Q={status:Q.status};redraw()},sort(d){sort=sort.k===d.k?{k:d.k,d:-sort.d}:{k:d.k,d:d.k==='date'||d.k==='dn'?-1:1};redraw()},days(d){SQ.days=+d.d;redraw()},plow(d){view.p.low=d.v;redraw()},lk(d){view.p.k=d.k;redraw()},
 /* champs de formulaire */
 seg(d){if(d.k==='theme'){setTheme(d.val);return redraw()}keep();form[d.k]=d.val;redraw()},
 cat(d){keep();const i=form.cats.indexOf(d.k);i<0?form.cats.push(d.k):form.cats.splice(i,1);if(form.cats.length>1)form.cats=form.cats.filter(c=>c!=='unk');redraw()},
 async pkeq(){const id=await pick({title:'Quelle machine ?',items:eqItems()});if(!id)return;keep();const e=D.e[id];form.equipId=id;if(view.v==='ffail'){form.cost=e.cost;form.plant=e.plant||form.plant}redraw()},
 async pkaie(){const id=await pick({title:'Quelle machine ?',items:[{id:'',t:'Aucune machine'}].concat(eqItems())});if(id===null)return;view.p.text=$('i_text').value;view.p.equipId=id;view.p.res=0;redraw()},
 async pkty(){const v=await pick({title:'Type de panne',items:cfg().faults.map(x=>({id:x.fr,t:x.fr})),add:'Utiliser'});if(v===null)return;keep();form.type=v.add?{fr:v.add,de:''}:C.clone(cfg().faults.find(x=>x.fr===v));redraw()},
 async pkpe(d){const L=Array.from(new Set([me.name].concat(techs(),C.live(D.u).filter(u=>u.active!==false).map(u=>u.name)))),v=await pick({title:{declarant:'Déclarant',responsible:'Responsable de maintenance',tech:'Technicien'}[d.k],items:L.map(x=>({id:x,t:x})),add:'Utiliser'});if(v===null)return;keep();form[d.k]=v.add||v;redraw()},
 async pkhi(){const v=await pick({title:'Résolution',multi:true,sel:form.hints||[],items:cfg().hints.map(x=>({id:x.fr,t:x.fr}))});if(v===null)return;keep();form.hints=v;redraw()},
 async pkac(){const A=allActs(),v=await pick({title:'Action réalisée',multi:true,sel:form.actions.map(a=>a.fr),items:A.map(x=>({id:x.fr,t:x.fr})),add:'Ajouter'});if(v===null)return;keep();form.actions=v.map(k=>A.find(a=>a.fr===k)||{fr:k.replace(/^\+/,''),de:''});redraw()},
 async pkco(){const v=await pick({title:'Équipements compatibles',multi:true,sel:form.compat||[],items:eqItems()});if(v===null)return;keep();form.compat=v;redraw()},
 qf(d){keep();form.type=cfg().faults.find(a=>a.fr===d.k)||form.type;redraw()},
 qa(d){keep();const i=form.actions.findIndex(a=>a.fr===d.k);i<0?form.actions.push(allActs().find(a=>a.fr===d.k)):form.actions.splice(i,1);redraw()},
 async padd(){const v=await pick({title:'Quelle pièce ?',items:C.live(D.p).map(p=>({id:p.id,t:p.ref+' · '+p.name,s:'En stock : '+stockTxt(p.id)}))});if(!v)return;keep();const x=form.parts.find(p=>p.pid===v);if(x)x.qty=+x.qty+1;else form.parts.push({pid:v,qty:1});redraw()},
 prm(d){keep();form.parts.splice(+d.i,1);redraw()},
 nowend(){keep();form.end=Math.max(Date.now(),form.start||0);redraw()},
 sigc(){const c=document.querySelector('canvas.sign');c.getContext('2d').clearRect(0,0,c.width,c.height);c.used=false},sigx(){keep();form.signature='';redraw()},
 phcam(d){keep();takePhoto(u=>addPhoto(d.f,u))},
 phfile(d){keep();file('image/*',async x=>{try{await addPhoto(d.f,await shrink(x))}catch(e){toast(e instanceof C.Err?e.message:'Cette image est illisible',true)}})},
 phdel(d){keep();form[d.f]=form[d.f].filter(x=>x!==d.id);redraw()},
 async photo(d){const u=await Store.photo(d.id);if(!u)return toast('Photo indisponible hors ligne',true);openDlg('<img src="'+h(u)+'" alt="Photo">'+btn('dlgx','Fermer','w mt'),'full')},
 /* pannes */
 async fast(){const cnt={},on=new Set();C.live(D.f).forEach(f=>{cnt[f.equipId]=(cnt[f.equipId]||0)+1;if(C.isOpen(f)&&!f.endAt&&f.quick)on.add(f.equipId)});const v=await pick({title:'Quelle machine est arrêtée ?',items:eqItems().filter(e=>!on.has(e.id)).sort((a,b)=>(cnt[b.id]||0)-(cnt[a.id]||0))});if(v)await startTimer(v)},
 scan(){openScan()},
 async take(d){if(await act('take',[d.id],'La panne vous est attribuée'))redraw()},
 async assign(d){const v=await pick({title:'Attribuer à',items:techs().map(x=>({id:x,t:x})),add:'Utiliser'});if(v===null)return;const f=D.f[d.id];if(await act('assign',[d.id,v.add||v,f.target,f.responsible||me.name],'Panne attribuée'))redraw()},
 async fst(d){let n='';if(d.st==='cancelled'){n=await ask('Annuler cette panne ?','Annuler la panne',{input:'Motif',danger:true});if(n===null)return}if(await act('status',[d.id,d.st,n],C.STATUS[d.st]))redraw()},
 async fav(d){const v=await pick({title:'Disponibilité de la machine',items:AVI()});if(v&&await act('availF',[d.id,v],'Disponibilité enregistrée'))redraw()},
 async eav(d){const v=await pick({title:'Disponibilité de la machine',items:AVI()});if(!v)return;const w=await ask(C.AVAIL[v],'Enregistrer',{input:'Motif'});if(w&&await act('avail',[d.id,v,w],'Disponibilité enregistrée'))redraw()},
 async test(d){const v=await pick({title:'Résultat du test de fonctionnement',items:[{id:'ok',t:'Réussi, machine disponible'},{id:'lim',t:'Réussi, disponible avec limitations'},{id:'ko',t:'Échoué, à reprendre'}]});if(!v)return;let n='';if(v!=='ok'){n=await ask(v==='ko'?'Qu’est-ce qui ne marche pas ?':'Quelles sont les limitations ?','Enregistrer',{input:'Explication'});if(!n)return}if(await act('test',[d.id,v!=='ko',n,v==='ko'?'':v],v==='ko'?'Test échoué, la panne reste ouverte':'Test réussi'))redraw()},
 async valid(d){if(await ask('Valider la réparation et clôturer la panne ?','Valider')&&await act('validate',[d.id,true,''],'Panne terminée'))redraw()},
 async reject(d){const n=await ask('Refuser la réparation ?','Refuser',{input:'Motif',danger:true,sub:'La machine repasse en « Non disponible » et la panne reste ouverte.'});if(n&&await act('validate',[d.id,false,n],'Réparation refusée'))redraw()},
 async ask(d){const v=await pick({title:'Quelle pièce ?',items:C.live(D.p).map(p=>({id:p.id,t:p.ref+' · '+p.name,s:'Libre : '+(C.stock(D,p.id).known?C.stock(D,p.id).qty-C.reserved(D,p.id):'à compter')}))});if(!v)return;const q=await ask('Combien ?','Demander',{input:'Quantité',num:true});if(!q)return;const miss=C.stock(D,v).qty-C.reserved(D,v)<+q;if(await act('reserve',[v,q,d.id,miss],miss?'Pièce demandée, la panne attend la pièce':'Pièce réservée'))redraw()},
 async undo(d){if(await ask('Annuler le chrono de cette machine ?','Oui, annuler',{danger:true})&&await act('undoTimer',[d.id],'Chrono annulé'))redraw()},
 async farch(d){const on=!D.f[d.id].archivedAt;if(await act('archive',[d.id,on],on?'Panne archivée':'Panne sortie des archives'))redraw()},
 async fdel(d){if(await ask('Supprimer définitivement cette panne ?','Supprimer',{danger:true,sub:'Ses interventions sont supprimées et les pièces utilisées reviennent en stock.'})&&await act('delFailure',[d.id],'Panne supprimée'))back()},
 fde(d){copy(C.german(D,D.f[d.id]));toast('Texte allemand copié')},
 copyday(){const L=C.lastHours(D,12,Date.now());if(!L.length)return toast('Aucune panne terminée dans les 12 dernières heures',true);copy(L.map(f=>hm(f.downSince)+' '+C.german(D,f)).join('\n'));toast(pl(L.length,'panne copiée','pannes copiées'))},
 /* équipements, pièces, listes */
 async edel(d){if(await ask('Supprimer cet équipement ?','Supprimer',{danger:true,sub:'Ses anciennes pannes restent dans l’historique.'})&&await act('delEquip',[d.id],'Équipement supprimé'))back()},
 async unlink(d){if(await ask('Retirer ce code QR ?','Retirer',{danger:true})&&await act('unlink',[d.id,d.c],'Code retiré'))redraw()},
 async udel(d){const u=D.u[d.id];if(u&&await ask('Supprimer le compte de '+u.name+' ?','Supprimer',{danger:true,sub:'Son accès est coupé. Ses anciennes interventions restent dans l’historique.'})&&await act('delUser',[d.id],'Compte supprimé'))back()},
 async pdel(d){if(await ask('Supprimer cette pièce ?','Supprimer',{danger:true})&&await act('delPart',[d.id],'Pièce supprimée'))back()},
 async resv(d){const q=await ask('Combien de pièces réserver ?','Réserver',{input:'Quantité',num:true});if(q&&await act('reserve',[d.id,q,''],'Pièce réservée'))redraw()},
 async rel(d){if(await ask('Annuler cette réservation ?','Oui, annuler',{danger:true})&&await act('release',[d.id],'Réservation annulée'))redraw()},
 async mv(d){const T={in:['Entrée en stock','Quantité reçue'],out:['Sortie de stock','Quantité sortie'],count:['Inventaire','Quantité comptée']}[d.t],v=await new Promise(ok=>{openDlg('<form id="mvf"><h2>'+T[0]+'</h2>'+tin(T[1],'q','','type="number" min="0" inputmode="numeric" autofocus')+tin('Motif'+(d.t==='out'?'':opt),'w','')+'<div class="row">'+btn('dlgx','Retour')+'<button class="b p">Enregistrer</button></div></form>','',()=>ok(null));$('mvf').onsubmit=e=>{e.preventDefault();const r=[e.target.q.value,e.target.w.value];dlgBack=null;closeDlg();ok(r)}});if(v&&await act('move',[d.id,d.t,v[0],v[1]],'Stock mis à jour'))redraw()},
 async lrm(d){const L=C.clone(cfg()[d.k]),x=L[+d.i];if(!await ask('Retirer « '+(x.fr||x)+' » de la liste ?','Retirer',{danger:true}))return;L.splice(+d.i,1);const o={};o[d.k]=L;if(await act('settings',[o],'Retiré'))redraw()},
 async nosample(){if(await ask('Supprimer les pannes d’exemple ?','Supprimer',{danger:true,sub:'Celles où vous avez déjà ajouté une intervention sont gardées.'})&&await act('dropSamples',[],'Pannes d’exemple supprimées'))redraw()},
 /* assistant */
 aion(){view.p.ai=1;redraw()},async sug(d){if(await act('suggestion',[d.id,{key:d.key,kind:d.kind,text:d.x},!!d.ok],d.ok?'Suggestion retenue':'Suggestion écartée'))redraw()},aiq(d){view.p={equipId:d.e,type:d.x,text:'',res:1};redraw();m().scrollTop=0},
 /* synchronisation */
 async syncnow(){const p=Store.sync();redraw();await p;redraw();toast(Store.state.err||'Synchronisation terminée',!!Store.state.err)},
 async deny(){await Store.dropDenied();redraw()},
 async unlink2(){if(await ask('Ne plus utiliser le serveur ?','Oui',{danger:true,sub:'Les données restent sur cet appareil, mais ne seront plus partagées.'})){await Store.unlink();redraw()}},
 async cfk(d){if(await act('resolve',[d.id,false],'Valeur du serveur gardée'))redraw()},async cfm(d){if(await act('resolve',[d.id,true],'Valeur de l’appareil reprise'))redraw()},
 /* fichiers */
 fpdf(d){return pdfFail(D.f[d.id])},xpdf(){pdfList()},xxls(){xlsList()},exls(){xlsEquips()},pxls(){xlsParts()},ppdf(){pdfParts()},axls(){xlsAudit()},spdf(){pdfStats()},sxls(){xlsStats()},
 restore(){if(N)N.openFile();else file('.json',async x=>restoreText(await x.text()))}
};

const SUB={
 async login(f){
  const login=f.login.value.trim(),pass=f.pass.value;if(Date.now()<lockT)return toast('Trop d’essais. Attendez '+Math.ceil((lockT-Date.now())/1000)+' secondes',true);if(!login||!pass)return toast('Entrez l’identifiant et le mot de passe',true);
  const b=f.querySelector('button');b.disabled=true;b.textContent='Vérification…';await new Promise(r=>setTimeout(r,30));
  const bad=t=>{tries++;if(tries%5===0)lockT=Date.now()+3e4;logErr=t;render();$('i_login').value=login;$('i_pass').focus()};
  if(Store.server){const r=await Store.remoteLogin(Store.server,login,pass);if(r.refused)return bad(r.refused);if(r.user){Store.state.err='';return enter(r.user)}}
  const u=C.live(D.u).find(x=>C.low(x.login)===C.low(login));
  if(Store.server&&(!u||!u.pw))return bad('Serveur injoignable, et ce compte ne s’est jamais connecté sur cet appareil.');
  if(!u||!C.checkPw(pass,u.pw))return bad('Identifiant ou mot de passe incorrect');if(u.active===false)return bad('Ce compte est désactivé');await enter(u)},
 async pw(f){
  const forced=me.mustChange,a=f.n1.value;if(a!==f.n2.value)return toast('Les deux mots de passe sont différents',true);if(!await act('password',[forced?null:f.old.value,a]))return;await saveSession(me);
  if(me.role==='admin'&&!Store.server&&!recAvail)await newCode();else toast('Mot de passe changé');hist=[];form=null;view={v:forced?'home':'settings',p:{}};render()},
 async recover(f){
  if(Date.now()<lockT)return toast('Trop d’essais. Attendez un moment',true);const rec=JSON.parse(await Store.meta('recover')||'null');
  if(!rec||!C.checkPw(f.code.value.toUpperCase().replace(/[^A-Z0-9]/g,''),rec)){tries++;if(tries%5===0)lockT=Date.now()+6e4;return toast('Code de secours incorrect',true)}
  const r=C.pwRule(f.n1.value,'');if(r)return toast(r,true);const u=C.clone(D.u[rec.uid]);if(!u||u._del)return toast('Ce compte n’existe plus',true);u.pw=C.makePw(f.n1.value);u.mustChange=false;u.active=true;
  if(!await Store.putLocal([['u',u]],u.id))return toast('Non enregistré ! Libérez de l’espace sur l’appareil',true);recov=false;await enter(u);await act('auditOnly',['Mot de passe récupéré',u.login,'']);await newCode()},
 async fail(){
  grab();const f=form;if(!f.downSince)return toast('Indiquez depuis quand la machine est arrêtée',true);
  if(!f.edit){const r=await act('declare',[Object.assign({},f,{dev:Store.code})]);if(r)openFail(r,'Panne '+r.no+' déclarée');return}
  const o=D.f[f.id],p={};['cost','plant','pos','desc','declarant','responsible','target','meter','supplier','prevention','group','prio','type','cats','photos'].forEach(k=>{p[k]=f[k]===undefined?'':f[k]});p.type=f.type||null;p.hints=f.hints||[];if(f.equipId)p.equipId=f.equipId;if(f.downSince!==o.downSince)p.downSince=f.downSince;
  if(f.minOverride!==''||typeof o.minOverride==='number')p.minOverride=f.minOverride===''?null:Number(f.minOverride);if(await act('update',[f.id,p],'Panne enregistrée'))back()},
 async quick(){
  grab();const f=form;if(!f.tested)return toast('Faites le test, puis cochez « Test de fonctionnement réussi »',true);
  const x={type:f.type,actions:f.actions,minutes:f.minutes,note:f.note,cause:f.cause,parts:f.parts,avail:f.availEnd,dev:Store.code,equipId:f.equipId,downSince:f.downSince},r=await act(f.past?'past':'finish',f.past?[x]:[f.fid,x]);if(r)openFail(r,r.status==='done'?'Enregistré, panne terminée':'Enregistré, à valider par un responsable')},
 async iv(){
  grab();const i=form,c=document.querySelector('canvas.sign');try{if(c&&c.used)i.signature=await Store.photoAdd(flat(c))}catch(e){return toast(e.message,true)}
  i.extCost=String(i.extCost||'').replace(',','.');if(i.extCost&&!(+i.extCost>=0))return toast('Coût externe incorrect',true);if(await act('intervention',[i.fid,i],'Intervention enregistrée'))back()},
 async equip(){grab();form.photo=(form.photos||[])[0]||'';if(await act('equip',[form],'Équipement enregistré'))back()},
 async part(){grab();form.photo=(form.photos||[])[0]||'';if(await act('part',[form],'Pièce enregistrée'))back()},
 async user(){grab();if(await act('user',[form,form.pass],'Compte enregistré'))back()},
 async comment(f){if(await act('comment',[f.dataset.id,f.text.value],'Commentaire ajouté'))redraw()},
 ai(f){const t=f.text.value.trim();if(!t&&!view.p.equipId)return toast('Choisissez une machine ou décrivez le problème',true);view.p.text=t;view.p.type='';view.p.res=1;redraw()},
 async listadd(f){const k=f.dataset.k,v=f.fr.value.trim(),L=C.clone(cfg()[k]||[]);if(!v)return toast('Écrivez d’abord le nom',true);if(L.some(x=>C.low(x.fr||x)===C.low(v)))return toast('Déjà dans la liste',true);L.push(f.de?{fr:v,de:f.de.value.trim()}:v);const o={};o[k]=L;if(await act('settings',[o],'Ajouté'))redraw()},
 async settings(f){
  const n=k=>Number(String(f[k].value).replace(',','.')),o={company:f.company.value.trim(),currency:f.currency.value.trim()||'TND',laborRate:n('laborRate'),nextNo:n('nextNo'),openHours:n('openHours'),repeatN:n('repeatN'),repeatDays:n('repeatDays'),sessionHours:n('sessionHours'),requireValidation:f.requireValidation.checked};
  if(!(o.laborRate>=0))return toast('Coût horaire incorrect',true);if(!(o.openHours>=1&&o.openHours<=24))return toast('Heures de production : entre 1 et 24',true);if(!(o.repeatN>=2&&o.repeatDays>=1&&o.sessionHours>=1&&o.nextNo>=1&&o.nextNo===Math.floor(o.nextNo)))return toast('Une valeur est incorrecte',true);
  if(C.live(D.f).some(x=>C.numOf(x.no)>=o.nextNo))return toast('Ce numéro est déjà dépassé par une panne existante',true);if(await act('settings',[o],'Réglages enregistrés'))redraw()},
 async link(f){const b=f.querySelector('button');b.disabled=true;b.textContent='Connexion…';try{const u=await Store.link(f.url.value,f.login.value,f.pass.value);await enter(u);if(!u.mustChange){await Store.sync();render()}toast(Store.state.err||'Appareil relié au serveur',!!Store.state.err)}catch(e){toast(e.message,true);b.disabled=false;b.textContent='Relier cet appareil'}},
 async backup(f){const b=f.querySelector('button');b.disabled=true;b.textContent='Préparation…';try{await doBackup(f.pass?f.pass.value:'',f.photos.checked)}catch(e){toast('Sauvegarde impossible : '+e.message,true)}if(document.contains(b)){b.disabled=false;b.textContent='Enregistrer la sauvegarde'}}
};
const oops=x=>{console.error(x);toast('Erreur inattendue : '+x.message,true)};
const safe=(fn,a,b)=>{try{Promise.resolve(fn(a,b)).catch(oops)}catch(e){oops(e)}};
document.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.sub)return;e.preventDefault();if(!f.busy){f.busy=true;safe(async()=>{try{await SUB[f.dataset.sub](f)}finally{f.busy=false}})}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b){$('tip').hidden=true;return}if(b.dataset.act!=='tip')$('tip').hidden=true;safe(ON[b.dataset.act],b.dataset,b)});
document.addEventListener('mouseover',e=>{const g=e.target.closest&&e.target.closest('[data-act=tip]');if(g)ON.tip(g.dataset,g);else $('tip').hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('scan').hidden)closeScan();else if(!$('dlg').hidden)closeDlg()}if(e.key==='Enter'&&e.target.matches&&e.target.matches('tr[data-act]'))e.target.click()});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;if(d.q){Q[d.q]=d.q==='from'?fromD(t.value):d.q==='to'?fromD(t.value,true):t.value;if(!Q[d.q])delete Q[d.q];shown=40;redraw()}else if(d.p){view.p[d.p]=t.value;shown=40;redraw()}else if(d.s){SQ[d.s]=t.value;redraw()}else if(form&&t.closest('main form'))form.dirty=true});
let st;document.addEventListener('input',e=>{const t=e.target,fq=t.id==='fq';if(!fq&&!('ps' in t.dataset)){if(form&&t.closest('main form'))form.dirty=true;return}clearTimeout(st);st=setTimeout(()=>{if(!document.contains(t))return;const s=t.selectionStart;if(fq)Q.text=t.value;else view.p.text=t.value;shown=40;redraw();const n=document.querySelector(fq?'#fq':'[data-ps]');if(n){n.focus();try{n.setSelectionRange(s,s)}catch(x){}}},250)});

/* ---- thème, session, démarrage ---- */
const mq=window.matchMedia('(prefers-color-scheme: dark)');
const paint=()=>{document.documentElement.dataset.theme=theme==='auto'?(mq.matches?'dark':'light'):theme};
function setTheme(t){theme=t;paint();Store.setMeta('theme',t)}
mq.addListener(paint);
async function checkSession(){if(!me)return;let s=null;try{s=JSON.parse(await Store.meta('session')||'null')}catch(e){}const u=D.u[me.id];if(s&&s.until>Date.now()&&u&&!u._del&&u.active!==false)return;if(form&&form.dirty)return;await logout();toast('Session terminée, reconnectez-vous')}
setInterval(()=>{checkSession();if(Store.server&&me&&!document.hidden&&Date.now()-Store.state.last>85e3)Store.sync()},3e4);   // 90 s : tient dans le quota gratuit de Supabase
Store.onGone=async()=>{if(!me)return;await logout();toast('Ce compte a été désactivé par l’administrateur',true)};
window.addEventListener('online',()=>Store.kick());
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(scan&&scan.stream)closeScan()}else{checkSession();if(Store.server&&me)Store.sync()}});
/* Des fiches sont arrivées du serveur : on ne redessine pas pendant une saisie. */
Store.onChange=()=>{if(!me)return;const u=D.u[me.id];if(u&&!u._del){me=u;Store.user=u}if(form||!$('dlg').hidden||!$('scan').hidden||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))return;redraw()};
Store.onAlert=L=>{if(N)N.vibrate();toast('Panne urgente '+L[0].no+' : '+eqOf(L[0])+(L.length>1?' et '+(L.length-1)+' de plus':''),true)};
(async()=>{
 try{
  const n=await Store.init();theme=await Store.meta('theme')||'auto';paint();lastBk=await Store.meta('lastBackup');recAvail=!!(await Store.meta('recover'));
  if(!n&&!Store.server&&CONFIG.server){Store.server=CONFIG.server;await Store.setMeta('server',CONFIG.server);await Store.setMeta('cursor','0')}
  if(!N&&/^http/.test(location.protocol)&&!Store.server){try{const r=await Store.http('/api/health',{url:location.origin,timeout:5000});if(r.app==='insta'){Store.server=location.origin;await Store.setMeta('server',location.origin);await Store.setMeta('cursor','0')}}catch(e){}}
  if(!n&&!Store.server){
   if(!await Store.seed())throw new Error('écriture impossible');
   const v1=N?N.loadV1():localStorage.getItem('db');
   if(v1)try{const r=C.importV1(D,JSON.parse(v1));if(!await Store.putLocal(r.puts,'u-admin'))throw new Error('disque plein');setTimeout(()=>toast('Données de Pannes 1.x reprises : '+pl(r.log,'panne')+(r.timers?', '+pl(r.timers,'chrono en cours','chronos en cours'):'')),400)}
   catch(e){console.error(e);setTimeout(()=>toast('Les données de Pannes 1.x n’ont pas pu être lues. Elles restent intactes sur le téléphone.',true),400)}}
  let s=null;try{s=JSON.parse(await Store.meta('session')||'null')}catch(e){}const u=s&&D.u[s.id];window._ready=true;
  if(u&&!u._del&&u.active!==false&&s.until>Date.now()&&u.pw&&s.h===C.sha256(u.pw.hash))await enter(u,true);else render();window.onNative()
 }catch(e){console.error(e);$('app').innerHTML='<div class="lgn"><h2>L’application ne peut pas lire ses données</h2><p class="mt">Rien n’a été modifié. Redémarrez l’appareil et vérifiez qu’il reste de l’espace. Détail : '+h(e.message)+'</p></div>'}
})();
