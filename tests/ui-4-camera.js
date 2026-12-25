'use strict';
/* Scan QR et photo avec une fausse caméra (vidéo fabriquée par ffmpeg). */
const {pw,ok,open,login,act,nav,toast,end}=require('./ui-lib.js'),fs=require('fs'),{execFileSync}=require('child_process');
(async()=>{let b=await pw.chromium.launch(),p=await open(b);const u=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');g.fillStyle='#888';g.fillRect(0,0,1280,720);g.fillStyle='#fff';g.fillRect(490,210,300,300);
 const m=new ZXing.QRCodeWriter().encode('EQ-020',ZXing.BarcodeFormat.QR_CODE,260,260,new Map()),n=m.getWidth();g.fillStyle='#111';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m.get(x,y))g.fillRect(510+x*260/n,230+y*260/n,260/n+.5,260/n+.5);return c.toDataURL('image/png')});await b.close();
 fs.writeFileSync('/tmp/insta-qr.png',Buffer.from(u.split(',')[1],'base64'));execFileSync('ffmpeg',['-y','-loglevel','error','-loop','1','-i','/tmp/insta-qr.png','-t','2','-r','10','-pix_fmt','yuv420p','/tmp/insta-qr.y4m']);
 b=await pw.chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/insta-qr.y4m']});p=await open(b);await login(p);
 await act(p,'scan');ok(await toast(p,/Chrono démarré/),'scan QR : le chrono de la machine démarre');ok(await p.evaluate(()=>C.live(D.f).some(f=>f.quick&&D.e[f.equipId].code==='EQ-020')),'bonne machine reconnue');ok(await p.isHidden('#scan'),'caméra refermée');
 await act(p,'scan');await p.waitForSelector('form[data-sub=quick]');ok(true,'deuxième scan : clôture');await nav(p,'ffail');await act(p,'phcam');await p.waitForTimeout(900);await p.click('#sp');await p.waitForSelector('main .phs img[src^="data:image/jpeg"]');ok(true,'photo prise avec la caméra');
 end([p]);await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
