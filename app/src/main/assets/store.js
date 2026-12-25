/* Stockage local (SQLite sur Android, IndexedDB sur PC) et synchronisation avec le serveur, si l'usine en a un. */
(function(){
'use strict';
const C=Core,N=window.Native||null;
if(N&&N.sha256&&C.sha256('abc').slice(0,8)!=='ba7816bf'){ // moteur JavaScript défaillant : Java fait le calcul
 C.fast.sha256=s=>N.sha256(s);C.fast.pbkdf2=(p,salt,n)=>N.pbkdf2(p,salt,n)}
const D=C.empty(),M={};             // D : fiches ; M : état de synchronisation de chaque fiche
const mk=(k,id)=>k+':'+id;
let idb=null;
const rq=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const b64=s=>s.slice(s.indexOf(',')+1);

const android={
 async open(){},
 async load(){let last=0,out=[];for(;;){const t=N.page(last);if(!t)throw new Error('read');const p=JSON.parse(t);out=out.concat(p.rows);if(!p.rows.length)return out;last=p.last}},
 async commit(rows,wipe){return N.commit(JSON.stringify(rows),!!wipe)},
 async meta(k){return N.meta(k)||''}, async setMeta(k,v){return N.setMeta(k,v)},
 async photoPut(id,url,dirty){return N.photoPut(id,b64(url),dirty)},
 async photoGet(id){const t=N.photoGet(id);return t?'data:image/jpeg;base64,'+t:''},
 async photoList(dirty){return JSON.parse(N.photoList(dirty))}
};
const browser={
 async open(){idb=await new Promise((ok,ko)=>{const r=indexedDB.open('insta',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('docs');d.createObjectStore('meta');d.createObjectStore('photos',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})},
 async load(){return rq(idb.transaction('docs').objectStore('docs').getAll())},
 commit(rows,wipe){return new Promise(ok=>{const t=idb.transaction('docs','readwrite'),s=t.objectStore('docs');if(wipe)s.clear();rows.forEach(r=>s.put(r,mk(r[0],r[1])));t.oncomplete=()=>ok(true);t.onerror=t.onabort=()=>ok(false)})},
 async meta(k){return (await rq(idb.transaction('meta').objectStore('meta').get(k)))||''},
 async setMeta(k,v){await rq(idb.transaction('meta','readwrite').objectStore('meta').put(v,k));return true},
 async photoPut(id,url,dirty){await rq(idb.transaction('photos','readwrite').objectStore('photos').put({id,url,dirty:dirty?1:0,at:Date.now()}));return true},
 async photoGet(id){const p=await rq(idb.transaction('photos').objectStore('photos').get(id));return p?p.url:''},
 async photoList(dirty){return (await rq(idb.transaction('photos').objectStore('photos').getAll())).filter(p=>!dirty||p.dirty).map(p=>p.id)}
};
const A=N?android:browser;
/* Une écriture à la fois : deux clics rapides ne peuvent pas se croiser. */
let chain=Promise.resolve();const queue=fn=>{const p=chain.then(fn);chain=p.catch(()=>{});return p};

const row=(k,id,doc,m)=>[k,id,JSON.stringify(doc),m.rev,m.base?JSON.stringify(m.base):null,m.dirty,m.by||null];
async function write(list,wipe){const ok=await A.commit(list.map(x=>row(x.k,x.id,x.doc,x.m)),wipe);if(!ok)return false;if(wipe)C.KINDS.forEach(k=>{Object.keys(D[k]).forEach(i=>{delete D[k][i];delete M[mk(k,i)]})});list.forEach(x=>{D[x.k][x.id]=x.doc;M[mk(x.k,x.id)]=x.m});return true}
/* Modification locale : la mémoire n'est changée qu'après l'écriture réussie sur le disque. */
const local=(puts,by)=>puts.map(p=>{const k=p[0],doc=p[1],id=doc.id,m=M[mk(k,id)]||{rev:0,dirty:0,base:null};return {k,id,doc,m:{rev:m.rev,dirty:1,by:by||'',base:m.dirty?m.base:(D[k][id]||null)}}});
const S={D,M,photoCache:{},server:'',code:'',tokens:{},state:{last:0,err:'',busy:false},onChange(){},onAlert(){},onGone(){},
 async init(){await A.open();const rows=await A.load();rows.forEach(r=>{if(!D[r[0]])return;D[r[0]][r[1]]=JSON.parse(r[2]);M[mk(r[0],r[1])]={rev:r[3],base:r[4]?JSON.parse(r[4]):null,dirty:r[5],by:r[6]}});
  S.server=await A.meta('server');S.code=await A.meta('code');try{S.tokens=JSON.parse(await A.meta('tokens')||'{}')}catch(e){S.tokens={}}S.state.last=+(await A.meta('lastSync'))||0;return rows.length},
 seed(){return queue(()=>write(Seed.docs().map(x=>({k:x[0],id:x[1].id,doc:x[1],m:{rev:0,dirty:0,base:null,by:''}}))))},
 run(user,name,args){return queue(async()=>{const r=C.run(D,user,name,args);if(r.puts.length&&!await write(local(r.puts,user.id)))throw new C.Err('Non enregistré ! Libérez de l’espace sur l’appareil');S.kick();return r.result})},
 putLocal(puts,by){return queue(()=>write(local(puts,by)))},
 replaceAll(docs){return queue(()=>write(docs.filter(x=>D[x[0]]&&x[1]&&x[1].id).map(x=>({k:x[0],id:x[1].id,doc:x[1],m:{rev:0,dirty:0,base:null,by:''}})),true))},
 meta:k=>A.meta(k), setMeta:(k,v)=>A.setMeta(k,String(v)),
 async photoAdd(url){const id='ph'+C.uid();if(!await A.photoPut(id,url,true))throw new C.Err('Photo non enregistrée ! Libérez de l’espace sur l’appareil');S.photoCache[id]=url;S.kick();return id},
 photoRaw:(id,url,dirty)=>A.photoPut(id,url,dirty), photoIds:d=>A.photoList(!!d),
 async photo(id){if(S.photoCache[id])return S.photoCache[id];let u=await A.photoGet(id);if(!u&&S.server){const t=S.token();if(t)try{const r=await http('/api/photo/'+id,{token:t,raw:true});if(r.ok){u=await r.text();await A.photoPut(id,u,false)}}catch(e){}}if(u){const K=Object.keys(S.photoCache);if(K.length>40)delete S.photoCache[K[0]];S.photoCache[id]=u}return u},
 user:null, token(){return S.user&&S.tokens[S.user.id]||''},
 pending(){let n=0,d=0;for(const k in M){if(M[k].dirty===1)n++;else if(M[k].dirty===2)d++}return {n,denied:d}},
 kick(){if(!S.server)return;clearTimeout(S._t);S._t=setTimeout(()=>S.sync(),1200)}
};
async function http(path,o){o=o||{};const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),o.timeout||20000);try{const r=await fetch((o.url||S.server)+path,{method:o.body?'POST':'GET',headers:Object.assign({},o.body?{'Content-Type':'application/json'}:{},o.token?{Authorization:'Bearer '+o.token}:{}),body:o.body?JSON.stringify(o.body):undefined,signal:ctl.signal});if(o.raw)return r;const j=await r.json().catch(()=>({}));j._status=r.status;if(r.status===403&&j.gone)S.gone=true;return j}finally{clearTimeout(t)}}
S.http=http;
async function deviceId(){let d=await A.meta('device');if(!d){d='d'+C.uid();await A.setMeta('device',d)}return d}
/* Connexion au serveur. Rend {user} si acceptée, {refused} si le mot de passe est faux, {offline} si le serveur ne répond pas. */
S.remoteLogin=async(url,login,pass)=>{let r;try{r=await http('/api/login',{url,body:{login,pass,device:await deviceId()},timeout:6000})}catch(e){return {offline:true}}
 if(r._status===401||r._status===403||r._status===429)return {refused:r.error||'Identifiant ou mot de passe incorrect'};if(!r.token)return {offline:true};
 await queue(async()=>{const m=M['u:'+r.user.id];if(!m||!m.dirty||!S.server)await write([{k:'u',id:r.user.id,doc:r.user,m:{rev:r.rev,dirty:0,base:null}}])});S.tokens[r.user.id]=r.token;await A.setMeta('tokens',JSON.stringify(S.tokens));S.code=r.code;await A.setMeta('code',r.code);return {user:D.u[r.user.id]}};
S.link=async(url,login,pass)=>{url=url.trim().replace(/\/+$/,'');if(!/^https?:\/\/[^\s/]+/.test(url))throw new C.Err('Adresse du serveur incorrecte, exemple : http://192.168.1.20:8080');
 let h;try{h=await http('/api/health',{url,timeout:6000})}catch(e){throw new C.Err('Le serveur ne répond pas à cette adresse')}if(h.app!=='insta')throw new C.Err('Cette adresse n’est pas un serveur INSTA Maintenance');
 const r=await S.remoteLogin(url,login,pass);if(r.offline)throw new C.Err('Le serveur ne répond pas à cette adresse');if(r.refused)throw new C.Err(r.refused);
 if(S.pending().n&&r.user.role!=='admin')throw new C.Err('Cet appareil contient déjà des données : reliez-le avec un compte administrateur du serveur');
 await queue(()=>write(Object.keys(M).filter(k=>M[k].dirty).map(k=>{const i=k.indexOf(':'),kk=k.slice(0,i),id=k.slice(i+1);return {k:kk,id,doc:D[kk][id],m:Object.assign({},M[k],{by:r.user.id,dirty:kk==='u'&&id===r.user.id?0:1})}})));
 /* Les pannes d'exemple de la version 2.0 n'existent pas sur le serveur. */
 await queue(()=>write(Object.keys(D.f).filter(id=>D.f[id].sample&&!M['f:'+id].dirty&&!M['f:'+id].rev).map(id=>({k:'f',id,doc:{id,_del:true},m:{rev:0,dirty:0,base:null}}))));
 S.server=url;await A.setMeta('server',url);await A.setMeta('cursor','0');return r.user};
S.unlink=async()=>{S.server='';S.code='';S.tokens={};await A.setMeta('server','');await A.setMeta('code','');await A.setMeta('tokens','{}')};

const mergeIn=(k,id,theirs,rev)=>{const cur=D[k][id],m=M[mk(k,id)];if(!m||!m.dirty)return [{k,id,doc:theirs,m:{rev,dirty:0,base:null}}];
 const g=C.merge(m.base,cur,theirs),dirty=JSON.stringify(g.doc)!==JSON.stringify(theirs)?1:0,out=[{k,id,doc:g.doc,m:{rev,dirty,by:m.by,base:dirty?theirs:null}}];
 if(k==='u'&&cur.pw&&!theirs.pw)out[0].doc.pw=cur.pw;
 const cf=k==='u'?[]:g.conflicts.filter(c=>c.k!=='log'&&c.k!=='nextNo');if(cf.length){const c={id:C.uid(),at:Date.now(),kind:k,ref:id,label:(theirs.no?'Panne '+theirs.no:theirs.ref||theirs.name||'Réglages'),who:m.by&&D.u[m.by]?D.u[m.by].name:'',fields:cf};out.push({k:'c',id:c.id,doc:c,m:{rev:0,dirty:1,by:m.by,base:null}})}return out};
let again=false;
S.sync=async()=>{if(!S.server||!S.user)return;if(S.state.busy){again=true;return}S.state.busy=true;S.state.err='';S.gone=false;let changed=false;const alerts=[];
 try{
  for(let turn=0;turn<30;turn++){
   const by={};Object.keys(M).forEach(k=>{if(M[k].dirty===1){const t=S.tokens[M[k].by]?M[k].by:'';if(t)(by[t]=by[t]||[]).push(k)}});const who=Object.keys(by)[0];if(!who)break;
   const keys=by[who].sort((a,b)=>'uspefirmca'.indexOf(a[0])-'uspefirmca'.indexOf(b[0])).slice(0,150),sent=keys.map(k=>{const i=k.indexOf(':');return {k:k.slice(0,i),id:k.slice(i+1),rev:M[k].rev,doc:D[k.slice(0,i)][k.slice(i+1)]}});
   const snap=sent.map(s=>JSON.stringify(s.doc)),r=await http('/api/push',{token:S.tokens[who],body:{docs:sent}});
   if(r._status===401){delete S.tokens[who];await A.setMeta('tokens',JSON.stringify(S.tokens));if(S.user&&who===S.user.id)throw new C.Err('Session du serveur expirée : déconnectez-vous puis reconnectez-vous');continue}
   if(r._status===403&&r.gone){delete S.tokens[who];await A.setMeta('tokens',JSON.stringify(S.tokens));if(who===S.user.id)throw new C.Err('Ce compte a été désactivé');S.gone=false;continue}
   if(!r.res)throw new C.Err(r.error||'Réponse du serveur incorrecte');
   await queue(async()=>{const w=[];r.res.forEach((x,i)=>{const s=sent[i],m=M[mk(s.k,s.id)];if(x.rev&&!x.conflict){const same=JSON.stringify(D[s.k][s.id])===snap[i],doc=x.doc||s.doc;w.push(same?{k:s.k,id:s.id,doc,m:{rev:x.rev,dirty:0,base:null}}:{k:s.k,id:s.id,doc:x.doc?C.merge(s.doc,D[s.k][s.id],x.doc).doc:D[s.k][s.id],m:{rev:x.rev,dirty:1,by:m.by,base:doc}})}
     else if(x.conflict)w.push(...mergeIn(s.k,s.id,x.doc,x.rev));else w.push({k:s.k,id:s.id,doc:D[s.k][s.id],m:Object.assign({},m,{dirty:2,why:x.denied})})});if(!await write(w))throw new C.Err('Non enregistré ! Libérez de l’espace sur l’appareil')});changed=true}
  const tk=S.token();if(!tk)throw new C.Err('Connectez-vous avec le serveur joignable pour synchroniser');
  let cur=+(await A.meta('cursor'))||0;const first=!cur,role=S.user.role;
  for(;;){const r=await http('/api/pull?since='+cur,{token:tk});if(r._status===401){delete S.tokens[S.user.id];await A.setMeta('tokens',JSON.stringify(S.tokens));throw new C.Err('Session du serveur expirée : déconnectez-vous puis reconnectez-vous')}if(!r.docs)throw new C.Err(r.error||'Réponse du serveur incorrecte');
   await queue(async()=>{const w=[];r.docs.forEach(x=>{if(!D[x.k])return;const m=M[mk(x.k,x.id)];if(m&&m.rev>=x.rev)return;if(x.k==='f'&&!first&&!D.f[x.id]&&x.doc.prio==='A'&&x.doc.status==='new')alerts.push(x.doc);if(x.k==='u'&&!x.doc.pw&&D.u[x.id]&&D.u[x.id].pw&&(!m||!m.dirty)){if(!x.doc._del)x.doc.pw=D.u[x.id].pw}w.push(...mergeIn(x.k,x.id,x.doc,x.rev))});if(w.length){changed=true;if(!await write(w))throw new C.Err('Non enregistré ! Libérez de l’espace sur l’appareil')}cur=r.next;await A.setMeta('cursor',String(cur))});if(!r.more)break}
  const meNow=D.u[S.user.id];if(meNow&&!meNow._del&&meNow.role!==role&&C.can(meNow,'audit')){await A.setMeta('cursor','0');again=true} // nouveau rôle : relire ce qui était masqué
  for(const id of await A.photoList(true)){const u=await A.photoGet(id);if(!u)continue;const r=await http('/api/photo/'+id,{token:tk,body:{data:u},timeout:60000});if(r.ok)await A.photoPut(id,u,false)}
  S.state.last=Date.now();await A.setMeta('lastSync',String(S.state.last));
 }catch(e){S.state.err=e instanceof C.Err?e.message:'Serveur injoignable. Tout reste enregistré sur cet appareil.'}
 S.state.busy=false;if(S.gone){delete S.tokens[S.user.id];await A.setMeta('tokens',JSON.stringify(S.tokens));S.onGone();return}if(changed||alerts.length)S.onChange();else S.onChange('state');if(alerts.length)S.onAlert(alerts);if(again){again=false;S.kick()}};
/* Fiches refusées par le serveur (droits) : reprendre la version du serveur. */
S.dropDenied=()=>queue(async()=>{const w=[];Object.keys(M).filter(k=>M[k].dirty===2).forEach(k=>{const i=k.indexOf(':'),kk=k.slice(0,i),id=k.slice(i+1),m=M[k];w.push({k:kk,id,doc:m.rev&&m.base?m.base:{id,_del:true},m:{rev:m.rev,dirty:0,base:null}})});await write(w)});
window.Store=S;
})();
