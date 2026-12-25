/* Serveur de l'application : connexion, envoi, lecture, photos. Les droits viennent de core.js, le même fichier que le téléphone.
   Aucune dépendance à Supabase ici : index.ts branche la base et le stockage, les tests branchent un PostgreSQL local. */
const DAY=864e5,ITER=60000;
const te=s=>new TextEncoder().encode(s);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array((s.match(/../g)||[]).map(x=>parseInt(x,16)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',te(s)));
const equal=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i%b.length);return d===0};
async function pbkdf2(pass,salt){const k=await crypto.subtle.importKey('raw',te(pass),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unhex(salt),iterations:ITER,hash:'SHA-256'},k,256))}
const letters=n=>{let s='';while(n>0){s=String.fromCharCode(65+(n-1)%26)+s;n=Math.floor((n-1)/26)}return s};
class Bad extends Error{constructor(code,msg){super(msg);this.code=code}}

export function makeApi({sql,Core,Seed,adminPass,photos,log=console.error}){
 const read=async(q,k,id)=>{const r=(await q`select rev,data::text as data from pannes.docs where kind=${k} and id=${id}`)[0];return r?{rev:Number(r.rev),doc:JSON.parse(r.data)}:null};
 const write=(q,k,id,rev,doc,uid)=>q`insert into pannes.docs(kind,id,rev,data,author,updated) values(${k},${id},${rev},${JSON.stringify(doc)}::text::json,${uid},now()) on conflict(kind,id) do update set rev=excluded.rev,data=excluded.data,author=excluded.author,updated=excluded.updated`;
 const users=async q=>(await q`select id,rev,data::text as data from pannes.docs where kind='u'`).map(r=>({id:r.id,rev:Number(r.rev),doc:JSON.parse(r.data)}));
 const maxRev=async q=>Number((await q`select coalesce(max(rev),0) as m from pannes.docs`)[0].m);
 const lock=q=>q`select pg_advisory_xact_lock(20270)`;   // une seule écriture à la fois : les numéros de version restent dans l'ordre

 /* Première mise en route : machines, pièces, listes et compte administrateur. Le mot de passe provisoire vient d'un secret, jamais du code. */
 let ready=null;
 const setup=()=>ready=ready||(async()=>{
  if(await maxRev(sql))return;if(!adminPass||Core.pwRule(adminPass,'admin'))throw new Bad(503,'Serveur pas encore configuré : le secret ADMIN_PASS manque ou est trop simple (8 caractères, lettres et chiffres)');
  const salt=hex(crypto.getRandomValues(new Uint8Array(16))),pw={salt,iter:ITER,hash:await pbkdf2(adminPass,salt)};
  await sql.begin(async q=>{await lock(q);if(await maxRev(q))return;let rev=0;for(const [k,d] of Seed.docs()){if(k==='f')continue;const doc=k==='u'?{...d,pw,mustChange:true}:k==='e'?{...d,avail:'ok',availLog:[]}:d;await write(q,k,d.id,++rev,doc,'')}});
 })().catch(e=>{ready=null;throw e});

 async function login(b,ip){
  const name=Core.low(b.login).slice(0,60),pass=String(b.pass||'').slice(0,200),keys=[['ip|'+ip+'|'+name,10,'5 minutes'],['nom|'+name,60,'30 minutes']];
  for(const [k,max,t] of keys){const f=(await sql`select n from pannes.fails where k=${k} and t>now()-${t}::text::interval`)[0];if(f&&f.n>=max)return [429,{error:'Trop d’essais. Réessayez dans '+t+'.'}]}
  const row=(await users(sql)).find(r=>!r.doc._del&&Core.low(r.doc.login)===name),pw=row&&Core.goodPw(row.doc.pw)?row.doc.pw:null;
  const calc=await pbkdf2(pass,pw?pw.salt:'00'.repeat(16));   // même durée si le compte n'existe pas
  if(!pw||!equal(calc,pw.hash)||typeof b.device!=='string'||!/^\w{4,60}$/.test(b.device)){
   for(const [k,,t] of keys)await sql`insert into pannes.fails values(${k},1,now()) on conflict(k) do update set n=case when pannes.fails.t>now()-${t}::text::interval then pannes.fails.n+1 else 1 end,t=now()`;
   return [401,{error:'Identifiant ou mot de passe incorrect'}]}
  if(row.doc.active===false)return [403,{error:'Ce compte est désactivé'}];
  const token=hex(crypto.getRandomValues(new Uint8Array(32))),h=await sha(token);
  const n=await sql.begin(async q=>{await lock(q);for(const [k] of keys)await q`delete from pannes.fails where k=${k}`;await q`delete from pannes.fails where t<now()-interval '1 day'`;await q`delete from pannes.tokens where expires<now()`;
   await q`insert into pannes.tokens values(${h},${row.id},${b.device},now()+interval '90 days')`;
   await q`insert into pannes.devices(id,n) select ${b.device},coalesce(max(n),0)+1 from pannes.devices on conflict(id) do nothing`;return (await q`select n from pannes.devices where id=${b.device}`)[0].n});
  return [200,{token,user:row.doc,rev:row.rev,code:letters(n)}]}

 async function auth(req){const t=(req.headers.get('authorization')||'').replace(/^Bearer /,'');if(!/^[0-9a-f]{64}$/.test(t))throw new Bad(401,'Connexion requise');
  const h=await sha(t),r=(await sql`select t.uid,t.device,d.data::text as data from pannes.tokens t left join pannes.docs d on d.kind='u' and d.id=t.uid where t.hash=${h} and t.expires>now()`)[0];
  if(!r)throw new Bad(401,'Connexion requise');const u=r.data&&JSON.parse(r.data);if(!u||u._del||u.active===false)throw Object.assign(new Bad(403,'Ce compte est désactivé'),{gone:true});return {user:u,hash:h,device:r.device}}

 async function push(a,b){
  if(!Array.isArray(b.docs)||b.docs.length>200)throw new Bad(400,'Demande incorrecte');
  return sql.begin(async q=>{await lock(q);const res=[];let rev=await maxRev(q);const main=await read(q,'s','main'),D={s:{main:main?main.doc:{}}};
   let me=(await read(q,'u',a.user.id)).doc;
   const codeOf=async()=>letters((await q`select n from pannes.devices where id=${a.device}`)[0].n);
   const taken=async(no,id)=>(await q`select 1 from pannes.docs where kind='f' and data->>'no'=${no} and id<>${id} limit 1`).length>0;
   for(const x of b.docs){
    if(!x||Core.KINDS.indexOf(x.k)<0||!x.doc||typeof x.id!=='string'||x.doc.id!==x.id){res.push({denied:'Fiche incorrecte'});continue}
    const old=await read(q,x.k,x.id);let d=x.doc;
    if(x.k==='u'&&old&&!d._del&&!d.pw)d={...d,pw:old.doc.pw};
    if(old&&JSON.stringify(old.doc)===JSON.stringify(d)){res.push({rev:old.rev});continue}
    if(old&&old.rev!==x.rev){const o={...old.doc};if(x.k==='u'&&me.id!==x.id)delete o.pw;if(x.k==='a'){res.push({denied:'Droits insuffisants'});continue}res.push({conflict:true,rev:old.rev,doc:o});continue}
    if(!Core.mayWrite(me,x.k,old&&old.doc,d,D)){res.push({denied:'Droits insuffisants'});continue}
    if(x.k==='u'){const L=await users(q);
     if(old&&old.doc.role==='admin'&&!old.doc._del&&old.doc.active!==false&&(d._del||d.role!=='admin'||d.active===false)&&!L.some(r=>r.id!==x.id&&!r.doc._del&&r.doc.role==='admin'&&r.doc.active!==false)){res.push({denied:'Il faut garder au moins un administrateur'});continue}
     if(!d._del){if(!Core.goodPw(d.pw)||!Core.ROLES[d.role]||!/^[a-z0-9._-]{3,30}$/.test(Core.low(d.login))||L.some(r=>r.id!==x.id&&!r.doc._del&&Core.low(r.doc.login)===Core.low(d.login))){res.push({denied:'Identifiant déjà utilisé'});continue}
      if(old&&JSON.stringify(old.doc.pw)!==JSON.stringify(d.pw))await q`delete from pannes.tokens where uid=${x.id} and hash<>${a.hash}`}}
    let ren=null;if(x.k==='f'&&!d._del){if(!old&&await taken(String(d.no),x.id)){const base=Core.numOf(d.no)+'-'+await codeOf();let no=base,i=2;while(await taken(no,x.id))no=base+i++;d=ren={...d,no}}}
    await write(q,x.k,x.id,++rev,d,me.id);
    const ch=old?Object.keys({...old.doc,...d}).filter(k=>JSON.stringify(old.doc[k])!==JSON.stringify(d[k])).join(','):'création';
    if(x.k!=='a')await q`insert into pannes.journal(uid,device,kind,id,rev,champs) values(${me.id},${a.device},${x.k},${x.id},${rev},${d._del?'suppression':ch})`;
    if(x.k==='s')D.s.main=d;if(x.k==='u'&&x.id===me.id)me=d;res.push(ren?{rev,doc:ren}:{rev})}
   return [200,{res}]})}

 async function pull(a,since){const rows=await sql`select kind,id,rev,data::text as data from pannes.docs where rev>${since} order by rev limit 400`,audit=Core.can(a.user,'audit');
  return [200,{docs:rows.filter(r=>r.kind!=='a'||audit).map(r=>{const d=JSON.parse(r.data);if(r.kind==='u'&&r.id!==a.user.id)delete d.pw;return {k:r.kind,id:r.id,rev:Number(r.rev),doc:d}}),next:rows.length?Number(rows[rows.length-1].rev):since,more:rows.length===400}]}

 const body=async(req,max)=>{if(+(req.headers.get('content-length')||0)>max)throw new Bad(413,'Envoi trop gros');const t=await req.text();if(t.length>max)throw new Bad(413,'Envoi trop gros');try{const o=JSON.parse(t||'{}');if(o&&typeof o==='object')return o}catch(e){}throw new Bad(400,'Demande incorrecte')};
 const HEAD={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST','Access-Control-Max-Age':'7200','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
 const send=(c,o)=>new Response(JSON.stringify(o),{status:c,headers:{...HEAD,'Content-Type':'application/json; charset=utf-8'}});
 return async function handle(req){
  try{
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:HEAD});
   const u=new URL(req.url),p=u.pathname.replace(/^\/functions\/v1/,''),post=req.method==='POST';
   if(p==='/api/health'){await setup();return send(200,{app:'insta',v:3})}
   if(p==='/api/login'&&post){await setup();const ip=(req.headers.get('x-forwarded-for')||'?').split(',')[0].trim().slice(0,60);return send(...await login(await body(req,1e5),ip))}
   const a=await auth(req);
   if(p==='/api/push'&&post)return send(...await push(a,await body(req,8e6)));
   if(a.user.mustChange)throw new Bad(403,'Changez d’abord votre mot de passe');
   if(p==='/api/pull')return send(...await pull(a,Math.max(0,parseInt(u.searchParams.get('since'),10)||0)));
   const m=/^\/api\/photo\/([A-Za-z0-9_-]{1,80})$/.exec(p);
   if(m&&post){if(!Core.can(a.user,'create')&&!Core.can(a.user,'work')&&!Core.can(a.user,'part'))throw new Bad(403,'Droits insuffisants');const d=(await body(req,4e6)).data;if(!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d||''))throw new Bad(400,'Photo incorrecte');await photos.put(m[1],d);return send(200,{ok:true})}
   if(m){const d=await photos.get(m[1]);if(!d)throw new Bad(404,'Photo absente');return new Response(d,{headers:{...HEAD,'Content-Type':'text/plain'}})}
   throw new Bad(404,'Adresse inconnue');
  }catch(e){if(e instanceof Bad)return send(e.code,{error:e.message,...(e.gone?{gone:true}:{})});log(e);return send(500,{error:'Erreur du serveur'})}}}
