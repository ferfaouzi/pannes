'use strict';
/* Photos, signature et scan QR (lecture QR reprise de la version 1.2). */
const flat=c=>{const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const g=o.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,o.width,o.height);g.drawImage(c,0,0);return o.toDataURL('image/jpeg',.82)};
const fit=(s,w,H)=>{const k=Math.min(1,1600/Math.max(w,H)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(H*k);c.getContext('2d').drawImage(s,0,0,c.width,c.height);return flat(c)};
const shrink=file=>new Promise((ok,ko)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const r=i.naturalWidth?fit(i,i.naturalWidth,i.naturalHeight):'';URL.revokeObjectURL(u);r?ok(r):ko(new Error('image'))};i.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('image'))};i.src=u});
function signPad(c){const r=c.getBoundingClientRect(),k=2;c.width=r.width*k;c.height=r.height*k;const g=c.getContext('2d');g.lineWidth=2.4*k;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#12302A';let on=false;
 const at=e=>{const q=c.getBoundingClientRect();return [(e.clientX-q.left)*k,(e.clientY-q.top)*k]};
 c.onpointerdown=e=>{on=true;try{c.setPointerCapture(e.pointerId)}catch(x){}const p=at(e);g.beginPath();g.moveTo(p[0],p[1]);if(form)form.dirty=true};
 c.onpointermove=e=>{if(!on)return;const p=at(e);g.lineTo(p[0],p[1]);g.stroke();c.used=true};
 c.onpointerup=c.onpointercancel=()=>{on=false}}
let reader=null,scan=null;
function readQR(im,smooth){
 const w=im.width,H=im.height,d=im.data;let g=new Uint8ClampedArray(w*H);
 for(let i=0;i<g.length;i++)g[i]=(d[i*4]+2*d[i*4+1]+d[i*4+2])/4;
 if(smooth){const o=g.slice();for(let y=1;y<H-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;o[i]=(g[i-w-1]+g[i-w]+g[i-w+1]+g[i-1]+g[i]+g[i+1]+g[i+w-1]+g[i+w]+g[i+w+1])/9}g=o}
 try{return reader.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(g,w,H)))).getText()}catch(e){return null}}
function closeScan(){if(!scan)return;clearTimeout(scan.timer);if(scan.stream)scan.stream.getTracks().forEach(t=>t.stop());scan=null;$('scan').hidden=true;$('scan').innerHTML=''}
function camera(html,size,ready){
 closeScan();const my=scan={},box=$('scan');box.innerHTML=html;box.hidden=false;$('sx').onclick=closeScan;$('sx').focus();
 navigator.mediaDevices.getUserMedia({audio:false,video:Object.assign({facingMode:'environment'},size)}).then(s=>{
  if(scan!==my||document.hidden){s.getTracks().forEach(t=>t.stop());if(scan===my)closeScan();return}
  my.stream=s;const v=box.querySelector('video');v.srcObject=s;const p=v.play();if(p)p.catch(()=>{});ready(my,v,s.getVideoTracks()[0])
 }).catch(e=>{if(scan!==my)return;closeScan();toast(e&&e.name==='NotAllowedError'?'Autorisez la caméra dans les réglages du téléphone':e&&e.name==='NotFoundError'?'Aucune caméra trouvée':'La caméra ne s’ouvre pas. Fermez les applications qui l’utilisent et réessayez',true)})}
function takePhoto(done){camera('<video class="ct" muted autoplay playsinline></video><div class="row"><button type="button" class="b" id="sx">Retour</button><button type="button" class="b p" id="sp">Prendre la photo</button></div>',{width:{ideal:1920},height:{ideal:1080}},(s,v)=>{$('sp').onclick=()=>{if(!v.videoWidth)return;const u=fit(v,v.videoWidth,v.videoHeight);closeScan();Promise.resolve(done(u)).catch(e=>toast(e.message,true))}})}
function openScan(){
 try{reader=reader||new ZXing.QRCodeReader()}catch(e){return toast('Le scan QR ne marche pas sur ce téléphone. Mettez à jour Android System WebView',true)}
 camera('<video muted autoplay playsinline></video><div class="fr"></div><p>Placez le code de la machine dans le cadre</p><div class="row"><button type="button" class="b p" id="sx">Retour</button><button type="button" class="b" id="sl" aria-pressed="false" hidden>Lampe</button></div>',{width:{ideal:1280},height:{ideal:720}},(my,v,tr)=>{
  const light=()=>{const c=tr.getCapabilities?tr.getCapabilities():{};if(scan!==my||!c.torch)return;const b=$('sl');b.hidden=false;b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';tr.applyConstraints({advanced:[{torch:on}]}).then(()=>b.setAttribute('aria-pressed',on)).catch(()=>toast('La lampe ne marche pas',true))}};
  light();setTimeout(light,800);
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let n=0;
  const look=()=>{if(scan!==my)return;const W=v.videoWidth,H=v.videoHeight;let r=null;
   if(W&&H&&v.readyState>=2){
    // Trois lectures en alternance : centre lissé, image entière, centre brut pour les petites étiquettes.
    const mode=n++%3,all=mode===1,s=Math.min(W,H,600),sw=all?W:s,sh=all?H:s,k=Math.min(1,800/Math.max(sw,sh));
    cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cx.drawImage(v,(W-sw)/2,(H-sh)/2,sw,sh,0,0,cv.width,cv.height);r=readQR(cx.getImageData(0,0,cv.width,cv.height),mode===0)}
   const code=r&&r.trim().slice(0,500);if(code){closeScan();return onCode(code)}my.timer=setTimeout(look,80)};look()})}
const machineOf=code=>{const E=C.live(D.e),k=C.low(code),one=L=>L.length===1?L[0]:null;return E.find(e=>(e.qr||[]).indexOf(code)>=0)||E.find(e=>C.low(e.code)===k)||one(E.filter(e=>C.low(e.shortName)===k))||one(E.filter(e=>C.low(e.name)===k))};
async function startTimer(id){const f=await act('declare',[{equipId:id,quick:true,prio:'A',avail:'no',dev:Store.code}]);if(f){hist=[];form=null;view={v:'home',p:{}};render();toast('Chrono démarré : '+C.eqName(f))}}
/* Code connu : démarre le chrono. Machine déjà arrêtée : ouvre la clôture. Code inconnu : propose de le relier. */
async function onCode(code){
 const e=machineOf(code);
 if(!e){if(!can('work'))return toast('Code inconnu. Demandez à un technicien de le relier à une machine.',true);
  const id=await pick({title:'Code inconnu : à quelle machine le relier ?',items:eqItems()});if(!id||!await act('link',[id,code],'Code associé'))return;
  if(can('create')&&await ask('Code associé. Démarrer le chrono de cette machine ?','Démarrer'))await onCode(code);return}
 const f=C.live(D.f).filter(x=>x.equipId===e.id&&C.isOpen(x)&&!x.endAt&&!x.sample).sort((a,b)=>b.downSince-a.downSince)[0];
 if(f)return go(can('work')&&f.quick?'quick':'fail',{id:f.id});if(!can('create'))return toast('Aucune panne ouverte sur cette machine. Un chef d’équipe ou un chef de ligne doit la déclarer.',true);await startTimer(e.id)}
