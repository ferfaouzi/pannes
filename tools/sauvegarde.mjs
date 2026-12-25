/* Sauvegarde quotidienne, faite par GitHub Actions. Le fichier est chiffré avec BACKUP_PASS et se restaure dans l'application :
   Plus > Sauvegarde > Restaurer. Les photos n'y sont pas.
   Usage : SUPABASE_ACCESS_TOKEN=… SUPABASE_REF=… BACKUP_PASS=… node tools/sauvegarde.mjs sortie.json */
import fs from 'node:fs';
const E=process.env,need=k=>{if(!E[k]){console.error('Il manque '+k);process.exit(1)}return E[k]};
const pass=need('BACKUP_PASS'),url=(E.SUPABASE_API||'https://api.supabase.com')+'/v1/projects/'+need('SUPABASE_REF')+'/database/query',auth='Bearer '+need('SUPABASE_ACCESS_TOKEN');
const docs=[];let last=0;
for(;;){
 const r=await fetch(url,{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({query:`select kind,rev,data::text as data from pannes.docs where rev>${last} order by rev limit 500`,read_only:true})});
 if(!r.ok){console.error('Lecture impossible : '+r.status);process.exit(1)}
 const rows=await r.json();rows.forEach(x=>{docs.push([x.kind,JSON.parse(x.data)]);last=Number(x.rev)});if(rows.length<500)break}
if(!docs.some(d=>d[0]==='u')||!docs.some(d=>d[0]==='s')){console.error('Base vide ou incomplète : sauvegarde refusée');process.exit(1)}
const te=s=>new TextEncoder().encode(s),b64=u=>Buffer.from(u).toString('base64'),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:200000,hash:'SHA-256'},await crypto.subtle.importKey('raw',te(pass),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt']);
const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,te(JSON.stringify({app:'insta',v:2,at:Date.now(),docs,photos:{}})));
fs.writeFileSync(process.argv[2],JSON.stringify({app:'insta',v:2,enc:1,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))}));
console.log(docs.length+' fiches sauvegardées');
