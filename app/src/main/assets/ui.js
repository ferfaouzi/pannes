'use strict';
/* Outils d'affichage communs : dates, icônes, fenêtres, champs, graphiques, navigation. */
const VERSION='2.1.0',C=Core,D=Store.D,N=window.Native||null,$=id=>document.getElementById(id);
const h=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const p2=n=>String(n).padStart(2,'0');
const dstr=t=>{const d=new Date(t);return p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()};
const hm=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())};
const dt=t=>t?dstr(t)+' '+hm(t):'';
const iso=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const isoT=t=>t?iso(t)+'T'+hm(t):'';
const fromT=s=>{const t=new Date(s).getTime();return isFinite(t)?t:0};
const fromD=(s,end)=>{if(!s)return 0;const a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2]+(end?1:0)).getTime()-(end?1:0)};
const num=(n,d)=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:d==null?1:d}).replace(/[\u202f\u00a0]/g,' ');
const dur=m=>{m=Math.round(m);if(m<60)return m+' min';const H=Math.floor(m/60);if(H<48)return H+' h '+p2(m%60);return Math.floor(H/24)+' j '+(H%24)+' h'};
const cfg=()=>D.s.main||{};
const money=n=>num(n,2)+' '+(cfg().currency||'');
const pl=(n,s,p)=>n+' '+(n>1?(p||s+'s'):s);
const IC={home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',list:'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',plus:'M12 5v14M5 12h14',mach:'M4 20V9l5 3V9l5 3V5h6v15zM8 16h1M12 16h1M16 16h1',more:'M5 12h.5M12 12h.5M19 12h.5',part:'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',stat:'M4 20h16M7 16v-5M12 16V6M17 16V8',ai:'M9 18h6M10 21h4M9 15c0-3-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 4-3 7z',users:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2 1 3 3 3 5.5',set:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',back:'M15 5l-7 7 7 7',qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2',cam:'M4 8h4l1.5-3h5L16 8h4v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',pdf:'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6',xls:'M4 5h16v14H4zM4 10h16M10 5v14',copy:'M9 9h11v11H9zM5 15H4V4h11v1',timer:'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6',log:'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3',save:'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',sync:'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01',filt:'M4 5h16l-6 8v6l-4-2v-4z',edit:'M4 20l1-4L16 5l3 3L8 19z',out:'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',warn:'M12 4l9 16H3zM12 10v4M12 17h.01',lists:'M4 6h16M4 12h16M4 18h10',right:'M9 5l7 7-7 7'};
const ic=n=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="'+IC[n]+'"/></svg>';
let me=null,view={v:'home',p:{}},hist=[],form=null,busy=false,Q={status:'open'},sort={k:'date',d:-1},shown=40,SQ={days:30};
const can=p=>C.can(me,p);
const m=()=>document.querySelector('main');

/* ---- messages et fenêtres ---- */
let tt;
function toast(s,bad){const t=$('toast');t.textContent=s;t.className=bad?'bad':'';t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>{t.hidden=true},bad?4500:2800)}
let dlgBack=null,dlgFrom=null;
function openDlg(html,cls,onClose){dlgFrom=document.activeElement;const d=$('dlg');d.innerHTML='<div class="'+(cls||'')+'">'+html+'</div>';d.hidden=false;dlgBack=onClose||null;const f=d.querySelector('[autofocus]')||d.querySelector('button,input');if(f)f.focus()}
function closeDlg(){const b=dlgBack;dlgBack=null;const d=$('dlg');d.hidden=true;d.innerHTML='';d.onclick=null;if(dlgFrom&&document.contains(dlgFrom))dlgFrom.focus();if(b)b()}
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))closeDlg()});
/* Question oui / non, avec une saisie si besoin. Rend null si la personne revient en arrière. */
const ask=(q,yes,o)=>new Promise(ok=>{o=o||{};
 openDlg('<h2>'+h(q)+'</h2>'+(o.sub?'<p class="mt mute">'+h(o.sub)+'</p>':'')+(o.input?'<label class="f mt" for="dq">'+h(o.input)+'</label>'+(o.num?'<input id="dq" type="number" min="1" inputmode="numeric" autofocus>':'<textarea id="dq" rows="2" maxlength="500" autofocus></textarea>'):'')+'<div class="row"><button type="button" class="b" data-d="n">Retour</button><button type="button" class="b '+(o.danger?'d':'p')+'" data-d="y">'+h(yes)+'</button></div>','',()=>ok(null));
 $('dlg').onclick=e=>{const b=e.target.closest('[data-d]');if(!b)return;const v=b.dataset.d==='y'?(o.input?$('dq').value.trim():true):null;if(v===''){toast(o.input+' : à remplir',true);return}dlgBack=null;closeDlg();ok(v)}});
/* Choix dans une liste avec recherche : équipement, pièce, type de panne, personne… */
const pick=o=>new Promise(ok=>{const sel=new Set(o.sel||[]);let items=o.items;
 openDlg('<div class="hd"><h2>'+h(o.title)+'</h2><button type="button" class="b s t" data-x>Fermer</button></div>'+(items.length>6||o.add?'<input id="ps" type="search" placeholder="Chercher" aria-label="Chercher" autocomplete="off">':'')+'<div class="ls"></div>'+(o.multi?'<button type="button" class="b p w mt" data-ok>Valider</button>':''),'',()=>ok(null));
 const L=$('dlg').querySelector('.ls'),val=()=>$('ps')?$('ps').value.trim():'';
 const draw=()=>{const q=C.norm(val()),w=q.split(/\s+/),R=items.filter(x=>{const s=C.norm(x.t+' '+(x.s||''));return w.every(y=>s.indexOf(y)>=0)});
  L.innerHTML=(o.add&&val()&&!items.some(x=>C.norm(x.t)===q)?'<button type="button" data-new>'+h(o.add)+' « '+h(val())+' »</button>':'')+R.slice(0,200).map(x=>'<button type="button" data-id="'+h(x.id)+'" aria-pressed="'+sel.has(x.id)+'">'+h(x.t)+(x.s?'<small>'+h(x.s)+'</small>':'')+'</button>').join('')||'<p class="empty">Aucun résultat</p>'};
 if($('ps'))$('ps').oninput=draw;draw();
 const end=v=>{dlgBack=null;closeDlg();ok(v)};
 $('dlg').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x' in b.dataset)return closeDlg();if('ok' in b.dataset)return end(Array.from(sel));
  if('new' in b.dataset){const v=val().slice(0,120);if(!o.multi)return end({add:v});items=[{id:'+'+v,t:v}].concat(items);sel.add('+'+v);$('ps').value='';return draw()}
  if(!o.multi)return end(b.dataset.id);sel.has(b.dataset.id)?sel.delete(b.dataset.id):sel.add(b.dataset.id);const y=L.scrollTop;draw();L.scrollTop=y}});
/* Exécute une opération métier et l'enregistre. Rend null si elle est refusée. */
async function act(name,args,msg){if(busy)return null;busy=true;
 try{const r=await Store.run(me,name,args);if(D.u[me.id]){me=D.u[me.id];Store.user=me}if(msg)toast(msg);return r||true}
 catch(e){toast(e instanceof C.Err?e.message:'Erreur inattendue : '+e.message,true);if(!(e instanceof C.Err))console.error(e);return null}
 finally{busy=false}}

/* ---- navigation ---- */
const TITLES={home:'Tableau de bord',fails:'Pannes',fail:'Panne',ffail:'Rapport de panne',quick:'Clôturer la panne',iv:'Intervention',equips:'Équipements',equip:'Équipement',fequip:'Fiche équipement',parts:'Pièces de rechange',part:'Pièce',fpart:'Fiche pièce',stats:'Statistiques',ai:'Assistant',more:'Plus',users:'Utilisateurs',fuser:'Compte',settings:'Réglages',lists:'Listes',audit:'Journal des opérations',backup:'Sauvegarde',sync:'Synchronisation',conf:'Conflits à trancher',help:'Aide',pw:'Mot de passe'};
const FORMS=['ffail','quick','iv','fequip','fpart','fuser','pw'];
const NAV=[['home','Accueil','home'],['fails','Pannes','list'],['ffail','Déclarer','plus','plus'],['equips','Machines','mach'],['more','Plus','more','more']];
const BIG=[['parts','Pièces','part'],['stats','Statistiques','stat','stats'],['ai','Assistant','ai','ai'],['users','Utilisateurs','users','users'],['audit','Journal','log','audit'],['lists','Listes','lists','lists'],['sync','Synchronisation','sync'],['backup','Sauvegarde','save','backup'],['settings','Réglages','set'],['help','Aide','help']];
const allowed=x=>!x[3]||can(x[3]);
const TAB={fail:'fails',quick:'fails',iv:'fails',equip:'equips',fequip:'equips',part:'parts',fpart:'parts',fuser:'users',conf:'sync',pw:'settings'};
function go(v,p){if(FORMS.indexOf(view.v)<0)hist.push({v:view.v,p:view.p,y:m()?m().scrollTop:0});if(hist.length>40)hist.shift();if(v!==view.v)shown=40;view={v,p:p||{}};form=null;render();if(m())m().scrollTop=0}
function back(){form=null;const x=hist.pop();view=x||{v:'home',p:{}};render();if(m()&&x)m().scrollTop=x.y}
const leave=async()=>!(form&&form.dirty)||!!(await ask('Quitter sans enregistrer ?','Quitter',{danger:true}));
window.onBack=()=>{if(!$('scan').hidden){closeScan();return true}if(!$('dlg').hidden){closeDlg();return true}if(!me)return false;
 if(form&&form.dirty){leave().then(y=>{if(y)back()});return true}if(hist.length||view.v!=='home'){back();return true}return false};
function render(){
 $('tip').hidden=true;const app=$('app');
 if(!me){app.className='';app.innerHTML=vLogin();return}
 if(me.mustChange){app.className='';app.innerHTML=vPw(true);return}
 const cur=TAB[view.v]||view.v,root=['home','fails','equips','more'].indexOf(view.v)>=0,y=m()?m().scrollTop:0,P=Store.pending();
 const b=(x,c)=>'<button type="button" class="'+(c||'')+'" data-act="nav" data-v="'+x[0]+'" aria-current="'+(cur===x[0]||(x[0]==='more'&&!NAV.some(n=>n[0]===cur)))+'">'+ic(x[2])+'<span>'+x[1]+'</span></button>';
 view.t='';const body=C.cached(D,()=>VIEWS[view.v](view.p));app.className='in';
 app.innerHTML='<header>'+(root?'':'<button type="button" data-act="back" aria-label="Retour">'+ic('back')+'</button>')+'<h1>'+h(view.t||TITLES[view.v])+'</h1>'+(Store.server?'<button type="button" class="sy '+(Store.state.err?'e':P.n||P.denied?'w':'')+'" data-act="nav" data-v="sync"><i></i>'+(Store.state.err?'Hors ligne':P.n?P.n+' à envoyer':P.denied?P.denied+' refusée'+(P.denied>1?'s':''):'À jour')+'</button>':'')+'<button type="button" class="av" data-act="me" aria-label="Mon compte">'+h(me.name.split(/\s+/).map(w=>w[0]||'').slice(0,2).join('').toUpperCase())+'</button></header><main class="'+(FORMS.indexOf(view.v)>=0?'form':'')+'">'+body+'</main><nav aria-label="Menu"><div class="brand">INSTA Maintenance<small>AI 2027</small></div>'+NAV.filter(x=>x[0]!=='ffail'||can('create')).map(x=>b(x,x[3])).join('')+BIG.filter(allowed).map(x=>b(x,'big')).join('')+'</nav>';
 m().scrollTop=y;after();tick()}
const redraw=()=>{const y=m()?m().scrollTop:0;render();if(m())m().scrollTop=y};
function after(){document.querySelectorAll('img[data-ph]').forEach(async i=>{const u=await Store.photo(i.dataset.ph);if(u)i.src=u;else i.alt='Photo indisponible'});const c=document.querySelector('canvas.sign');if(c)signPad(c)}
function tick(){document.querySelectorAll('[data-t0]').forEach(x=>{const s=Math.max(0,Math.floor((Date.now()-x.dataset.t0)/1000)),d=Math.floor(s/86400);x.textContent=(d?d+' j ':'')+(s>=3600?Math.floor(s/3600)%24+':':'')+p2(Math.floor(s/60)%60)+':'+p2(s%60)})}
setInterval(tick,1000);

/* ---- morceaux d'écran ---- */
const btn=(a,t,c,i,d)=>'<button type="button" class="b '+(c||'')+'" data-act="'+a+'"'+(d?Object.keys(d).map(k=>' data-'+k+'="'+h(d[k])+'"').join(''):'')+'>'+(i?ic(i):'')+t+'</button>';
const plate=p=>'<span class="pl '+p+'" title="'+h(C.PRIO[p])+'">'+p+'</span>';
const stat=f=>C.toCheck(f)?'<span class="st check">À valider</span>':'<span class="st '+f.status+'">'+C.STATUS[f.status]+'</span>';
const lamp=a=>a?'<span class="lamp '+a+'"><i></i>'+C.AVAIL[a]+'</span>':'';
const eqOf=f=>f.equipName?C.eqName(f):'Équipement non précisé';
const typeOf=f=>f.type?f.type.fr:f.desc?f.desc.slice(0,60):'Type non précisé';
const techOf=f=>Array.from(new Set(C.ivOf(D,f.id).map(i=>i.tech))).join(', ')||f.agent||'';
const eqLabel=e=>e?e.name+(e.shortName?' · '+e.shortName:''):'';
const failCard=f=>{const r=C.repeats(D,f);return '<button type="button" class="it" data-act="fail" data-id="'+h(f.id)+'">'+plate(f.prio)+'<span class="bd"><span class="t">'+h(eqOf(f))+'</span><span>'+h(typeOf(f))+'</span><span class="m">N° '+h(f.no)+' · '+dt(f.downSince)+(f.plant?' · '+h(f.plant):'')+(techOf(f)?' · '+h(techOf(f)):'')+'</span><span class="f">'+stat(f)+lamp(C.curAvail(f))+(r>=(cfg().repeatN||3)?'<span class="st new">Répétée '+r+' fois</span>':'')+'</span></span><span class="rt nw b7">'+dur(C.downtime(f))+'</span></button>'};
const kv=a=>'<dl class="kv" style="margin:0">'+a.filter(x=>x&&x[1]!==''&&x[1]!=null).map(x=>'<div><dt>'+x[0]+'</dt><dd>'+h(x[1])+'</dd></div>').join('')+'</dl>';
const thumbs=(ids,edit)=>'<div class="phs">'+(ids||[]).map(i=>'<span><button type="button" class="im" data-act="photo" data-id="'+h(i)+'" aria-label="Agrandir la photo"><img data-ph="'+h(i)+'" alt=""></button>'+(edit?'<button type="button" class="x" data-act="phdel" data-f="'+edit+'" data-id="'+h(i)+'" aria-label="Retirer la photo">×</button>':'')+'</span>').join('')+'</div>';
const opt=' <span class="opt">(facultatif)</span>';
const field=(l,html,id)=>'<div class="fd"><label class="f" for="'+id+'">'+l+'</label>'+html+'</div>';
const tin=(l,n,v,a)=>field(l,'<input id="i_'+n+'" name="'+n+'" value="'+h(v)+'" maxlength="200" '+(a||'')+'>','i_'+n);
const tar=(l,n,v,r)=>field(l,'<textarea id="i_'+n+'" name="'+n+'" rows="'+(r||2)+'" maxlength="2000">'+h(v)+'</textarea>','i_'+n);
const sel=(l,n,v,L,all)=>field(l,'<select name="'+n+'" id="i_'+n+'">'+(all!=null?'<option value="">'+all+'</option>':'')+L.map(x=>'<option value="'+h(x)+'"'+(String(v)===String(x)?' selected':'')+'>'+h(x)+'</option>').join('')+'</select>','i_'+n);
const pkb=(l,a,v,ph,k)=>'<div class="fd"><span class="lb">'+l+'</span><button type="button" class="pk" data-act="'+a+'"'+(k?' data-k="'+k+'"':'')+'><span class="'+(v?'':'ph')+'">'+h(v||ph)+'</span>'+ic('right')+'</button></div>';
const seg=(k,v,L,c)=>'<div class="seg '+(c||'')+'" role="radiogroup">'+L.map(x=>'<button type="button" role="radio" data-act="seg" data-k="'+k+'" data-val="'+h(x[0])+'" aria-checked="'+(v===x[0])+'">'+x[1]+'</button>').join('')+'</div>';
const prioSeg=v=>seg('prio',v,['A','B','C'].map(p=>[p,plate(p)+h(C.PRIO[p])]),'v3');
const avSeg=(k,v,L)=>seg(k,v,L.map(a=>[a,lamp(a)]),'v3');
const hasCam=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
const photoField=(l,k)=>'<div class="fd"><span class="lb">'+l+opt+'</span>'+thumbs(form[k],k)+'<div class="wrap mt">'+(hasCam()?btn('phcam','Prendre une photo','s t','cam',{f:k}):'')+btn('phfile','Choisir une image','s t','',{f:k})+'</div></div>';
const stockTxt=pid=>{const s=C.stock(D,pid);return s.known?String(s.qty):'à compter'};
const partsField=()=>'<div class="fd"><span class="lb">Pièces utilisées'+opt+'</span>'+(form.parts||[]).map((x,i)=>'<div class="li"><div>'+h((D.p[x.pid]||x).ref)+'<small>'+h((D.p[x.pid]||x).name)+' · en stock : '+stockTxt(x.pid)+'</small></div><input type="number" min="1" inputmode="numeric" style="width:84px;margin-right:8px" data-pq="'+i+'" value="'+h(x.qty)+'" aria-label="Quantité">'+btn('prm','Retirer','s d','',{i})+'</div>').join('')+btn('padd','Ajouter une pièce','s t mt','plus')+'</div>';
/* Barres horizontales : une seule teinte, valeur écrite à droite, touchables quand elles mènent à une liste. */
const bars=L=>{if(!L.length)return '<p class="mute">Aucune donnée sur cette période.</p>';const mx=Math.max.apply(null,L.map(x=>x.v).concat([1]));return L.map(x=>(x.go?'<button type="button" class="bar" data-act="drill" data-q="'+h(JSON.stringify(x.go))+'">':'<div class="bar">')+'<span class="l"><span>'+h(x.k)+'</span><span>'+h(x.t)+'</span></span><i style="width:'+Math.max(1,x.v/mx*100).toFixed(1)+'%"></i>'+(x.go?'</button>':'</div>')).join('')};
/* Colonnes par jour, avec la valeur au toucher ou au survol. */
function trend(T,key,fmt,label){const W=innerWidth<640?340:560,H=170,b=22,mx=Math.max.apply(null,T.map(t=>t[key]).concat([1])),w=W/T.length,every=Math.ceil(T.length/(innerWidth<640?5:6));
 return '<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+h(label)+'"><line class="gl" x1="0" x2="'+W+'" y1="'+(H-b)+'" y2="'+(H-b)+'"/><line class="gl" x1="0" x2="'+W+'" y1="20" y2="20"/><text x="0" y="14">'+h(fmt(mx))+'</text>'+T.map((t,i)=>{const v=Math.max(2,t[key]/mx*(H-b-20)),x=i*w,cw=Math.max(3,Math.min(24,w-2));
  return '<g data-act="tip" data-tip="'+h((t.b-t.a>1.01*C.DAY?dstr(t.a)+' au '+dstr(t.b-1):dstr(t.b-1))+'\n'+fmt(t[key]))+'">'+(t[key]?'<rect class="c" x="'+(x+(w-cw)/2).toFixed(1)+'" y="'+(H-b-v).toFixed(1)+'" width="'+cw.toFixed(1)+'" height="'+v.toFixed(1)+'" rx="3"/>':'')+'<rect class="hit" x="'+x.toFixed(1)+'" y="0" width="'+w.toFixed(1)+'" height="'+(H-b)+'"/>'+(i%every===0?'<text x="'+x.toFixed(1)+'" y="'+(H-5)+'">'+dstr(t.b-1).slice(0,5)+'</text>':'')+'</g>'}).join('')+'</svg>'}

/* ---- données pour les écrans ---- */
const cmp=(a,b)=>C.norm(a).localeCompare(C.norm(b),'fr',{numeric:true});
const eqItems=()=>C.live(D.e).sort((a,b)=>cmp(a.name,b.name)||cmp(a.shortName,b.shortName)).map(e=>({id:e.id,t:e.name,short:e.shortName,s:[e.shortName,e.code,e.cost&&'CC '+e.cost,e.plant].filter(Boolean).join(' · ')}));
const techs=()=>Array.from(new Set(C.live(D.u).filter(u=>u.active!==false&&['tech','meth','ing','resp'].indexOf(u.role)>=0).map(u=>u.name).concat(cfg().people||[],C.live(D.i).map(i=>i.tech)))).filter(Boolean).sort((a,b)=>a.localeCompare(b,'fr'));
const types=()=>Array.from(new Set((cfg().faults||[]).map(x=>x.fr).concat(C.live(D.f).map(f=>f.type?f.type.fr:'')))).filter(Boolean);
const listF=()=>Q.status==='active'?C.filter(D,Object.assign({},Q,{status:'open'})).filter(f=>f.status!=='new'):C.filter(D,Q);
function statQ(){const n=Date.now(),q={plant:SQ.plant,equipId:SQ.equipId,tech:SQ.tech};if(SQ.days){q.from=n-SQ.days*C.DAY;q.to=n}else{q.from=fromD(SQ.from||iso(n-30*C.DAY));q.to=fromD(SQ.to||iso(n),true);if(q.to<=q.from)q.to=q.from+C.DAY-1}return q}
/* Recopie les champs affichés dans « form » avant de redessiner. */
function grab(){if(!form)return;const f=document.querySelector('main form');if(!f)return;Array.from(f.elements).forEach(e=>{if(!e.name)return;if(e.type==='checkbox')form[e.name]=e.checked;else if(e.type==='datetime-local')form[e.name]=e.value?(isoT(form[e.name])===e.value?form[e.name]:fromT(e.value)):0;else form[e.name]=e.value});f.querySelectorAll('[data-pq]').forEach(e=>{form.parts[+e.dataset.pq].qty=e.value})}
const keep=()=>{grab();form.dirty=true};
