/* Règles métier communes à l'application et au serveur (aucune dépendance, aucun accès à l'écran). */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.Core=f()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const DAY=864e5,MIN=6e4;
const KINDS=['f','i','e','p','m','r','u','s','a','c'];
/* Règles d'accès demandées par l'atelier : seul l'administrateur gère les comptes ; les chefs d'équipe et de ligne déclarent ;
   maintenancier, technicien méthode, ingénieur et chef de service interviennent et clôturent. */
const ROLES={admin:'Administrateur',chef:'Chef d’équipe',ligne:'Chef de ligne',tech:'Maintenancier',meth:'Technicien méthode',ing:'Ingénieur',resp:'Chef de service',mag:'Magasinier',oper:'Opérateur (consultation)',prod:'Production (consultation)'};
const OLD_ROLES=['oper','prod'];     // comptes de la version 2.0 : ils restent lisibles, mais on n'en crée plus
const PERMS={
 admin:['*'],
 chef:['create','stats'],
 ligne:['create','stats'],
 tech:['edit','work','test','validate','avail','reserve','stats','ai'],
 meth:['edit','assign','work','test','validate','cancel','avail','equip','part','reserve','stats','export','ai'],
 ing:['edit','assign','work','test','validate','cancel','avail','equip','part','reserve','stats','export','ai'],
 resp:['edit','assign','work','test','validate','cancel','avail','equip','part','move','reserve','stats','export','ai','audit','lists'],
 mag:['part','move','reserve','export'],
 oper:[],
 prod:['stats','export']};
const PERM_LABELS={create:'Déclarer une panne',edit:'Modifier une panne',assign:'Attribuer à un technicien',work:'Saisir une intervention',test:'Tester le fonctionnement',validate:'Valider et clôturer',cancel:'Annuler une panne',avail:'Changer la disponibilité',equip:'Gérer les équipements',part:'Gérer les pièces',move:'Entrées et sorties de stock',reserve:'Réserver une pièce',stats:'Voir les statistiques',export:'Exporter PDF et Excel',ai:'Utiliser l’assistant',audit:'Voir le journal',backup:'Sauvegarder les données',lists:'Modifier les listes',users:'Gérer les utilisateurs',settings:'Régler l’application'};
const STATUS={new:'Nouvelle',progress:'En cours',parts:'En attente de pièces',supplier:'En attente de fournisseur',adjust:'Réglage long',done:'Terminée',cancelled:'Annulée'};
const PRIO={A:'Urgent',B:'Court terme',C:'Normal / jour'};
const AVAIL={ok:'Disponible',lim:'Disponible avec limitations',no:'Non disponible'};
const CATS={elec:'Électrique',mec:'Mécanique',unk:'Inconnu',safe:'Sécurité / Environnement',hyd:'Huile / Hydraulique',mix:'Mécanique + électrique'};
const STEPS=['Déclaration','Attribution','Diagnostic','Intervention','Demande de pièces','Réparation','Test de fonctionnement','Validation','Clôture'];
const TRANS={new:['progress','parts','supplier','adjust','cancelled'],progress:['parts','supplier','adjust','cancelled'],parts:['progress','supplier','adjust','cancelled'],supplier:['progress','parts','adjust','cancelled'],adjust:['progress','parts','supplier','cancelled'],done:['progress'],cancelled:['new']};
const can=(u,p)=>!!u&&u.active!==false&&!u.mustChange&&!!PERMS[u.role]&&(PERMS[u.role][0]==='*'||PERMS[u.role].indexOf(p)>=0);
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
const S=x=>String(x==null?'':x).trim();
const low=x=>S(x).toLowerCase();
const norm=x=>low(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’´`']/g,' ');
const live=o=>Object.keys(o||{}).map(k=>o[k]).filter(d=>d&&!d._del);
const empty=()=>{const D={};KINDS.forEach(k=>D[k]={});return D};
class Err extends Error{}
const fail=m=>{throw new Err(m)};

/* ---- mots de passe : PBKDF2-HMAC-SHA256 en JavaScript pur, car crypto.subtle manque sur un PC en http ---- */
const K=new Int32Array(64),H0=new Int32Array(8);(()=>{let n=2,i=0;const fr=x=>((x-Math.floor(x))*4294967296)|0;while(i<64){let p=true;for(let d=2;d*d<=n;d++)if(n%d===0){p=false;break}if(p){if(i<8)H0[i]=fr(Math.sqrt(n));K[i++]=fr(Math.cbrt(n))}n++}})();
const W=new Int32Array(64);
function comp(h,w){for(let i=0;i<16;i++)W[i]=w[i];
 for(let i=16;i<64;i++){const a=W[i-15],b=W[i-2];W[i]=(W[i-16]+((a>>>7|a<<25)^(a>>>18|a<<14)^a>>>3)+W[i-7]+((b>>>17|b<<15)^(b>>>19|b<<13)^b>>>10))|0}
 let a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],j=h[7];
 for(let i=0;i<64;i++){const t=(j+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+W[i])|0,u=(((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c))|0;j=g;g=f;f=e;e=(d+t)|0;d=c;c=b;b=a;a=(t+u)|0}
 h[0]=h[0]+a|0;h[1]=h[1]+b|0;h[2]=h[2]+c|0;h[3]=h[3]+d|0;h[4]=h[4]+e|0;h[5]=h[5]+f|0;h[6]=h[6]+g|0;h[7]=h[7]+j|0}
function utf8(s){const o=[];for(const ch of String(s)){let c=ch.codePointAt(0);if(c<128)o.push(c);else if(c<2048)o.push(192|c>>6,128|c&63);else if(c<65536)o.push(224|c>>12,128|c>>6&63,128|c&63);else o.push(240|c>>18,128|c>>12&63,128|c>>6&63,128|c&63)}return o}
function hashFrom(st,bytes,prior){const h=Int32Array.from(st),len=bytes.length,b=bytes.slice();b.push(128);while(b.length%64!==56)b.push(0);const bits=(len+prior)*8;b.push(0,0,0,Math.floor(bits/4294967296)&255,bits>>>24&255,bits>>>16&255,bits>>>8&255,bits&255);
 const w=new Int32Array(16);for(let o=0;o<b.length;o+=64){for(let i=0;i<16;i++)w[i]=b[o+i*4]<<24|b[o+i*4+1]<<16|b[o+i*4+2]<<8|b[o+i*4+3];comp(h,w)}return h}
const toBytes=h=>{const o=[];for(let i=0;i<8;i++)o.push(h[i]>>>24&255,h[i]>>>16&255,h[i]>>>8&255,h[i]&255);return o};
const hex=b=>b.map(x=>(x<16?'0':'')+x.toString(16)).join('');
const unhex=s=>(s.match(/../g)||[]).map(x=>parseInt(x,16));
/* Calcul de secours fourni par Android si celui-ci se trompe (voir store.js). */
const fast={};
const sha256=s=>fast.sha256&&typeof s==='string'?fast.sha256(s):hex(toBytes(hashFrom(H0,typeof s==='string'?utf8(s):s,0)));
function pbkdf2(pass,saltHex,iter){if(fast.pbkdf2){const r=fast.pbkdf2(String(pass),saltHex,iter);if(/^[0-9a-f]{64}$/.test(r))return r}let k=utf8(pass);if(k.length>64)k=toBytes(hashFrom(H0,k,0));while(k.length<64)k.push(0);
 const mk=x=>{const w=new Int32Array(16);for(let i=0;i<16;i++)w[i]=(k[i*4]^x)<<24|(k[i*4+1]^x)<<16|(k[i*4+2]^x)<<8|(k[i*4+3]^x);const h=Int32Array.from(H0);comp(h,w);return h};
 const I=mk(0x36),O=mk(0x5c);let u=hashFrom(O,toBytes(hashFrom(I,unhex(saltHex).concat([0,0,0,1]),64)),64);const r=Int32Array.from(u),w=new Int32Array(16),h=new Int32Array(8);w[8]=0x80000000|0;w[15]=768;
 for(let n=1;n<iter;n++){for(let i=0;i<8;i++)w[i]=u[i];h.set(I);comp(h,w);for(let i=0;i<8;i++)w[i]=h[i];h.set(O);comp(h,w);for(let i=0;i<8;i++){u[i]=h[i];r[i]^=h[i]}}
 return hex(toBytes(r))}
function rnd(n){const a=new Uint8Array(n);(typeof crypto!=='undefined'?crypto:globalThis.crypto).getRandomValues(a);return Array.from(a)}
const uid=()=>Date.now().toString(36)+hex(rnd(6));
const makePw=p=>{const salt=hex(rnd(16)),iter=60000;return {salt,iter,hash:pbkdf2(p,salt,iter)}};
const checkPw=(p,pw)=>{if(!pw||!pw.hash)return false;const h=pbkdf2(p,pw.salt,pw.iter);let d=h.length^pw.hash.length;for(let i=0;i<h.length;i++)d|=h.charCodeAt(i)^pw.hash.charCodeAt(i);return d===0};
function pwRule(p,login){p=String(p||'');if(p.length<8)return 'Au moins 8 caractères';if(!/[a-zA-Z\u0600-\u06ff]/.test(p)||!/\d/.test(p))return 'Mettez au moins une lettre et un chiffre';if(p==='Insta2027!'||(login&&low(p)===low(login)))return 'Choisissez un mot de passe différent';return ''}

/* ---- lecture ---- */
const numOf=no=>parseInt(String(no),10)||0;
const isOpen=f=>f.status!=='done'&&f.status!=='cancelled';
const toCheck=f=>isOpen(f)&&!!f.endAt;
const cfg=D=>D.s.main||{};
function downSegs(f,now){const end=f.endAt||(f.status==='cancelled'?f.closedAt:0)||now;
 if(typeof f.minOverride==='number')return f.minOverride>0?[[f.downSince,f.downSince+f.minOverride*MIN]]:[];
 const L=(f.availLog||[]).slice().sort((a,b)=>a.at-b.at),o=[];L.forEach((x,i)=>{if(x.state!=='no')return;const a=x.at,b=Math.min(end,i+1<L.length?L[i+1].at:end);if(b>a)o.push([a,b])});return o}
const downtime=(f,now,from,to)=>downSegs(f,now||Date.now()).reduce((s,x)=>s+Math.max(0,Math.min(x[1],to||Infinity)-Math.max(x[0],from||0)),0)/MIN;
const curAvail=f=>{const L=f.availLog||[];return L.length?L.reduce((a,b)=>b.at>=a.at?b:a).state:''};
/* Index gardés pendant un seul calcul synchrone : évite de relire toutes les fiches pour chaque panne. */
let IX=null;
function cached(D,fn){if(IX&&IX.D===D)return fn();const old=IX;IX={D};try{return fn()}finally{IX=old}}
const indexBy=(L,key)=>{const m=new Map();L.forEach(x=>{const k=key(x),a=m.get(k);if(a)a.push(x);else m.set(k,[x])});return m};
const ivOf=(D,fid)=>{let L;if(IX&&IX.D===D){IX.iv=IX.iv||indexBy(live(D.i),i=>i.fid);L=(IX.iv.get(fid)||[]).slice()}else L=live(D.i).filter(i=>i.fid===fid);return L.sort((a,b)=>a.start-b.start)};
const ivMin=i=>typeof i.minutes==='number'&&i.minutes>=0?i.minutes:i.end?Math.max(0,Math.round((i.end-i.start)/MIN)):0;
const stock=(D,pid)=>{let L;if(IX&&IX.D===D){IX.st=IX.st||indexBy(live(D.m),m=>m.pid);L=IX.st.get(pid)||[]}else L=live(D.m).filter(m=>m.pid===pid);return {qty:L.reduce((s,m)=>s+m.qty,0),known:L.length>0}};
const reserved=(D,pid)=>live(D.r).filter(r=>r.pid===pid&&r.state==='open').reduce((s,r)=>s+r.qty,0);
const isLow=(D,p)=>p.min>0&&stock(D,p.id).qty-reserved(D,p.id)<p.min;
function cost(D,f){let labor=0,parts=0,ext=0;ivOf(D,f.id).forEach(i=>{labor+=ivMin(i)/60*(+i.rate||0);ext+=+i.extCost||0;(i.parts||[]).forEach(p=>{parts+=p.qty*(+p.price||0)})});return {labor,parts,ext,total:labor+parts+ext}}
function steps(D,f){const I=ivOf(D,f.id),R=live(D.r).filter(r=>r.fid===f.id),st=x=>x?'done':'todo';
 const parts=R.length||I.some(i=>(i.parts||[]).length),s=['done',st(f.agent),st(I.some(i=>i.diagnosis||i.cause)),st(I.length),parts?(R.some(r=>r.state==='open')?'todo':'done'):'skip',st(I.some(i=>i.end&&(i.action||(i.actions||[]).length))),st(f.test&&f.test.ok),f.noValidation?'skip':st(f.validation&&f.validation.ok),st(f.status==='done')];
 if(f.status==='done')return s.map(x=>x==='todo'?'skip':x);
 const c=s.indexOf('todo');if(c>=0&&f.status!=='cancelled')s[c]='current';return s}
function repeats(D,f){if(!f.type||!(f.equipId||f.equipName))return 0;const d=(cfg(D).repeatDays||30)*DAY;let L;if(IX&&IX.D===D){IX.ty=IX.ty||{i:indexBy(live(D.f).filter(x=>x.type),x=>x.equipId+'|'+x.type.fr),n:indexBy(live(D.f).filter(x=>x.type),x=>x.equipName+'|'+x.type.fr)};L=(f.equipId?IX.ty.i:IX.ty.n).get((f.equipId||f.equipName)+'|'+f.type.fr)||[]}else L=live(D.f);return L.filter(x=>x.status!=='cancelled'&&x.type&&x.type.fr===f.type.fr&&(f.equipId?x.equipId===f.equipId:x.equipName===f.equipName)&&x.downSince<=f.downSince&&x.downSince>f.downSince-d).length}
function filter(D,q,now){q=q||{};const s=norm(q.text);return live(D.f).filter(f=>{
 if(q.archive==='only'?!f.archivedAt:q.archive!=='all'&&f.archivedAt)return false;
 if(q.from&&f.downSince<q.from)return false; if(q.to&&f.downSince>q.to)return false;
 if(q.plant&&f.plant!==q.plant)return false; if(q.equipId&&f.equipId!==q.equipId)return false;
 if(q.prio&&f.prio!==q.prio)return false;
 if(q.status){if(q.status==='open'?!isOpen(f):q.status==='check'?!toCheck(f):f.status!==q.status)return false}
 if(q.tech&&f.agent!==q.tech&&!ivOf(D,f.id).some(i=>i.tech===q.tech))return false;
 if(q.type&&!(f.type&&f.type.fr===q.type))return false; if(q.cat&&(f.cats||[]).indexOf(q.cat)<0)return false;
 if(q.avail&&curAvail(f)!==q.avail)return false; if(q.sample===false&&f.sample)return false;
 if(s&&norm([f.no,f.equipName,f.shortName,f.cost,f.plant,f.type&&f.type.fr,f.desc,f.declarant,f.agent,f.responsible].join(' ')).indexOf(s)<0)return false;
 return true}).sort((a,b)=>b.downSince-a.downSince||numOf(b.no)-numOf(a.no))}
function group(L,key,val){const m=new Map();L.forEach(x=>{const k=key(x);if(k==null||k==='')return;const v=m.get(k)||{k,n:0,min:0};v.n++;v.min+=val?val(x):0;m.set(k,v)});return Array.from(m.values())}
/* MTBF = (temps calendaire × nb de machines − arrêts) × heures d'ouverture/24 ÷ nb de pannes. MTTR = arrêt moyen des pannes terminées. */
function stats(D,q,now){now=now||Date.now();const from=q.from||now-30*DAY,to=Math.min(q.to||now,now);
 const base=Object.assign({},q,{from:0,to:0,archive:'all'});
 const all=filter(D,base).filter(f=>f.status!=='cancelled'),inAll=new Set(all),L=all.filter(f=>f.downSince>=from&&f.downSince<=to);
 const dt=f=>downtime(f,now,from,to),over=all.filter(f=>dt(f)>0);
 const eq=live(D.e).filter(e=>(!q.equipId||e.id===q.equipId)&&(!q.plant||e.plant===q.plant));
 const nEq=Math.max(eq.length,q.equipId?1:0),span=Math.max(1,(to-from)/MIN),down=over.reduce((s,f)=>s+dt(f),0),cal=nEq*span;
 const openR=Math.min(24,Math.max(1,cfg(D).openHours||24))/24;
 const fin=L.filter(f=>f.endAt&&downtime(f,now)>0);
 const I=live(D.i).filter(i=>i.start>=from&&i.start<=to&&(!q.tech||i.tech===q.tech)&&D.f[i.fid]&&!D.f[i.fid]._del&&inAll.has(D.f[i.fid]));
 const label=f=>f.shortName&&norm(f.shortName)!==norm(f.equipName)?f.equipName+' · '+f.shortName:f.equipName;
 const both=[...new Set(L.concat(over))],mk=(key)=>group(both,key,dt).map(g=>{g.n=L.filter(f=>key(f)===g.k).length;return g}).sort((a,b)=>b.min-a.min||b.n-a.n);
 const techs=group(I,i=>i.tech,ivMin).map(g=>{const mine=I.filter(i=>i.tech===g.k),fs=[...new Set(mine.map(i=>i.fid))].map(id=>D.f[id]);return {k:g.k,n:g.n,min:g.min,fails:fs.length,closed:fs.filter(f=>f.status==='done').length,avg:g.n?g.min/g.n:0,rework:fs.filter(f=>(f.log||[]).some(l=>l.code==='testko'||l.code==='reject')).length}}).sort((a,b)=>b.n-a.n);
 const use={};I.forEach(i=>(i.parts||[]).forEach(p=>{const u=use[p.pid]||(use[p.pid]={pid:p.pid,k:D.p[p.pid]?D.p[p.pid].ref+' · '+D.p[p.pid].name:p.ref||p.pid,n:0,cost:0});u.n+=p.qty;u.cost+=p.qty*(+p.price||0)}));
 const c={labor:0,parts:0,ext:0,total:0};I.forEach(i=>{const l=ivMin(i)/60*(+i.rate||0),p=(i.parts||[]).reduce((s,x)=>s+x.qty*(+x.price||0),0),e=+i.extCost||0;c.labor+=l;c.parts+=p;c.ext+=e;c.total+=l+p+e});
 const rep={};L.forEach(f=>{const n=repeats(D,f);if(n>=(cfg(D).repeatN||3)){const k=(f.equipId||f.equipName)+'|'+f.type.fr;if(!rep[k]||rep[k].n<n)rep[k]={k:label(f)+' / '+f.type.fr,n,min:0,equipId:f.equipId,type:f.type}}});
 const nb=Math.min(31,Math.max(1,Math.ceil((to-from)/DAY))),w=(to-from)/nb,trend=[];for(let i=0;i<nb;i++){const a=from+i*w,b=a+w;const X=L.filter(f=>f.downSince>=a&&(f.downSince<b||(i===nb-1&&f.downSince<=b)));trend.push({a,b,n:X.length,min:over.reduce((s,f)=>s+downtime(f,now,a,b),0)})}
 return {from,to,list:L,n:L.length,open:L.filter(isOpen).length,down,nEq,mtbf:L.length?Math.max(0,cal-down)*openR/L.length:null,mttr:fin.length?fin.reduce((s,f)=>s+downtime(f,now),0)/fin.length:null,avail:cal?Math.max(0,1-down/cal):null,
  byEquip:mk(label),byPlant:mk(f=>f.plant||'—'),byType:mk(f=>f.type?f.type.fr:'—'),byPrio:['A','B','C'].map(p=>({k:p,n:L.filter(f=>f.prio===p).length})),byStatus:Object.keys(STATUS).map(s=>({k:s,n:L.filter(f=>f.status===s).length})),techs,parts:Object.keys(use).map(k=>use[k]).sort((a,b)=>b.n-a.n),cost:c,nIv:I.length,rep:Object.keys(rep).map(k=>rep[k]).sort((a,b)=>b.n-a.n),trend}}

/* ---- écriture : chaque opération renvoie la liste des fiches à enregistrer d'un seul coup ---- */
/* Le déclarant peut corriger sa déclaration tant que personne ne l'a prise en charge. */
const ownNew=(u,f)=>!!f&&!f._del&&can(u,'create')&&f.declarantId===u.id&&f.status==='new'&&!f.agent;
function ctx(D,user,now){const T={D,user,now:now||Date.now(),puts:new Map()};
 T.get=(k,id)=>T.puts.has(k+id)?T.puts.get(k+id)[1]:D[k][id];
 T.edit=(k,id)=>{const o=T.get(k,id);if(!o||o._del)fail('Cette fiche n’existe plus');if(T.puts.has(k+id))return o;const c=clone(o);T.puts.set(k+id,[k,c]);return c};
 T.add=(k,o)=>{if(!o.id)o.id=uid();T.puts.set(k+o.id,[k,o]);return o};
 T.need=p=>{if(!can(user,p))fail('Votre rôle ne permet pas cette opération')};
 T.audit=(what,target,detail)=>T.add('a',{id:uid(),at:T.now,userId:user.id,by:user.name,what,target:target||'',detail:detail||''});
 T.log=(f,what,note,code)=>f.log.push({id:uid(),at:T.now,by:user.name,what,note:note||'',code});
 T.out=()=>Array.from(T.puts.values());return T}
const need=(v,m)=>{if(!S(v))fail(m)};
function nextNo(D,dev){let n=(cfg(D).nextNo||1)-1;for(const k in D.f)n=Math.max(n,D.f[k]&&D.f[k].no?numOf(D.f[k].no):0);return String(n+1)+(dev?'-'+dev:'')}
function equipState(T,equipId,state,why,force){if(T.past)return;const e=T.get('e',equipId);if(!e||e._del)return;let s=state;
 if(!force){const rank={ok:0,lim:1,no:2};live(T.D.f).map(f=>T.get('f',f.id)).concat(T.out().filter(x=>x[0]==='f'&&!T.D.f[x[1].id]).map(x=>x[1])).forEach(f=>{if(f.equipId===equipId&&isOpen(f)&&!f.endAt&&!f._del){const a=curAvail(f)||'ok';if(rank[a]>rank[s])s=a}})}
 if(e.avail===s)return;const c=T.edit('e',equipId);c.availLog=(c.availLog||[]).concat([{id:uid(),at:T.now,by:T.user.name,from:c.avail,state:s,why}]);c.avail=s;T.audit('Disponibilité',c.name+(c.shortName?' · '+c.shortName:''),AVAIL[s])}
const setF=(f,state,at)=>{if(curAvail(f)!==state)f.availLog=(f.availLog||[]).concat([{id:uid(),at,state}])};
const ops={
 declare(T,x){T.need('create');if(!PRIO[x.prio])fail('Choisissez la priorité');if(!AVAIL[x.avail])fail('Indiquez la disponibilité de la machine');
  const e=x.equipId?T.get('e',x.equipId):null;if(!e||e._del)fail('Choisissez l’équipement');
  if(!x.quick){need(x.declarant,'Indiquez le déclarant');if(!x.type&&!S(x.desc))fail('Choisissez le type de panne ou décrivez-la')}
  const since=x.downSince||T.now;if(since>T.now+MIN)fail('Cette heure n’est pas encore passée');
  const f=T.add('f',{id:x.id||uid(),no:nextNo(T.D,x.dev),createdAt:T.now,downSince:since,declarant:S(x.declarant)||T.user.name,declarantId:T.user.id,equipId:e.id,equipName:e.name,shortName:e.shortName||'',cost:S(x.cost)||e.cost||'',plant:S(x.plant)||e.plant||'',pos:S(x.pos),type:x.type||null,cats:x.cats&&x.cats.length?x.cats:['unk'],desc:S(x.desc),prio:x.prio,availLog:[{id:uid(),at:since,state:x.avail}],status:'new',agent:'',responsible:S(x.responsible),target:S(x.target),meter:S(x.meter),photos:x.photos||[],comments:S(x.comment)?[{id:uid(),at:T.now,by:T.user.name,text:S(x.comment)}]:[],log:[],ai:[],quick:!!x.quick});
  T.log(f,'Déclaration');if(x.agent){T.need('assign');f.agent=S(x.agent);T.log(f,'Attribution',f.agent)}equipState(T,e.id,x.avail,'Panne '+f.no);T.audit('Panne déclarée',f.no,e.name);return f},
 update(T,id,p){if(!ownNew(T.user,T.get('f',id)))T.need('edit');const f=T.edit('f',id);if(!isOpen(f)&&!can(T.user,'validate'))fail('Cette panne est clôturée');const ch=[];
  if(p.equipId&&p.equipId!==f.equipId){const e=T.get('e',p.equipId);if(!e||e._del)fail('Choisissez l’équipement');const old=f.equipId;f.equipId=e.id;f.equipName=e.name;f.shortName=e.shortName||'';ch.push('équipement');if(isOpen(f)&&!f.endAt){if(old)equipState(T,old,'ok','Panne '+f.no);equipState(T,e.id,curAvail(f)||'ok','Panne '+f.no)}}
  ['cost','plant','pos','desc','declarant','responsible','target','meter','supplier','prevention','group','noteRole'].forEach(k=>{if(k in p&&S(p[k])!==S(f[k])){f[k]=S(p[k]);ch.push(k)}});
  if(p.prio&&p.prio!==f.prio){if(!PRIO[p.prio])fail('Choisissez la priorité');ch.push('priorité '+f.prio+' → '+p.prio);f.prio=p.prio}
  if('type' in p&&JSON.stringify(p.type)!==JSON.stringify(f.type)){f.type=p.type;ch.push('type')}
  if(p.cats&&p.cats.join()!==(f.cats||[]).join()){f.cats=p.cats;ch.push('catégorie')} if(p.hints&&p.hints.join('|')!==(f.hints||[]).join('|')){f.hints=p.hints;ch.push('résolution')}
  if(p.photos&&p.photos.join()!==(f.photos||[]).join()){f.photos=p.photos;ch.push('photos')}
  if(p.downSince&&p.downSince!==f.downSince){if(p.downSince>T.now+MIN)fail('Cette heure n’est pas encore passée');if(f.endAt&&p.downSince>f.endAt)fail('La fin est avant le début');const d=p.downSince;(f.availLog||[]).forEach(a=>{if(a.at===f.downSince||a.at<d)a.at=d});f.downSince=d;ch.push('début')}
  if('minOverride' in p&&p.minOverride!==f.minOverride){if(p.minOverride===null)delete f.minOverride;else{if(!isFinite(p.minOverride)||p.minOverride<0||p.minOverride>5e6)fail('Indiquez les minutes d’arrêt');f.minOverride=Math.round(p.minOverride)}ch.push('temps d’arrêt')}
  if(!ch.length){T.puts.delete('f'+id);return f}T.log(f,'Modification',ch.join(', '));T.audit('Panne modifiée',f.no,ch.join(', '));return f},
 assign(T,id,agent,target,resp){T.need('assign');need(agent,'Choisissez le technicien');const f=T.edit('f',id);if(!isOpen(f))fail('Cette panne est clôturée');f.agent=S(agent);if(target!==undefined)f.target=S(target);if(resp!==undefined)f.responsible=S(resp);T.log(f,'Attribution',f.agent);T.audit('Panne attribuée',f.no,f.agent);return f},
 take(T,id){T.need('work');const f=T.edit('f',id);if(!isOpen(f))fail('Cette panne est clôturée');f.agent=T.user.name;T.log(f,'Attribution',f.agent);T.audit('Panne attribuée',f.no,f.agent);return f},
 status(T,id,st,note){T.need(st==='cancelled'?'cancel':'work');const f=T.edit('f',id);if((TRANS[f.status]||[]).indexOf(st)<0)fail('Changement d’état impossible');if((f.status==='done'||f.status==='cancelled')&&!can(T.user,'validate'))fail('Votre rôle ne permet pas cette opération');
  if(st==='cancelled')need(note,'Indiquez le motif');const old=f.status;f.status=st;
  if(old==='done'||old==='cancelled'){delete f.closedAt;delete f.endAt;delete f.test;delete f.validation;delete f.archivedAt;}
  if(st==='cancelled'){if(curAvail(f)==='no'&&!f.endAt)setF(f,'ok',T.now);f.closedAt=T.now;live(T.D.r).filter(r=>r.fid===id&&r.state==='open').forEach(r=>{T.edit('r',r.id).state='cancelled'});if(f.equipId)equipState(T,f.equipId,'ok','Panne '+f.no+' annulée')}
  T.log(f,STATUS[old]+' → '+STATUS[st],note);T.audit('État de la panne',f.no,STATUS[st]+(S(note)?' : '+S(note):''));return f},
 comment(T,id,text){need(text,'Écrivez d’abord le commentaire');const f=T.edit('f',id);f.comments=(f.comments||[]).concat([{id:uid(),at:T.now,by:T.user.name,text:S(text).slice(0,2000)}]);return f},
 availF(T,id,st){T.need('avail');if(!AVAIL[st])fail('Indiquez la disponibilité de la machine');const f=T.edit('f',id);if(!isOpen(f)||f.endAt)fail('Cette panne est clôturée');setF(f,st,T.now);T.log(f,'Disponibilité',AVAIL[st]);if(f.equipId)equipState(T,f.equipId,st,'Panne '+f.no);return f},
 avail(T,eid,st,why){T.need('avail');if(!AVAIL[st])fail('Indiquez la disponibilité de la machine');need(why,'Indiquez le motif');equipState(T,eid,st,S(why),true)},
 intervention(T,fid,x){T.need('work');const f=T.edit('f',fid);if(!isOpen(f))fail('Cette panne est clôturée');need(x.tech,'Choisissez le technicien');if(!x.start)fail('Indiquez le début');if(x.start>T.now+MIN)fail('Cette heure n’est pas encore passée');if(x.end&&x.end<x.start)fail('La fin est avant le début');if(x.end&&x.end>T.now+MIN)fail('Cette heure n’est pas encore passée');
  const old=x.id&&T.get('i',x.id),i=old?T.edit('i',x.id):T.add('i',{id:x.id||uid(),fid,createdAt:T.now,by:T.user.name,rate:+cfg(T.D).laborRate||0});
  ['tech','diagnosis','cause','action','obs','supplier'].forEach(k=>{i[k]=S(x[k])});i.start=x.start;i.end=x.end||0;i.actions=x.actions||[];i.before=x.before||[];i.after=x.after||[];i.extCost=Math.max(0,+x.extCost||0);
  if(x.minutes===''||x.minutes==null)delete i.minutes;else{if(!isFinite(+x.minutes)||+x.minutes<0)fail('Temps passé incorrect');i.minutes=Math.round(+x.minutes)}
  if(x.signature!==undefined){if(x.signature!==i.signature){i.signature=x.signature;i.signedAt=x.signature?T.now:0;i.signedBy=x.signature?T.user.name:''}}
  const want={},had={};(x.parts||[]).forEach(p=>{const q=+p.qty;if(!(q>0)||q!==Math.floor(q))fail('Quantité incorrecte');want[p.pid]=(want[p.pid]||0)+q});((old&&old.parts)||[]).forEach(p=>{had[p.pid]=(had[p.pid]||0)+p.qty});
  i.parts=Object.keys(want).map(pid=>{const p=T.get('p',pid),o=((old&&old.parts)||[]).find(q=>q.pid===pid);if((!p||p._del)&&!o)fail('Cette pièce n’existe plus');return {pid,ref:p?p.ref:o.ref,name:p?p.name:o.name,qty:want[pid],price:o?o.price:+p.price||0}});
  Object.keys(Object.assign({},want,had)).forEach(pid=>{const d=(want[pid]||0)-(had[pid]||0);if(!d)return;T.add('m',{id:uid(),pid,at:T.now,by:T.user.name,qty:-d,type:d>0?'use':'back',why:'Panne '+f.no,fid,iid:i.id});
   if(d>0){let left=d;live(T.D.r).filter(r=>r.fid===fid&&r.pid===pid&&r.state==='open').forEach(r=>{if(left<=0)return;const e=T.edit('r',r.id);if(left>=r.qty){e.state='used';left-=r.qty}else{e.qty-=left;left=0}})}});
  if(f.status==='new'||(f.status!=='progress'&&!x.keep)){f.status='progress'}if(!f.agent)f.agent=i.tech;if(!old)T.log(f,'Intervention',i.tech);T.audit(old?'Intervention modifiée':'Intervention ajoutée',f.no,i.tech);return i},
 test(T,fid,ok,note,av){T.need('test');const f=T.edit('f',fid);if(!isOpen(f))fail('Cette panne est clôturée');if(!ivOf(T.D,fid).length&&!T.out().some(x=>x[0]==='i'))fail('Ajoutez d’abord une intervention');if(!ok)need(note,'Expliquez ce qui ne marche pas');
  if(ok&&T.D.i&&live(T.D.i).some(i=>i.fid===fid&&!i.end&&!T.puts.has('i'+i.id)))fail('Une intervention n’est pas terminée : indiquez sa fin');
  f.test={ok:!!ok,by:T.user.name,at:T.now,note:S(note)};delete f.validation;
  if(ok){const a=av||'ok';if(a!=='ok'&&a!=='lim')fail('Indiquez la disponibilité de la machine');if(!f.endAt){f.endAt=T.now}setF(f,a,f.endAt);f.status='progress';if(f.equipId)equipState(T,f.equipId,a,'Panne '+f.no);T.log(f,'Test réussi',note);
   if(cfg(T.D).requireValidation===false){f.noValidation=true;f.status='done';f.closedAt=T.now;T.log(f,'Clôture')}}
  else{if(f.endAt){delete f.endAt;setF(f,'no',T.now);if(f.equipId)equipState(T,f.equipId,'no','Panne '+f.no)}f.status='progress';T.log(f,'Test échoué',note,'testko')}
  T.audit(ok?'Test réussi':'Test échoué',f.no,note);return f},
 validate(T,fid,ok,note){T.need('validate');const f=T.edit('f',fid);if(!isOpen(f))fail('Cette panne est clôturée');if(!f.test||!f.test.ok)fail('Le test de fonctionnement doit d’abord réussir');if(!ok)need(note,'Indiquez le motif');
  f.validation={ok:!!ok,by:T.user.name,at:T.now,note:S(note)};if(ok){f.status='done';f.closedAt=T.now;live(T.D.r).filter(r=>r.fid===fid&&r.state==='open').forEach(r=>{T.edit('r',r.id).state='cancelled'});T.log(f,'Validation et clôture',note)}
  else{delete f.test;delete f.endAt;setF(f,'no',T.now);if(f.equipId)equipState(T,f.equipId,'no','Panne '+f.no);T.log(f,'Validation refusée',note,'reject')}
  T.audit(ok?'Panne validée':'Validation refusée',f.no,note);return f},
 /* Clôture rapide de la version 1.2 : panne + actions + minutes en un seul écran. */
 finish(T,fid,x){T.need('work');if(!x.type)fail('Choisissez d’abord la panne');const n=Number(x.minutes);if(x.minutes===''||!isFinite(n)||n<0||n>5e6)fail('Indiquez les minutes d’arrêt');const f=T.edit('f',fid);if(!isOpen(f)||f.endAt)fail('Cette panne est clôturée');
  f.type=x.type;if(x.cats&&x.cats.length)f.cats=x.cats;const end=Math.min(T.now,Math.max(f.downSince,f.downSince+n*MIN)),real=Math.round(downtime(f,T.now));
  ops.intervention(T,fid,{tech:x.tech||T.user.name,start:f.downSince,end:Math.max(f.downSince,end),minutes:Math.round(n),actions:x.actions||[],action:'',diagnosis:'',cause:S(x.cause),obs:S(x.note),parts:x.parts||[],before:[],after:x.after||[]});
  if(Math.round(n)!==real)f.minOverride=Math.round(n);ops.test(T,fid,true,'',x.avail||'ok');
  if(f.status!=='done'&&can(T.user,'validate'))ops.validate(T,fid,true,'');return f},
 past(T,x){T.need('work');T.need('create');T.past=true;const f=ops.declare(T,{equipId:x.equipId,declarant:T.user.name,type:x.type,prio:x.prio||'B',avail:'no',downSince:x.downSince,dev:x.dev,quick:true});const n=Number(x.minutes);if(isFinite(n)&&f.downSince+n*MIN>T.now+MIN)fail('L’arrêt se termine dans le futur : vérifiez le début et les minutes');ops.finish(T,f.id,x);const e=T.puts.get('f'+f.id)[1];if(isFinite(n)){e.endAt=Math.min(T.now,e.downSince+Math.round(n)*MIN);e.availLog.forEach(a=>{if(a.at>e.endAt)a.at=e.endAt})}return e},
 undoTimer(T,fid){const f=T.get('f',fid);if(!f||!f.quick||f.status!=='new'||ivOf(T.D,fid).length)fail('Changement d’état impossible');if(f.declarantId!==T.user.id)T.need('cancel');const c=T.edit('f',fid);c.status='cancelled';c.closedAt=T.now;c.minOverride=0;T.log(c,'Chrono annulé');if(c.equipId)equipState(T,c.equipId,'ok','Panne '+c.no+' annulée');T.audit('Chrono annulé',c.no);return c},
 archive(T,fid,on){T.need('validate');const f=T.edit('f',fid);if(isOpen(f))fail('Terminez d’abord la panne');if(on)f.archivedAt=T.now;else delete f.archivedAt;T.log(f,on?'Archivage':'Retour d’archive');return f},
 delFailure(T,fid){if(T.user.role!=='admin')fail('Votre rôle ne permet pas cette opération');T.need('users');const f=T.get('f',fid);if(!f)fail('Cette fiche n’existe plus');ivOf(T.D,fid).forEach(i=>{(i.parts||[]).forEach(p=>T.add('m',{id:uid(),pid:p.pid,at:T.now,by:T.user.name,qty:p.qty,type:'back',why:'Panne '+f.no+' supprimée',fid}));T.add('i',{id:i.id,fid,_del:true})});live(T.D.r).filter(r=>r.fid===fid&&r.state==='open').forEach(r=>{T.edit('r',r.id).state='cancelled'});T.add('f',{id:fid,no:f.no,_del:true});if(f.equipId&&isOpen(f))equipState(T,f.equipId,'ok','Panne '+f.no+' supprimée');T.audit('Panne supprimée',f.no,f.equipName)},
 dropSamples(T){T.need('settings');live(T.D.f).filter(f=>f.sample&&!ivOf(T.D,f.id).length).forEach(f=>ops.delFailure(T,f.id))},
 equip(T,x){T.need('equip');need(x.name,'Indiquez le nom de l’équipement');need(x.code,'Indiquez le code');if(live(T.D.e).some(e=>e.id!==x.id&&low(e.code)===low(x.code)))fail('Ce code existe déjà');
  const old=x.id&&T.get('e',x.id),e=old?T.edit('e',x.id):T.add('e',{id:uid(),avail:'ok',availLog:[],qr:[]});['code','name','shortName','cost','family','plant','workshop','line','location','ref','brand','model','serial','notes','photo'].forEach(k=>{e[k]=S(x[k])});
  if(old&&(old.name!==e.name||old.shortName!==e.shortName))live(T.D.f).filter(f=>f.equipId===e.id).forEach(f=>{const c=T.edit('f',f.id);c.equipName=e.name;c.shortName=e.shortName});
  T.audit(old?'Équipement modifié':'Équipement ajouté',e.code,e.name);return e},
 delEquip(T,id){T.need('equip');const e=T.get('e',id);if(!e||e._del)fail('Cette fiche n’existe plus');if(live(T.D.f).some(f=>f.equipId===id&&isOpen(f)))fail('Une panne est encore ouverte sur cet équipement');T.add('e',{id,code:e.code,name:e.name,_del:true});T.audit('Équipement supprimé',e.code,e.name)},
 link(T,id,code){T.need('work');code=S(code);live(T.D.e).filter(e=>(e.qr||[]).indexOf(code)>=0&&e.id!==id).forEach(e=>{const c=T.edit('e',e.id);c.qr=c.qr.filter(q=>q!==code)});const e=T.edit('e',id);if((e.qr=e.qr||[]).indexOf(code)<0)e.qr.push(code);T.audit('Code QR associé',e.code,code);return e},
 unlink(T,id,code){T.need('work');const e=T.edit('e',id);e.qr=(e.qr||[]).filter(q=>q!==code);T.audit('Code QR retiré',e.code,code);return e},
 part(T,x){T.need('part');need(x.ref,'Indiquez la référence');need(x.name,'Indiquez la désignation');if(live(T.D.p).some(p=>p.id!==x.id&&low(p.ref)===low(x.ref)))fail('Cette référence existe déjà');const min=Number(x.min||0),price=Number(String(x.price||0).replace(',','.'));if(!(min>=0)||min!==Math.floor(min))fail('Stock minimum incorrect');if(!(price>=0))fail('Prix incorrect');
  const old=x.id&&T.get('p',x.id),p=old?T.edit('p',x.id):T.add('p',{id:uid()});['pos','ref','name','store','supplier','notes','photo'].forEach(k=>{p[k]=S(x[k])});p.min=min;p.price=price;p.compat=x.compat||[];T.audit(old?'Pièce modifiée':'Pièce ajoutée',p.ref,p.name);return p},
 delPart(T,id){T.need('part');const p=T.get('p',id);if(!p||p._del)fail('Cette fiche n’existe plus');if(live(T.D.r).some(r=>r.pid===id&&r.state==='open'))fail('Cette pièce est réservée');T.add('p',{id,ref:p.ref,name:p.name,_del:true});T.audit('Pièce supprimée',p.ref,p.name)},
 move(T,pid,type,qty,why){T.need('move');const p=T.get('p',pid);if(!p||p._del)fail('Cette fiche n’existe plus');const q=Number(qty),s=stock(T.D,pid);if(qty===''||qty==null||!isFinite(q)||q!==Math.floor(q)||q<0||(type!=='count'&&q===0))fail('Quantité incorrecte');let d=type==='in'?q:type==='out'?-q:q-s.qty;if(type==='out'){need(why,'Indiquez le motif');if(q>s.qty)fail('Stock insuffisant')}T.add('m',{id:uid(),pid,at:T.now,by:T.user.name,qty:d,type,why:S(why)});T.audit({in:'Entrée en stock',out:'Sortie de stock',count:'Inventaire'}[type],p.ref,(d>0?'+':'')+d)},
 reserve(T,pid,qty,fid,wait){T.need('reserve');const p=T.get('p',pid),q=Number(qty);if(!p||p._del)fail('Choisissez la pièce');if(!(q>0)||q!==Math.floor(q))fail('Quantité incorrecte');const r=T.add('r',{id:uid(),pid,qty:q,fid:fid||'',at:T.now,by:T.user.name,state:'open'});if(fid){const f=T.edit('f',fid);if(!isOpen(f))fail('Cette panne est clôturée');T.log(f,'Demande de pièces',p.ref+' × '+q);if(wait)f.status='parts'}T.audit('Pièce réservée',p.ref,'× '+q);return r},
 release(T,rid){T.need('reserve');const r=T.edit('r',rid);r.state='cancelled';const p=T.get('p',r.pid);T.audit('Réservation annulée',p?p.ref:'','× '+r.qty)},
 suggestion(T,fid,s,ok){T.need('ai');const f=T.edit('f',fid);f.ai=(f.ai||[]).filter(a=>a.key!==s.key).concat([{id:s.key,key:s.key,kind:s.kind,text:s.text,ok:!!ok,by:T.user.name,at:T.now}]);T.audit(ok?'Suggestion retenue':'Suggestion écartée',f.no,s.text);return f},
 user(T,x,pass){T.need('users');need(x.name,'Indiquez le nom');need(x.login,'Indiquez l’identifiant');if(!ROLES[x.role])fail('Choisissez le rôle');if(!/^[a-z0-9._-]{3,30}$/.test(low(x.login)))fail('Identifiant : 3 à 30 lettres sans accent, chiffres, point ou tiret');if(live(T.D.u).some(u=>u.id!==x.id&&low(u.login)===low(x.login)))fail('Cet identifiant existe déjà');
  const old=x.id&&T.get('u',x.id);if(!old&&!pass)fail('Donnez un mot de passe provisoire');if(pass&&pwRule(pass,x.login))fail(pwRule(pass,x.login));
  if(old&&old.role==='admin'&&(x.role!=='admin'||x.active===false)&&live(T.D.u).filter(u=>u.role==='admin'&&u.active!==false&&u.id!==x.id).length===0)fail('Il faut garder au moins un administrateur');
  const u=old?T.edit('u',x.id):T.add('u',{id:uid()});u.name=S(x.name);u.login=low(x.login);u.role=x.role;u.active=x.active!==false;if(pass){u.pw=makePw(pass);u.mustChange=true}T.audit(old?'Utilisateur modifié':'Utilisateur ajouté',u.login,ROLES[u.role]);return u},
 delUser(T,id){T.need('users');const u=T.get('u',id);if(!u||u._del)fail('Cette fiche n’existe plus');if(id===T.user.id)fail('Vous ne pouvez pas supprimer votre propre compte');T.add('u',{id,name:u.name,login:u.login,_del:true});T.audit('Utilisateur supprimé',u.login,ROLES[u.role]||'')},
 password(T,old,nw){const u=T.edit('u',T.user.id);if(old!==null&&!checkPw(old,u.pw))fail('Mot de passe actuel incorrect');const r=pwRule(nw,u.login);if(r)fail(r);if(checkPw(nw,u.pw))fail('Choisissez un mot de passe différent');u.pw=makePw(nw);u.mustChange=false;T.audit('Mot de passe changé',u.login);return u},
 settings(T,p){const lists=['faults','actions','hints','groups','people','plants','families'];Object.keys(p).forEach(k=>{if(lists.indexOf(k)<0)T.need('settings');else T.need('lists')});const s=T.edit('s','main');Object.assign(s,clone(p));T.audit('Réglages',Object.keys(p).join(', '));return s},
 resolve(T,cid,takeMine){T.need('validate');const c=T.edit('c',cid);if(takeMine){const o=T.get(c.kind,c.ref);if(o&&!o._del){const d=T.edit(c.kind,c.ref);c.fields.forEach(x=>{d[x.k]=clone(x.mine)})}}c.solved=T.now;c.by=T.user.name;T.audit('Conflit traité',c.label,takeMine?'valeur du téléphone':'valeur du serveur')},
 auditOnly(T,what,target,detail){T.audit(what,target,detail)}
};
function run(D,user,name,args,now){const T=ctx(D,user,now);const r=ops[name].apply(null,[T].concat(args||[]));return {puts:T.out(),result:r}}

/* ---- reprise de Pannes 1.x ---- */
function cleanV1(o){if(!o||typeof o!=='object'||!Array.isArray(o.log))throw new Err('format');const str=x=>typeof x==='string'?x.slice(0,500):'';const pair=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x.fr==='string'&&x.fr).map(x=>({fr:str(x.fr),de:str(x.de)}));const arr=(a,f)=>(Array.isArray(a)?a:[]).filter(f);
 return {log:o.log.filter(e=>e&&isFinite(e.start)&&isFinite(e.min)&&typeof e.machine==='string').map(e=>({id:str(e.id)||uid(),machine:str(e.machine),start:+e.start,min:Math.max(0,Math.round(+e.min)),fault:pair([e.fault])[0]||null,actions:pair(e.actions),note:str(e.note)})),machines:arr(o.machines,x=>typeof x==='string'&&x).map(str),faults:pair(o.faults),actions:pair(o.actions),active:arr(o.active,a=>a&&typeof a.machine==='string'&&isFinite(a.start)).map(a=>({id:str(a.id)||uid(),machine:str(a.machine),start:+a.start})),codes:arr(o.codes,c=>c&&typeof c.code==='string'&&c.code&&typeof c.machine==='string').map(c=>({code:str(c.code),machine:str(c.machine)}))}}
function importV1(D,raw,now){const o=cleanV1(raw),puts=[],E=live(D.e),byName={};let no=Math.max(numOf(nextNo(D)),1);const s=clone(cfg(D));
 const names=[];o.machines.concat(o.log.map(e=>e.machine),o.active.map(a=>a.machine)).forEach(n=>{if(names.indexOf(n)<0)names.push(n)});
 names.forEach(n=>{let e=E.find(x=>low(x.name)===low(n)||low(x.shortName)===low(n));if(e)e=clone(e);else e={id:'v1-'+sha256(low(n)).slice(0,12),code:'V1-'+sha256(low(n)).slice(0,5).toUpperCase(),name:n,shortName:'',cost:'',family:'Autre',plant:'',workshop:'',line:'',location:'',ref:'',brand:'',model:'',serial:'',notes:'',photo:'',qr:[],avail:'ok',availLog:[]};
  o.codes.filter(c=>c.machine===n).forEach(c=>{if((e.qr=e.qr||[]).indexOf(c.code)<0&&!E.some(x=>(x.qr||[]).indexOf(c.code)>=0))e.qr.push(c.code)});const a=o.active.find(x=>x.machine===n);if(a&&!(D.f['v1-'+a.id])){e.avail='no';e.availLog=(e.availLog||[]).concat([{id:'v1a-'+a.id,at:a.start,by:'Pannes 1.x',state:'no',why:'Chrono en cours'}])}byName[n]=e;puts.push(['e',e])});
 const add=(e,x)=>{const id='v1-'+x.id;if(D.f[id])return 0;const eq=byName[x.machine],done=x.min!==undefined;puts.push(['f',{id,no:String(no++),v1:true,quick:true,createdAt:x.start,downSince:x.start,endAt:done?x.start+x.min*MIN:undefined,closedAt:done?x.start+x.min*MIN:undefined,minOverride:done?x.min:undefined,declarant:'Pannes 1.x',equipId:eq.id,equipName:eq.name,shortName:eq.shortName||'',cost:eq.cost||'',plant:eq.plant||'',type:x.fault||null,cats:['unk'],desc:'',prio:'A',availLog:[{id:'a0',at:x.start,state:'no'}].concat(done?[{id:'a1',at:x.start+x.min*MIN,state:'ok'}]:[]),status:done?'done':'new',noValidation:done,test:done?{ok:true,by:'Pannes 1.x',at:x.start+x.min*MIN,note:''}:undefined,agent:'',responsible:'',target:'',photos:[],comments:[],log:[{id:'l0',at:x.start,by:'Pannes 1.x',what:'Déclaration'}],ai:[]}]);
  if(done)puts.push(['i',{id:'v1i-'+x.id,fid:id,createdAt:x.start,tech:'Pannes 1.x',by:'Pannes 1.x',start:x.start,end:x.start+x.min*MIN,minutes:x.min,rate:0,actions:x.actions,action:'',diagnosis:'',cause:'',obs:x.note,supplier:'',extCost:0,parts:[],before:[],after:[]}]);return 1};
 let n=0,t=0;o.log.sort((a,b)=>a.start-b.start).forEach(e=>{n+=add(e,e)});o.active.forEach(a=>{t+=add(a,a)});
 ['faults','actions'].forEach(k=>o[k].forEach(x=>{if(!s[k].some(y=>low(y.fr)===low(x.fr)))s[k].push(x)}));puts.push(['s',s]);return {puts:JSON.parse(JSON.stringify(puts)),log:n,timers:t,machines:names.length}}

/* ---- synchronisation : fusion à trois voies, champ par champ ---- */
const same=(a,b)=>JSON.stringify(a===undefined?null:a)===JSON.stringify(b===undefined?null:b);
const keyOf=x=>x&&typeof x==='object'?(x.id||x.pid||x.fr||JSON.stringify(x)):String(x);
function merge(base,mine,theirs){base=base||{};if(mine._del||theirs._del)return {doc:clone(theirs._del?theirs:mine),conflicts:[]};const out=clone(theirs),conf=[];
 Object.keys(Object.assign({},base,mine,theirs)).forEach(k=>{const b=base[k],m=mine[k],t=theirs[k];if(same(m,t)||same(m,b))return;if(same(t,b)){if(m===undefined)delete out[k];else out[k]=clone(m);return}
  if(Array.isArray(m)&&Array.isArray(t)){const B={},M={},T={};(Array.isArray(b)?b:[]).forEach(x=>B[keyOf(x)]=x);m.forEach(x=>M[keyOf(x)]=x);t.forEach(x=>T[keyOf(x)]=x);const r=[];t.forEach(x=>{const q=keyOf(x);if(q in M)r.push(same(M[q],B[q])?x:same(x,B[q])?M[q]:x);else if(!(q in B)||!same(x,B[q]))r.push(x)});m.forEach(x=>{const q=keyOf(x);if(!(q in T)&&(!(q in B)||!same(x,B[q])))r.push(x)});if(r.every(x=>x&&x.at))r.sort((a,c)=>a.at-c.at);out[k]=clone(r);return}
  conf.push({k,mine:clone(m===undefined?null:m),theirs:clone(t===undefined?null:t)})});return {doc:out,conflicts:conf}}
/* Contrôle serveur : le rôle de l'auteur autorise-t-il cette écriture ? L'écran cache les boutons, mais c'est ici que la règle s'applique. */
const DECL=['equipId','equipName','shortName','cost','plant','pos','desc','declarant','responsible','target','meter','supplier','prevention','group','prio','type','cats','hints','photos','downSince','minOverride','availLog','log','comments'];
const changed=(a,b)=>Object.keys(Object.assign({},a,b)).filter(k=>!same(a[k],b[k]));
/* Une ligne d'historique ou un commentaire enregistré ne peut plus être modifié ni retiré. */
const keeps=(a,b)=>{const m={};(Array.isArray(b)?b:[]).forEach(x=>{if(x&&x.id)m[x.id]=x});return (a||[]).every(x=>!x.id||(m[x.id]&&same(m[x.id],x)))};
const selfOnly=(u,a,b)=>a.id===u.id&&changed(a,b).every(k=>k==='pw'||k==='mustChange')&&!!b.pw&&(!a.mustChange||!same(a.pw,b.pw))&&!(b.mustChange&&!a.mustChange);
const goodPw=p=>!!p&&p.iter===60000&&/^[0-9a-f]{32}$/.test(p.salt)&&/^[0-9a-f]{64}$/.test(p.hash);
function mayWrite(user,kind,old,doc,D){
 if(!user||user._del||user.active===false)return false;
 if(!doc||typeof doc!=='object'||typeof doc.id!=='string'||doc.id.length>80||!/^[\w.-]+$/.test(doc.id))return false;
 if(user.mustChange)return kind==='u'&&!!old&&selfOnly(user,old,doc);
 const c=p=>can(user,p),adm=user.role==='admin';if(old&&old._del)return false;
 switch(kind){
  case 'a':return !old&&!doc._del&&(doc.userId===user.id||adm);
  case 'm':if(old||doc._del||typeof doc.qty!=='number'||!isFinite(doc.qty))return false;return c('move')||(c('work')&&(doc.type==='use'||doc.type==='back')&&!!doc.fid);
  case 'r':return doc._del?adm:c('reserve')||c('work')||(c('cancel')&&!!old);
  case 'f':{if(doc._del)return adm;if(!STATUS[doc.status])return false;
   if(doc.status==='done'&&(!old||old.status!=='done')&&!(c('validate')&&doc.test&&doc.test.ok&&doc.endAt&&((doc.validation&&doc.validation.ok)||doc.noValidation)))return false;
   if(!old){if(!c('create'))return false;if(adm)return true;
    if(doc.declarantId!==user.id||doc.test||doc.validation||doc.endAt||doc.archivedAt)return false;if(doc.agent&&!c('assign'))return false;
    return doc.status==='new'||(doc.status==='cancelled'&&!!doc.quick)||(doc.status==='parts'&&c('reserve'))}
   if(doc.no!==old.no)return false;if(!adm&&(!keeps(old.log,doc.log)||!keeps(old.comments,doc.comments)||doc.declarantId!==old.declarantId||doc.createdAt!==old.createdAt))return false;
   const ch=changed(old,doc);
   if(c('work')){if(!c('assign')&&doc.agent&&doc.agent!==old.agent&&old.agent&&doc.agent!==user.name)return false;return doc.status!=='cancelled'||old.status==='cancelled'||c('cancel')}
   if(c('create')&&old.quick&&old.declarantId===user.id&&old.status==='new'&&doc.status==='cancelled'&&!doc.test&&!doc.validation)return true;
   if(ownNew(user,old)&&doc.status==='new'&&ch.every(k=>DECL.indexOf(k)>=0))return true;
   if(c('reserve')&&ch.every(k=>['log','status','comments'].indexOf(k)>=0)&&['parts',old.status].indexOf(doc.status)>=0&&isOpen(old))return true;
   return ch.every(k=>k==='comments')}
  case 'i':if(doc._del)return adm;if(!c('work')||typeof doc.fid!=='string')return false;return !old||old.fid===doc.fid;
  case 'e':if(c('equip'))return true;if(!old||doc._del)return false;return changed(old,doc).every(k=>(k==='qr'&&c('work'))||(k==='avail'&&!!AVAIL[doc.avail]&&(c('create')||c('work')))||(k==='availLog'&&(c('create')||c('work'))&&keeps(old.availLog,doc.availLog)));
  case 'p':return c('part');
  case 's':if(doc._del||doc.id!=='main')return false;if(c('settings'))return true;if(!old)return false;return changed(old,doc).every(k=>c('lists')&&['faults','actions','hints','groups','people','plants','families'].indexOf(k)>=0);
  case 'u':if(adm)return !(doc._del&&doc.id===user.id);return !!old&&!doc._del&&selfOnly(user,old,doc);
  case 'c':return old?c('validate')&&!doc._del:!doc._del&&(adm||!doc.solved)}
 return false}

/* ---- textes ---- */
const de=x=>x?(x.de||x.fr):'?';
const eqName=f=>f.shortName&&norm(f.shortName)!==norm(f.equipName)?f.equipName+' ('+f.shortName+')':f.equipName||'?';
function german(D,f,now){const I=ivOf(D,f.id),A=[];I.forEach(i=>(i.actions||[]).forEach(a=>{if(!A.some(x=>x.fr===a.fr))A.push(a)}));const note=I.map(i=>i.obs).filter(Boolean).join(' ');
 return eqName(f)+': '+(f.type?de(f.type):f.desc||'Störung')+'.'+(A.length?' Maßnahme: '+A.map(de).join(', ')+'.':'')+' Stillstand: '+Math.round(downtime(f,now||Date.now()))+' min.'+(note?' Bemerkung: '+note:'')}
/* correctif 1.2 : on compte la fin de l'arrêt, pas seulement son début */
const lastHours=(D,h,now)=>live(D.f).filter(f=>f.status!=='cancelled'&&(f.endAt||0)>now-h*36e5).sort((a,b)=>a.downSince-b.downSince);

/* ---- assistant hors ligne : historique de l'atelier + règles générales de maintenance ---- */
const KB=[
 {t:'press|crimp|sertiss|demirel|poincon|applicat',w:'sertiss|crimp|hauteur|poincon|applicat|cosse|coupe cable',c:['Poinçon ou enclume usé','Hauteur de sertissage déréglée','Applicateur encrassé ou mal verrouillé','Avance de la bande de cosses décalée'],d:['Mesurer la hauteur de sertissage au micromètre sur plusieurs pièces et comparer à la fiche de la cosse','Contrôler visuellement poinçon et enclume','Vérifier le verrouillage de l’applicateur et l’avance de la bande'],p:['Nettoyer et graisser l’applicateur selon le nombre de coups','Suivre le nombre de coups des poinçons'],s:'poincon|enclume|applicat|lame|ressort|vis'},
 {t:'test|pruf|mqb|continu',w:'continu|contact|pin|test|court circuit',c:['Pin de test usé, tordu ou encrassé','Connecteur mal positionné dans le posage','Fil ou soudure coupé dans le câblage du banc'],d:['Tester avec un faisceau étalon (dummy) pour séparer banc et produit','Contrôler l’enfoncement et le retour des pins','Mesurer la continuité du point en défaut au multimètre'],p:['Remplacer les pins selon le nombre de cycles','Faire le test dummy à chaque début d’équipe'],s:'pin|connect|cable|capteur'},
 {t:'',w:'capteur|sensor|detect|cellule',c:['Capteur mal positionné ou déréglé','Capteur encrassé','Câble ou connecteur du capteur coupé'],d:['Regarder la LED du capteur en présentant la pièce','Vérifier l’alimentation et le signal au multimètre','Échanger avec un capteur identique'],p:['Nettoyer les capteurs pendant l’entretien mensuel','Repérer la position correcte du capteur'],s:'capteur|cable|connect'},
 {t:'compress|citerne',w:'air|pneumat|fuite|pression|verin|electrovanne|compress',c:['Fuite sur raccord ou tuyau','Pression réseau trop basse','Joint de vérin usé','Électrovanne bloquée'],d:['Lire la pression au manomètre, machine à l’arrêt puis en cycle','Chercher la fuite au bruit ou à l’eau savonneuse','Commander l’électrovanne à la main, machine consignée'],p:['Purger les condensats','Faire une chasse aux fuites chaque trimestre','Contrôler les filtres à air'],s:'electrovanne|verin|raccord|joint|filtre|tuyau'},
 {t:'armoire|tgbt|t.g.b.t|condensat',w:'electri|courant|disjonct|fusible|coupure|alimentation|moteur|variateur|resistance',c:['Protection déclenchée (disjoncteur, thermique, fusible)','Connexion desserrée ou échauffée','Composant électrique en défaut','Arrêt d’urgence ou sécurité ouverte'],d:['Consigner la machine avant d’ouvrir l’armoire (personnel habilité)','Vérifier disjoncteurs, fusibles et chaîne de sécurité','Contrôler les tensions, puis chercher un échauffement'],p:['Resserrer les connexions une fois par an','Faire un contrôle thermographique'],s:'fusible|disjonct|contact|bouton|voyant|relais|resistance|commutateur'},
 {t:'',w:'soft|logiciel|pc|programme|reseau|afficheur|ecran|sps|automate|bloqu|communication',c:['Application ou PC bloqué','Liaison réseau coupée','Paramètre ou référence mal chargé','Écran ou câble vidéo en défaut'],d:['Noter le message d’erreur avant de redémarrer','Vérifier le câble réseau et la LED du port','Redémarrer l’application, puis le PC','Contrôler la référence chargée'],p:['Sauvegarder les programmes et paramètres','Planifier un redémarrage régulier du PC'],s:'pc|mini|ecran|prolite|cable|reseau'},
 {t:'imprim|zebra|alphajet',w:'etiquet|imprim|encre|zebra|scanner|scan|code barre',c:['Tête d’impression encrassée ou usée','Ruban ou étiquettes mal placés','Circuit d’encre bouché','Câble du scanner coupé'],d:['Imprimer une étiquette de test','Nettoyer la tête avec le stylo prévu','Essayer le scanner sur un autre poste'],p:['Nettoyer la tête à chaque changement de rouleau'],s:'stylo|zebra|scan|datalogic|imprim|etiquet|cable'},
 {t:'convoy|flexlink|enruban|ondal',w:'convoy|bande|tapis|chaine|courroie|coince|roulement|blocage|bourrage',c:['Corps étranger ou pièce coincée','Bande ou courroie détendue ou décalée','Roulement ou galet usé','Protection du moteur déclenchée'],d:['Consigner, puis retirer ce qui bloque','Contrôler la tension et l’alignement','Tourner à la main pour sentir un point dur'],p:['Contrôler tension et alignement chaque mois','Graisser selon la notice'],s:'bande|tapis|courroie|roulement|galet|lame|moteur'},
 {t:'clim',w:'clim|froid|chaud|temperature|gaz',c:['Filtre encrassé','Évacuation des condensats bouchée','Manque de fluide frigorigène','Ventilateur ou condensateur en défaut'],d:['Contrôler et nettoyer les filtres','Mesurer la température de soufflage','Vérifier le groupe extérieur et l’écoulement'],p:['Nettoyer les filtres chaque mois en été','Faire contrôler l’étanchéité par une entreprise habilitée'],s:'filtre|ventilat|condensat'},
 {t:'chariot',w:'chariot|batterie|roue|fourche|charge',c:['Batterie déchargée ou niveau d’électrolyte bas','Connecteur de batterie oxydé','Fuite hydraulique'],d:['Contrôler la charge et le niveau d’électrolyte','Vérifier le connecteur et le chargeur','Chercher une trace d’huile sous le mât'],p:['Contrôler le niveau d’électrolyte chaque semaine','Respecter les cycles de charge'],s:'batterie|electrolyte|roue'},
 {t:'',w:'hydraul|huile',c:['Niveau d’huile bas','Joint ou flexible fuyant','Filtre hydraulique colmaté'],d:['Contrôler le niveau et chercher la fuite','Lire la pression hydraulique','Contrôler l’indicateur du filtre'],p:['Analyser ou remplacer l’huile selon les heures','Contrôler les flexibles chaque trimestre'],s:'huile|joint|flexible|filtre'},
 {t:'',w:'regl|position|gabarit|posage|poka|planche',c:['Posage ou gabarit mal fixé','Mauvais gabarit pour la référence','Réglage décalé après un changement de série'],d:['Vérifier la fixation et le repère du posage','Comparer le gabarit à la référence en cours','Contrôler la première pièce'],p:['Marquer les positions de réglage','Utiliser une check-liste de changement de série'],s:'posage|gabarit|pin|vis|planch'},
 {t:'',w:'use|casse|usure|bruit|vibration|lame|couteau|mecan|vis',c:['Pièce d’usure en fin de vie','Fixation desserrée','Manque de graissage','Désalignement'],d:['Consigner, puis contrôler jeu, usure et serrage','Localiser le bruit ou la vibration','Vérifier le graissage'],p:['Fixer une périodicité de remplacement','Ajouter le point au plan de graissage'],s:'lame|roulement|vis|courroie|joint'}];
function assist(D,q,now){now=now||Date.now();const e=q.equipId&&D.e[q.equipId],f0=q.fid&&D.f[q.fid],txt=norm([q.text,q.type].join(' ')),et=norm([e&&e.name,e&&e.shortName,e&&e.family,q.equipName].join(' '));
 const words=txt.split(/[^a-z0-9]+/).filter(w=>w.length>3),fam=x=>{const z=D.e[x.equipId];return z?z.family:''};
 const sim=live(D.f).filter(f=>f.id!==q.fid&&f.status!=='cancelled').map(f=>{let s=0;const sameE=q.equipId&&f.equipId===q.equipId,sameT=q.type&&f.type&&norm(f.type.fr)===norm(q.type),x=norm([f.type&&f.type.fr,f.desc].concat(ivOf(D,f.id).map(i=>i.diagnosis+' '+i.cause)).join(' ')),hit=words.filter(w=>x.indexOf(w)>=0).length;if(sameT)s+=5;s+=Math.min(4,hit*1.5);if(!s&&(q.type||words.length))return null;if(sameE)s+=5;else if(e&&fam(f)&&fam(f)===e.family)s+=2;if(q.cats&&(f.cats||[]).some(c=>c!=='unk'&&q.cats.indexOf(c)>=0))s+=1;return s>=4?{f,s}:null}).filter(Boolean).sort((a,b)=>b.s-a.s||b.f.downSince-a.f.downSince).slice(0,30);
 const vote={cause:{},act:{},part:{}},V=(o,k,t,w,x)=>{if(!S(t))return;const z=o[k]||(o[k]={text:S(t),n:0,w:0,x});z.n++;z.w+=w};
 sim.forEach(({f,s})=>ivOf(D,f.id).forEach(i=>{V(vote.cause,norm(i.cause),i.cause,s);(i.actions||[]).forEach(a=>V(vote.act,a.fr,a.fr,s));if(i.action)V(vote.act,norm(i.action),i.action,s);(i.parts||[]).forEach(p=>V(vote.part,p.pid,p.ref+' · '+p.name,s,p.pid))}));
 const hist=o=>Object.keys(o).map(k=>o[k]).sort((a,b)=>b.w-a.w).slice(0,5);
 const rules=KB.map(r=>{let s=0;if(txt&&new RegExp(r.w).test(txt))s+=3;if(r.t&&et&&new RegExp(r.t).test(et))s+=txt?1:2;if(q.cats){if(q.cats.indexOf('elec')>=0&&/disjonct/.test(r.w))s+=1;if(q.cats.indexOf('hyd')>=0&&/hydraul/.test(r.w))s+=2;if(q.cats.indexOf('mec')>=0&&/usure/.test(r.w))s+=1}return {r,s}}).filter(x=>x.s>=1).sort((a,b)=>b.s-a.s).slice(0,2).filter((x,i,a)=>x.s>=a[0].s-1);
 const S1=(kind,src,text,n,pid)=>({key:kind+':'+norm(text).replace(/[^a-z0-9]+/g,'-').slice(0,60),kind,src,text,n,pid});const uniq=a=>a.filter((x,i)=>a.findIndex(y=>y.key===x.key)===i);
 const causes=uniq(hist(vote.cause).map(x=>S1('cause','hist',x.text,x.n)).concat(...rules.map(x=>x.r.c.map(t=>S1('cause','rule',t))))).slice(0,7);
 const diag=uniq([].concat(...rules.map(x=>x.r.d.map(t=>S1('diag','rule',t))))).slice(0,6),acts=hist(vote.act).map(x=>S1('act','hist',x.text,x.n)),prev=uniq([].concat(...rules.map(x=>x.r.p.map(t=>S1('prev','rule',t))))).slice(0,5);
 let parts=hist(vote.part).map(x=>S1('part','hist',x.text,x.n,x.x));live(D.p).forEach(p=>{const n=norm(p.ref+' '+p.name),c=q.equipId&&(p.compat||[]).indexOf(q.equipId)>=0,k=rules.some(x=>x.s>=3&&new RegExp(x.r.s).test(n));if(c||k)parts.push(S1('part',c?'compat':'rule',p.ref+' · '+p.name,0,p.id))});parts=parts.filter((x,i)=>parts.findIndex(y=>y.pid===x.pid)===i).slice(0,6);
 const rep=f0?repeats(D,f0):0;return {similar:sim.slice(0,5).map(x=>x.f),nSim:sim.length,causes,diag,acts,prev,parts,rep}}
function repeated(D,now,days){const from=now-(days||90)*DAY,m={};live(D.f).filter(f=>f.status!=='cancelled'&&f.type&&f.downSince>=from).forEach(f=>{const k=(f.equipId||f.equipName)+'|'+f.type.fr,x=m[k]||(m[k]={equipId:f.equipId,name:eqName(f),type:f.type,n:0,min:0,at:[]});x.n++;x.min+=downtime(f,now);x.at.push(f.downSince)});
 return Object.keys(m).map(k=>m[k]).filter(x=>x.n>=(cfg(D).repeatN||3)).map(x=>{x.at.sort((a,b)=>a-b);x.every=x.at.length>1?(x.at[x.at.length-1]-x.at[0])/(x.at.length-1)/DAY:0;return x}).sort((a,b)=>b.n-a.n||b.min-a.min)}
return {DAY,MIN,KINDS,ROLES,OLD_ROLES,ownNew,goodPw,PERMS,PERM_LABELS,STATUS,PRIO,AVAIL,CATS,STEPS,TRANS,Err,can,clone,S,low,norm,live,empty,fast,cached,sha256,pbkdf2,makePw,checkPw,pwRule,uid,rnd,hex,numOf,isOpen,toCheck,cfg,downtime,curAvail,ivOf,ivMin,stock,reserved,isLow,cost,steps,repeats,filter:(D,...a)=>cached(D,()=>filter(D,...a)),stats:(D,...a)=>cached(D,()=>stats(D,...a)),run,nextNo,importV1,cleanV1,merge,mayWrite,german,lastHours:(D,...a)=>cached(D,()=>lastHours(D,...a)),eqName,assist:(D,...a)=>cached(D,()=>assist(D,...a)),repeated:(D,...a)=>cached(D,()=>repeated(D,...a)),KB};
});
