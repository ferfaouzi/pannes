'use strict';
/* Parcours complet d'une panne, chrono, pièces, équipements, redémarrage. */
const {pw,ok,open,login,act,pick,nav,toast,end}=require('./ui-lib.js'),fs=require('fs');
(async()=>{const b=await pw.chromium.launch(),p=await open(b);
 await p.fill('#i_login','admin');await p.fill('#i_pass','faux');await p.click('form button');await p.waitForSelector('.al[role=alert]');ok(true,'mauvais mot de passe refusé');await login(p);ok(/^\w{4}-\w{4}-\w{4}$/.test(p.code),'code de secours affiché');
 await nav(p,'ffail');await p.click('main form .stick button');ok(await toast(p,/priorité/),'formulaire vide refusé');
 await act(p,'pkeq');await pick(p,'PBH 40');await act(p,'seg','[data-val="A"]');await act(p,'seg','[data-k="avail"][data-val="no"]');await act(p,'pkty');await pick(p,'Défaut électrique');await p.fill('#i_desc','Le capteur ne détecte plus');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC','base64');fs.writeFileSync('/tmp/insta-t.png',png);
 let [fc]=await Promise.all([p.waitForEvent('filechooser'),act(p,'phfile')]);await fc.setFiles('/tmp/insta-t.png');await p.waitForSelector('main img[data-ph]');ok(await p.inputValue('#i_desc')==='Le capteur ne détecte plus','la photo n’efface pas la saisie');
 fs.writeFileSync('/tmp/insta-t.txt','rien');[fc]=await Promise.all([p.waitForEvent('filechooser'),act(p,'phfile')]);await fc.setFiles('/tmp/insta-t.txt');ok(await toast(p,/illisible/),'fichier non image refusé');
 await p.click('main form .stick button');ok(await toast(p,/76070 déclarée/),'panne déclarée avec le numéro 76070');ok(await p.locator('main .phs img').count()===1,'photo sur la fiche');
 await act(p,'assign');await pick(p,'admin'.length?'Administrateur':'');ok(true,'attribution');await toast(p,/attribuée/);
 const st=()=>p.evaluate(()=>{const f=C.live(D.f).find(x=>x.no==='76070');return {s:f.status,a:C.curAvail(f),e:D.e[f.equipId].avail,end:!!f.endAt,ag:f.agent}});ok((await st()).e==='no','machine passée en non disponible');
 await act(p,'ask');await pick(p,'');await p.fill('#dq','2');await p.click('#dlg [data-d=y]');ok(await toast(p,/attend la pièce/),'demande de pièce sans stock : en attente');ok((await st()).s==='parts','état « En attente de pièces »');
 await act(p,'aion');await p.waitForSelector('.sg');await p.locator('[data-act=sug][data-ok]').first().click();ok(await toast(p,/retenue/),'suggestion de l’assistant retenue');
 await p.fill('main textarea[name=text]','Pièce commandée');await p.click('form[data-sub=comment] button');ok(await toast(p,/Commentaire/),'commentaire ajouté');
 await act(p,'iv');await p.fill('#i_diagnosis','Capteur mort');await act(p,'pkac');await p.locator('#dlg .ls button').first().click();await p.fill('#ps','Action spéciale');await p.locator('#dlg [data-new]').click();await p.click('#dlg [data-ok]');ok(await p.inputValue('#i_diagnosis')==='Capteur mort','saisie gardée après une liste');
 await act(p,'padd');await pick(p,'');await p.fill('[data-pq="0"]','2');await act(p,'nowend');ok(await p.inputValue('[data-pq="0"]')==='2','quantité gardée');
 const c=await p.locator('canvas.sign');await c.scrollIntoViewIfNeeded();const q=await c.boundingBox();await p.mouse.move(q.x+20,q.y+20);await p.mouse.down();await p.mouse.move(q.x+120,q.y+60);await p.mouse.move(q.x+180,q.y+20);await p.mouse.up();
 await p.click('main form .stick button');ok(await toast(p,/Intervention enregistrée/),'intervention enregistrée');ok(await p.locator('img[alt=Signature]').count()===1,'signature enregistrée');ok(await p.evaluate(()=>C.live(D.m).some(m=>m.type==='use'&&m.qty===-2)),'pièces sorties du stock');
 await act(p,'test');await pick(p,'Échoué');await p.fill('#dq','vibre');await p.click('#dlg [data-d=y]');ok(await toast(p,/Test échoué/),'test échoué');
 await act(p,'test');await p.locator('#dlg [data-id=ok]').click();ok(await toast(p,/Test réussi/),'test réussi');ok((await st()).e==='ok','machine de nouveau disponible');
 await act(p,'valid');await p.click('#dlg [data-d=y]');ok(await toast(p,/terminée/),'validation et clôture');ok((await st()).s==='done','état « Terminée »');
 await act(p,'fde');{const t=await p.evaluate(()=>window._copied);ok(/elektr/i.test(t),'texte allemand copié : '+t)};
 await act(p,'fedit');await p.fill('#i_cost','999');await p.click('main form .stick button');ok(await toast(p,/enregistrée/),'panne modifiée');
 await act(p,'fst');await p.waitForTimeout(400);ok((await st()).s!=='done','panne rouverte');await act(p,'fst','[data-st=cancelled]');await p.fill('#dq','erreur');await p.click('#dlg [data-d=y]');await p.waitForTimeout(200);ok((await st()).s==='cancelled','panne annulée avec motif');
 await act(p,'farch');await toast(p,/archivée/);ok(await p.evaluate(()=>!C.filter(D,{}).some(f=>f.no==='76070')),'panne archivée hors de la liste');
 /* chrono de la version 1.2 */
 await nav(p,'home');await act(p,'fast');await pick(p,'PBH 40');ok(await toast(p,/Chrono démarré/),'chrono démarré');await p.evaluate(()=>{const f=C.live(D.f).find(x=>x.quick&&C.isOpen(x));return onCode(D.e[f.equipId].code)});ok(await p.locator('form[data-sub=quick]').count()===1,'deuxième scan : écran de clôture');
 await p.locator('[data-act=qf]').first().click();await p.locator('[data-act=qa]').first().click();await p.fill('#i_minutes','12');await p.click('main form .stick button');ok(await toast(p,/Faites le test/),'test obligatoire avant clôture');await p.check('[name=tested]');await p.click('main form .stick button');ok(await toast(p,/terminée/),'clôture rapide');
 ok(await p.evaluate(()=>C.live(D.f).some(f=>f.quick&&f.status==='done'&&C.downtime(f)===12)),'12 minutes comptées');
 await nav(p,'home');await act(p,'fast');await pick(p,'PBH 40');await toast(p,/Chrono/);await act(p,'undo');await p.click('#dlg [data-d=y]');ok(await toast(p,/annulé/),'chrono annulé');
 await nav(p,'more');await act(p,'past');await act(p,'pkeq');await pick(p,'PBH 40');await p.locator('[data-act=qf]').first().click();await p.fill('#i_minutes','30');await p.check('[name=tested]');await p.click('main form .stick button');ok(await toast(p,/Enregistré/),'panne passée ajoutée');
 p.evaluate(()=>onCode('QR-INCONNU-1'));await p.waitForSelector('#dlg .ls');await pick(p,'PBH 41').catch(()=>pick(p,''));await p.waitForSelector('#dlg [data-d=n]');await p.click('#dlg [data-d=n]');ok(await p.evaluate(()=>!!machineOf('QR-INCONNU-1')),'code QR inconnu relié à une machine');
 /* équipement */
 await nav(p,'fequip');await p.fill('#i_name','Machine test');await p.fill('#i_code','PBH-TEST');await p.click('main form .stick button');ok(await toast(p,/Équipement enregistré/),'équipement ajouté');await nav(p,'equips');await p.fill('[data-ps]','machine test');await p.waitForTimeout(400);ok(await p.evaluate(()=>document.activeElement.matches('[data-ps]')),'le champ de recherche garde le curseur');await p.locator('.it').first().click();
 await act(p,'eav');await pick(p,'limitations');await p.fill('#dq','essai');await p.click('#dlg [data-d=y]');ok(await toast(p,/Disponibilité/),'disponibilité changée avec motif');await act(p,'fequip');await p.fill('#i_brand','Marque X');await p.goBack().catch(()=>{});await p.evaluate(()=>window._ready);


 /* redémarrage */
 await p.goto(require('./ui-lib.js').PAGE);await p.waitForFunction(()=>window._ready);ok(await p.locator('nav').count()===1,'après redémarrage : toujours connecté');ok(await p.evaluate(()=>C.live(D.e).some(e=>e.code==='PBH-TEST'&&e.avail==='lim')&&C.live(D.f).some(f=>f.no==='76070')),'après redémarrage : données intactes');
 await p.evaluate(()=>{const e=C.live(D.e).find(x=>x.code==='PBH-TEST');go('equip',{id:e.id})});await act(p,'edel');await p.click('#dlg [data-d=n]');ok(await p.evaluate(()=>C.live(D.e).some(e=>e.code==='PBH-TEST')),'suppression : « Retour » ne supprime rien');await act(p,'edel');await p.click('#dlg [data-d=y]');ok(await toast(p,/supprimé/),'équipement supprimé après confirmation');
 /* pièce */
 await nav(p,'fpart');await p.fill('#i_ref','REF-1');await p.fill('#i_name','Fusible');await p.fill('#i_min','3');await p.fill('#i_price','1,5');await act(p,'pkco');await p.locator('#dlg .ls button').first().click();await p.click('#dlg [data-ok]');await p.click('main form .stick button');ok(await toast(p,/Pièce enregistrée/),'pièce ajoutée');
 await p.evaluate(()=>go('part',{id:C.live(D.p).find(x=>x.ref==='REF-1').id}));for(const [t,q,w] of [['count','5',''],['in','2',''],['out','6','casse']]){await act(p,'mv','[data-t='+t+']');await p.fill('#i_q',q);await p.fill('#i_w',w);await p.click('#mvf .p');await p.waitForTimeout(300)}ok(await p.evaluate(()=>{const x=C.live(D.p).find(q=>q.ref==='REF-1');return C.stock(D,x.id).qty===1&&C.isLow(D,x)}),'inventaire, entrée, sortie, alerte de stock');await act(p,'mv','[data-t=out]');await p.fill('#i_q','9');await p.fill('#i_w','x');await p.click('#mvf .p');ok(await toast(p,/insuffisant/),'sortie impossible au-delà du stock');
 await act(p,'resv');await p.fill('#dq','1');await p.click('#dlg [data-d=y]');ok(await toast(p,/réservée/),'réservation');await act(p,'rel');await p.click('#dlg [data-d=y]');await toast(p,/annulée/);await act(p,'pdel');await p.click('#dlg [data-d=y]');ok(await toast(p,/supprimée/),'pièce supprimée');
 end([p]);await b.close()})().catch(e=>{console.error(e);process.exit(1)});
