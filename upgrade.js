
(function(){
"use strict";
const U=["g","kg","ml","L","pièce"],PL=["Frigo","Congélateur","Armoire"],CATS=["Toutes","Poulet","Dinde","Bœuf","Charcuterie","Soupes","Autres"];
const q=s=>document.querySelector(s),slug=x=>String(x||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," "),e=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>dateString(new Date()),dateString=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const add=(s,n)=>{let d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return dateString(d)};
const disp=s=>new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
const group=u=>["kg","g"].includes(u)?"masse":["ml","L"].includes(u)?"volume":"pièce";
const base=(x,u)=>Number(x)*(u==="kg"||u==="L"?1000:1),unbase=(x,u)=>x/(u==="kg"||u==="L"?1000:1);
const fmt=x=>Number(x).toLocaleString("fr-FR",{maximumFractionDigits:2});
const stock=()=>S.cuisineStocks||(S.cuisineStocks={}),plans=()=>S.cuisinePlans||(S.cuisinePlans={}),details=()=>S.cuisineDetails||(S.cuisineDetails={}),manual=()=>S.cuisineManual||(S.cuisineManual=[]),custom=()=>S.cuisineCustom||(S.cuisineCustom=[]);
const all=()=>D.recipes.concat(custom()),get=id=>all().find(r=>r.id===Number(id));
let cat="Toutes",search="",editor=null;
if(!S.cuisineStart){S.cuisineStart=today();save()}
function defaultId(day,meal){const delta=Math.round((new Date(day+"T12:00:00")-new Date(S.cuisineStart+"T12:00:00"))/86400000);return delta<0?0:D.menu[delta%30]?.[meal]||0}
function plan(day,meal){return plans()[day+"_"+meal]||{recipe:defaultId(day,meal),adults:0,cooked:false}}
function setplan(day,meal,field,value){let p={...plan(day,meal)};if(field==="recipe"){p.recipe=Number(value)||0;p.cooked=false}else if(field==="adults")p.adults=Math.max(0,Math.min(20,Math.floor(Number(value)||0)));else p[field]=value;plans()[day+"_"+meal]=p;save();render()}
const days=()=>Array.from({length:14},(_,i)=>add(today(),i));
function rows(id){const v=details()[id];if(!v?.checked)return null;return String(v.text||"").split(/\r?\n/).filter(x=>x.trim()).map(line=>{const m=line.trim().match(/^(\d+(?:[,.]\d+)?)\s*(kg|g|ml|l|pièces?|pcs?|unités?)?\s+(.+)$/i);if(!m)return {bad:line};let unit=m[2]?.toLowerCase(),name=m[3].trim();if(unit==="l")unit="L";if(unit&&/pièce|pcs|unité/.test(unit))unit="pièce";return {name,unit:unit||stock()[slug(name)]?.unit||"g",qty:Number(m[1].replace(",","."))}})}
function needs(day,meal){const p=plan(day,meal);if(!p.recipe||p.cooked)return {items:[],pending:false};const r=rows(p.recipe);if(!r)return {items:[],pending:true};const factor=(180+300*p.adults)/180;return {items:r.map(x=>({...x,qty:x.qty*factor})),pending:false}}
function aggregate(lines){const map={};for(const x of lines){if(x.bad)continue;const k=slug(x.name)+"|"+group(x.unit);if(!map[k])map[k]={name:x.name,unit:x.unit,total:0,type:group(x.unit)};map[k].total+=base(x.qty,x.unit)}return Object.values(map)}
function required(){let lines=[],pending=[];for(const day of days())for(const meal of ["lunch","dinner"]){const n=needs(day,meal);lines.push(...n.items);if(n.pending)pending.push(disp(day)+" — "+get(plan(day,meal).recipe)?.name)}return {lines,pending}}
function shop(){const n=required(),out=[],seen=new Set();for(const t of aggregate(n.lines)){const key=slug(t.name),s=stock()[key];seen.add(key);const compatible=s&&group(s.unit)===t.type;const shortage=Math.max(0,t.total+(compatible?base(s.min,s.unit):0)-(compatible?base(s.qty,s.unit):0));if(shortage>0.0001){const unit=compatible?s.unit:t.unit;out.push({name:t.name,qty:unbase(shortage,unit),unit,reason:"Menus et seuil"})}}for(const [k,s] of Object.entries(stock()))if(!seen.has(k)&&Number(s.qty)<Number(s.min))out.push({name:s.name,qty:s.min-s.qty,unit:s.unit,reason:"Seuil minimum"});return {out,pending:n.pending}}
function htmlSel(options,sel){return options.map(o=>'<option value="'+e(o)+'" '+(o===sel?"selected":"")+'>'+e(o)+'</option>').join("")}
function category(r){const n=slug(r.name);if(/soupe|veloute|potage|harira/.test(n))return "Soupes";if(/merguez|chipolata|cordon.bleu|chorizo|coppa|salami|jambon/.test(n))return "Charcuterie";if(/dinde|paupiette|gyros|korma/.test(n))return "Dinde";if(/boeuf|steak|boulette|kefta|stroganoff|bulgogi|yakiniku|tajine/.test(n))return "Bœuf";if(/poulet|chicken|yakitori|vol.au.vent|tandoori/.test(n))return "Poulet";return "Autres"}
function inventory(){const arr=Object.values(stock()).sort((a,b)=>a.name.localeCompare(b.name,"fr"));return '<h2>📦 Stocks</h2><section class="card"><h3>Ajouter un produit par code-barres</h3><button class="btn primary" onclick="cuisine.scan()">📷 Scanner un code-barres</button><p class="muted">Caméra arrière ou saisie manuelle. Nom et quantité du paquet proposés via Open Food Facts, à vérifier avant enregistrement.</p><p id="ciScanStatus" class="muted" role="status"></p></section><p class="muted">Bordure rouge : quantité au seuil ou péremption dans trois jours.</p><section class="card"><h3>Ajouter ou modifier un aliment</h3><label>Nom exact<input id="ciName" class="input" placeholder="Farine"></label><label>Code-barres (facultatif)<input id="ciBarcode" class="input" inputmode="numeric" placeholder="EAN / UPC" maxlength="24"></label><label class="row"><input id="ciAddToStock" type="checkbox" checked> Ajouter la quantité scannée au stock déjà présent (si unité compatible)</label><div class="row"><label>Quantité<input id="ciQty" class="input" type="number" step="any" min="0" value="0"></label><label>Unité<select id="ciUnit" class="select">'+htmlSel(U,"g")+'</select></label></div><div class="row"><label>Seuil minimum<input id="ciMin" class="input" type="number" step="any" min="0" value="0"></label><label>Emplacement<select id="ciLoc" class="select">'+htmlSel(PL,"Armoire")+'</select></label></div><label>Péremption (facultative)<input id="ciExp" class="input" type="date"></label><p><button class="btn primary" onclick="cuisine.store()">Enregistrer</button></p><p class="muted">Enregistrer à nouveau le même nom remplace tous ses champs.</p></section><div class="grid">'+arr.map(s=>{const warning=s.qty<=s.min||(s.expiry&&s.expiry<=add(today(),3));return '<section class="card '+(warning?"ci-red":"")+'"><div class="row between"><strong>'+e(s.name)+'</strong><b>'+fmt(s.qty)+' '+e(s.unit)+'</b></div><p class="muted">'+e(s.location)+' • seuil '+fmt(s.min)+' '+e(s.unit)+(s.expiry?' • '+e(s.expiry):"")+'</p><button class="btn" data-key="'+e(slug(s.name))+'" onclick="cuisine.editStock(this.dataset.key)">Modifier</button></section>'}).join("")+'</div>'}
function recipeEditor(){const r=get(editor),v=details()[editor]||{};return '<section id="ciEdit" class="card"><h3>'+(r?"Modifier la recette":"Nouvelle recette")+'</h3><label>Nom<input class="input" id="crName" value="'+e(r?.name||"")+'" '+(r&&!r.custom?"readonly":"")+'></label><p class="muted">Description initiale : '+e(r?.ingredients||"")+'</p><p class="ci-alert">Les anciennes recettes donnent des poids cuits. Pour calculer les achats, encode les ingrédients en poids réellement prélevés du stock.</p><label>Ingrédients : une ligne par ingrédient<textarea id="crLines" class="textarea" placeholder="200 farine&#10;150 g filet de poulet&#10;1 pièce mozzarella">'+e(v.text||"")+'</textarea></label><p class="muted">Le nom doit être identique au stock ; sans unité, celle du stock sera utilisée.</p><label>Préparation<textarea id="crSteps" class="textarea">'+e(v.steps||r?.steps||"")+'</textarea></label><p class="row"><button class="btn primary" onclick="cuisine.storeRecipe()">Valider les ingrédients</button><button class="btn" onclick="cuisine.closeRecipe()">Fermer</button></p></section>'}
function recipes(){const a=all().filter(r=>(cat==="Toutes"||category(r)===cat)&&(!search||slug(r.name).includes(slug(search))));return '<h2>📖 Recettes ('+all().length+')</h2><div class="week">'+CATS.map(x=>'<button class="chip '+(cat===x?"on":"")+'" data-cat="'+e(x)+'" onclick="cuisine.filter(this.dataset.cat)">'+e(x)+'</button>').join("")+'</div><input id="ciSearch" class="input" placeholder="Rechercher..." value="'+e(search)+'" oninput="cuisine.search(this.value)"><p><button class="btn primary" onclick="cuisine.newRecipe()">+ Ajouter une recette</button></p>'+(editor!==null?recipeEditor():"")+'<div id="ciList" class="grid">'+a.map(r=>'<section class="card"><div class="row between"><b>'+e(r.name)+'</b><span class="tag">'+e(category(r))+'</span></div><p class="muted">'+e(r.ingredients)+'</p><p class="'+(rows(r.id)?"ci-good":"ci-alert")+'">'+(rows(r.id)?"✓ Ingrédients reliés au stock":"À relier au stock")+'</p><button class="btn" data-id="'+r.id+'" onclick="cuisine.openRecipe(this.dataset.id)">Voir / préparer</button></section>').join("")+'</div>'}
function recipeOptions(id){return '<option value="0">Rien de prévu</option>'+all().map(r=>'<option value="'+r.id+'" '+(id===r.id?"selected":"")+'>'+e(r.name)+'</option>').join("")}
function menus(){return '<h2>📅 Menus des 14 prochains jours</h2><p class="muted">Les 30 jours initiaux restent ton modèle. Chaque jour peut être modifié. Pour toi : 180 g ; adulte ajouté : 300 g.</p><div class="grid">'+days().map(day=>'<section class="card"><h3>'+e(disp(day))+'</h3>'+["lunch","dinner"].map(meal=>{const p=plan(day,meal),n=needs(day,meal),r=get(p.recipe);return '<div class="meal"><strong>'+(meal==="lunch"?"Midi":"Souper")+'</strong><select class="select ci-wide" data-day="'+day+'" data-meal="'+meal+'" onchange="cuisine.changeMenu(this.dataset.day,this.dataset.meal,this.value)">'+recipeOptions(p.recipe)+'</select><div class="row"><span class="muted">Adultes supplémentaires :</span><button class="btn" data-day="'+day+'" data-meal="'+meal+'" data-value="'+(p.adults-1)+'" onclick="cuisine.adults(this.dataset.day,this.dataset.meal,this.dataset.value)">−</button><input class="ctrl" type="number" min="0" max="20" value="'+p.adults+'" data-day="'+day+'" data-meal="'+meal+'" onchange="cuisine.adults(this.dataset.day,this.dataset.meal,this.value)"><button class="btn" data-day="'+day+'" data-meal="'+meal+'" data-value="'+(p.adults+1)+'" onclick="cuisine.adults(this.dataset.day,this.dataset.meal,this.dataset.value)">+</button><span class="tag">'+(180+300*p.adults)+' g</span></div>'+(r?'<details><summary>Préparation</summary><p>'+e(details()[r.id]?.steps||r.steps)+'</p><p>'+e(details()[r.id]?.text||r.ingredients)+'</p></details>':"")+(n.pending?'<p class="ci-alert">Vérifie les ingrédients dans Recettes pour calculer les achats.</p>':"")+(p.cooked?'<p class="ci-good">✓ Cuisinée — ingrédients déduits</p>':'<button class="btn primary" '+(!r||n.pending?"disabled":"")+' data-day="'+day+'" data-meal="'+meal+'" onclick="cuisine.cook(this.dataset.day,this.dataset.meal)">🍳 Cuisinée</button>')+'</div>'}).join("")+'</section>').join("")+'</div>'}
function bought(item,manualId){const key=slug(item.name),s=stock()[key];if(s&&group(s.unit)!==group(item.unit))return alert("Unité incompatible avec le stock.");if(!confirm("Acheté : "+fmt(item.qty)+" "+item.unit+" "+item.name+" ?"))return;if(s)s.qty=Number((s.qty+unbase(base(item.qty,item.unit),s.unit)).toFixed(3));else stock()[key]={name:item.name,qty:item.qty,unit:item.unit,min:0,location:"Armoire",expiry:""};if(manualId)S.cuisineManual=manual().filter(x=>x.id!==manualId);save();render()}
function courses(){const sh=shop(),extra=manual();return '<h2>🛒 Courses calculées</h2><p class="muted">Besoins des menus des 14 prochains jours + seuil minimum − stock disponible.</p><section class="card"><h3>À acheter ('+sh.out.length+')</h3>'+(sh.out.length?sh.out.map((x,i)=>'<div class="ci-item"><strong>'+e(x.name)+'</strong> • '+fmt(x.qty)+' '+e(x.unit)+'<p class="muted">'+e(x.reason)+'</p><button class="btn primary" onclick="cuisine.buyAuto('+i+')">✓ Acheté</button></div>').join(""):'<p class="ci-good">Aucun manque calculable.</p>')+'</section>'+(sh.pending.length?'<section class="card ci-red"><h3>⚠️ Calcul partiel</h3><p>Les ingrédients de '+sh.pending.length+' recettes ne sont pas encore reliés au stock :</p><p class="muted">'+sh.pending.map(e).join("<br>")+'</p></section>':"")+'<section class="card"><h3>Autres articles</h3><input id="cmName" class="input" placeholder="Nom de l’article"><div class="row"><input id="cmQty" class="input" style="max-width:110px" type="number" min="0.001" step="any" placeholder="Quantité"><select id="cmUnit" class="select">'+htmlSel(U,"g")+'</select><button class="btn" onclick="cuisine.addManual()">Ajouter</button></div>'+extra.map((x,i)=>'<div class="ci-item"><strong>'+e(x.name)+'</strong> • '+fmt(x.qty)+' '+e(x.unit)+'<p><button class="btn primary" onclick="cuisine.buyManual('+i+')">✓ Acheté</button> <button class="btn" onclick="cuisine.removeManual('+i+')">Retirer</button></p></div>').join("")+'</section>'}
function options(){return '<h2>💾 Copie de sauvegarde</h2><section class="card"><p>Les données restent sur ce téléphone. Elles ne sont pas partagées. Vider les données du navigateur les supprime.</p><button class="btn primary" onclick="exportData()">Exporter une copie</button> <label class="btn">Importer<input type="file" accept=".json,application/json" style="display:none" onchange="importData(this)"></label><p class="muted">Après la première saisie, ferme puis rouvre l’application pour vérifier sa conservation.</p></section><section class="card"><h3>Le circuit</h3><p>1. Stocks : quantité, unité, emplacement, seuil, péremption.<br>2. Recettes : ingrédients en lignes et préparation.<br>3. Menus : 14 prochains jours.<br>4. Courses : calcul des manques.<br>5. Acheté : ajoute au stock.<br>6. Cuisinée : déduit les ingrédients.</p><p class="ci-alert">Important : les anciennes recettes ne contiennent pas toutes les masses crues. Le prélèvement automatique attend leur validation dans l’onglet Recettes.</p></section>'}
function reNav(){q("#nav").innerHTML=[["menu","📅 Menus"],["stocks","📦 Stocks"],["recettes","📖 Recettes"],["courses","🛒 Courses"],["suivi","🔥 Calories"],["options","💾 Copie"]].map(x=>'<button class="'+(state.tab===x[0]?"on":"")+'" data-tab="'+x[0]+'" onclick="setTab(this.dataset.tab)">'+x[1]+'</button>').join("")}
function reRender(){reNav();q("#root").innerHTML=({menu:menus,stocks:inventory,recettes:recipes,courses:courses,suivi:renderTracking,options:options})[state.tab]()}
window.cuisine={
scan(){beginBarcodeScan()},lookupBarcode(code){return lookupBarcode(code)},
filter(x){cat=x;render()},search(x){search=x;let div=q("#ciList");if(div){let pos=q("#ciSearch").selectionStart;reRender();q("#ciSearch").focus();q("#ciSearch").setSelectionRange(pos,pos)}},
store(){const name=q("#ciName").value.trim(),qty=Number(q("#ciQty").value),min=Number(q("#ciMin").value),unit=q("#ciUnit").value,code=(q("#ciBarcode")?.value||"").replace(/\D/g,"");if(!name||!Number.isFinite(qty)||qty<0||!Number.isFinite(min)||min<0)return alert("Nom et quantités invalides.");const previous=stock()[slug(name)],add=!!q("#ciAddToStock")?.checked&&!!previous&&group(previous.unit)===group(unit);const finalQty=add?Number((qty+unbase(base(previous.qty,previous.unit),unit)).toFixed(3)):qty;stock()[slug(name)]={name,qty:finalQty,unit,min,location:q("#ciLoc").value,expiry:q("#ciExp").value,code};save();render()},
editStock(key){const s=stock()[key];if(!s)return;q("#ciName").value=s.name;q("#ciQty").value=s.qty;q("#ciUnit").value=s.unit;q("#ciMin").value=s.min;q("#ciLoc").value=s.location;q("#ciExp").value=s.expiry||"";q("#ciBarcode").value=s.code||"";q("#ciAddToStock").checked=false;q("#ciName").scrollIntoView({behavior:"smooth"})},
newRecipe(){editor=0;render()},openRecipe(id){editor=Number(id);render();q("#ciEdit")?.scrollIntoView({behavior:"smooth"})},closeRecipe(){editor=null;render()},
storeRecipe(){const name=q("#crName").value.trim(),text=q("#crLines").value.trim(),steps=q("#crSteps").value.trim();if(!name||!text)return alert("Nom et ingrédients obligatoires.");const tmp=text.split(/\r?\n/).filter(Boolean).map(s=>s.trim().match(/^(\d+(?:[,.]\d+)?)\s*(kg|g|ml|l|pièces?|pcs?|unités?)?\s+(.+)$/i));if(tmp.some(x=>!x))return alert("Une ligne est invalide. Ex. 200 g farine.");const unknown=tmp.map(x=>x[3].trim()).filter(name=>!stock()[slug(name)]);if(unknown.length)return alert("Ajouter d’abord ces produits dans Stocks : "+unknown.join(", "));if(!editor){editor=Math.max(96,...custom().map(x=>x.id))+1;custom().push({id:editor,name,ingredients:text,steps,protein:0,cost:0,custom:true})}else if(get(editor)?.custom){Object.assign(get(editor),{name,ingredients:text,steps})}details()[editor]={text,steps,checked:true};editor=null;save();render()},
changeMenu(day,meal,id){setplan(day,meal,"recipe",id)},adults(day,meal,n){setplan(day,meal,"adults",n)},
cook(day,meal){const p=plan(day,meal),a=needs(day,meal);if(!p.recipe||p.cooked||a.pending)return;const totals=aggregate(a.items),notEnough=totals.filter(t=>{const s=stock()[slug(t.name)];return !s||group(s.unit)!==t.type||base(s.qty,s.unit)+0.00001<t.total});if(notEnough.length)return alert("Stock insuffisant : "+notEnough.map(x=>x.name).join(", "));if(!confirm("Cuisinée ? Les ingrédients seront déduits du stock."))return;for(const t of totals){let s=stock()[slug(t.name)];s.qty=Math.max(0,Number((s.qty-unbase(t.total,s.unit)).toFixed(3)))}setplan(day,meal,"cooked",true)},
buyAuto(i){bought(shop().out[i])},buyManual(i){const x=manual()[i];if(x)bought(x,x.id)},addManual(){const name=q("#cmName").value.trim(),qty=Number(q("#cmQty").value);if(!name||!Number.isFinite(qty)||qty<=0)return alert("Article et quantité obligatoires.");manual().push({id:Date.now()+"-"+Math.random(),name,qty,unit:q("#cmUnit").value});save();render()},removeManual(i){S.cuisineManual=manual().filter((x,j)=>i!==j);save();render()}
};

/* Barcode scan (camera) and Open Food Facts product lookup.
   No personal inventory is sent: only the scanned code goes to Open Food Facts. */
let barcodeSession=null;
function barcodeValid(raw){const code=String(raw||"").replace(/[^0-9]/g,"");return code.length>=6&&code.length<=18?code:""}
function barcodeMessage(message){const el=document.getElementById("ciScanStatus");if(el)el.textContent=message}
function barcodeWeight(quantity){
  const s=String(quantity||"").toLowerCase().replace(/,/g,".");
  let m=s.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);
  let num,unit;
  if(m){num=Number(m[1])*Number(m[2]);unit=m[3]}
  else {m=s.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);if(!m)return null;num=Number(m[1]);unit=m[2]}
  if(!Number.isFinite(num)||num<=0)return null;
  if(unit==="l")unit="L";
  return {qty:Number(num.toFixed(3)),unit};
}
function scanClose(){
 const ses=barcodeSession;
 if(!ses)return;
 ses.closed=true;barcodeSession=null;
 if(ses.stream){for(const tr of ses.stream.getTracks())tr.stop()}
 if(ses.reader){try{ses.reader.stop().catch(()=>{}).finally(()=>ses.reader.clear().catch(()=>{}))}catch(e){}}
 const modal=document.getElementById("barcodeModal");if(modal)modal.remove();
}
function scanInfo(t){const el=document.getElementById("barcodeInfo");if(el)el.textContent=t}
function scanModal(){
 scanClose();
 const div=document.createElement("div");
 div.id="barcodeModal";
 div.setAttribute("role","dialog");
 div.setAttribute("aria-label","Scanner le code-barres d'un produit");
 div.style.cssText="position:fixed;inset:0;z-index:1000;background:#0c1a17eb;display:flex;align-items:center;justify-content:center;padding:12px";
 div.innerHTML='<section style="background:white;color:#16372c;padding:18px;border-radius:20px;max-width:480px;width:100%;max-height:92vh;overflow:auto"><div style="display:flex;align-items:center;justify-content:space-between"><strong>📷 Scanner le code-barres</strong><button class="btn" type="button" id="barcodeClose">Fermer ✕</button></div><p class="muted">Autorise la caméra. Place les barres horizontales au centre de l’image, avec une bonne lumière.</p><video id="barcodeVideo" playsinline muted autoplay style="display:none;width:100%;max-height:260px;object-fit:cover;border-radius:12px;background:#142b22"></video><div id="barcodeReader" style="width:100%;max-height:300px;overflow:auto"></div><p id="barcodeInfo" class="muted" role="status">Ouverture du lecteur…</p><label>Ou saisir le code manuellement<input id="barcodeNumber" class="input" inputmode="numeric" autocomplete="off" placeholder="Ex. 3017620422003"></label><button class="btn primary" type="button" id="barcodeSubmit">Rechercher ce code</button></section>';
 document.body.appendChild(div);
 div.querySelector("#barcodeClose").addEventListener("click",scanClose);
 div.querySelector("#barcodeSubmit").addEventListener("click",()=>lookupBarcode(div.querySelector("#barcodeNumber").value));
 return div;
}
function scanDetected(code){
 const value=barcodeValid(code);
 if(!value||!barcodeSession||barcodeSession.closed)return;
 scanClose();
 lookupBarcode(value);
}
async function scriptHtml5Qrcode(){
 if(window.Html5Qrcode)return true;
 return new Promise(resolve=>{
   const script=document.createElement("script");
   script.src="https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js";
   script.async=true;
   script.onload=()=>resolve(!!window.Html5Qrcode);
   script.onerror=()=>resolve(false);
   document.head.appendChild(script);
 });
}
async function scanWithFallback(ses){
 if(ses.closed)return;
 scanInfo("Chargement du lecteur compatible Android…");
 const loaded=await scriptHtml5Qrcode();
 if(ses.closed)return;
 if(!loaded){
   scanInfo("Caméra non disponible automatiquement. Saisis les chiffres du code-barres ci-dessous.");
   return;
 }
 try{
   const video=document.getElementById("barcodeVideo");if(video)video.style.display="none";
   const scanner=new window.Html5Qrcode("barcodeReader",{verbose:false});
   ses.reader=scanner;
   await scanner.start({facingMode:"environment"},{fps:8,aspectRatio:1.777},value=>scanDetected(value),()=>{});
   if(ses.closed){try{await scanner.stop()}catch(e){}}
   else scanInfo("Caméra active : vise le code-barres.");
 }catch(e){scanInfo("Impossible d'utiliser la caméra. Saisis le code-barres manuellement.")}
}
async function beginBarcodeScan(){
 if(!navigator.mediaDevices?.getUserMedia||!window.isSecureContext){
   const el=scanModal();scanInfo("Le scan demande Chrome en HTTPS. Saisis le code-barres manuellement.");
   barcodeSession={closed:false,stream:null,reader:null};return;
 }
 scanModal();
 const ses={closed:false,stream:null,reader:null};
 barcodeSession=ses;
 let detector;
 try{
   if(typeof BarcodeDetector!=="undefined"){
     const supported=typeof BarcodeDetector.getSupportedFormats==="function"?await BarcodeDetector.getSupportedFormats():["ean_13","ean_8","upc_a","upc_e","code_128"];
     const wanted=["ean_13","ean_8","upc_a","upc_e","code_128"].filter(x=>supported.includes(x));
     if(wanted.length)detector=new BarcodeDetector({formats:wanted});
   }
 }catch(e){detector=null}
 if(ses.closed)return;
 if(!detector)return scanWithFallback(ses);
 try{
   ses.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
   if(ses.closed){ses.stream.getTracks().forEach(x=>x.stop());return}
   const video=document.getElementById("barcodeVideo");
   if(!video){scanClose();return}
   video.style.display="block";video.srcObject=ses.stream;
   await video.play();
   scanInfo("Caméra active : place le code-barres au centre.");
   const loop=async()=>{
     if(ses.closed||barcodeSession!==ses)return;
     try{
       const found=await detector.detect(video);
       const code=found?.find(x=>barcodeValid(x.rawValue))?.rawValue;
       if(code){scanDetected(code);return}
     }catch(e){if(ses.stream){ses.stream.getTracks().forEach(x=>x.stop());ses.stream=null}return scanWithFallback(ses)}
     if(!ses.closed)setTimeout(loop,180);
   };
   loop();
 }catch(e){
   if(ses.stream){ses.stream.getTracks().forEach(x=>x.stop());ses.stream=null}
   if(!ses.closed)scanWithFallback(ses);
 }
}
async function lookupBarcode(raw){
 const code=barcodeValid(raw);
 if(!code){scanInfo("Code invalide : saisis entre 6 et 18 chiffres.");barcodeMessage("Code-barres invalide.");return}
 scanClose();
 if(state.tab!=="stocks"){state.tab="stocks";render()}
 const field=document.getElementById("ciBarcode");
 if(field)field.value=code;
 barcodeMessage("Recherche du produit "+code+"…");
 try{
   const response=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(code)+".json?fields=code,product_name,product_name_fr,brands,quantity",{headers:{Accept:"application/json"}});
   if(!response.ok)throw Error("Réponse "+response.status);
   const data=await response.json();
   if(Number(data.status)!==1||!data.product){
     barcodeMessage("Produit non répertorié dans Open Food Facts. Code enregistré : complète le nom et la quantité.");
     return;
   }
   const p=data.product;
   const name=String(p.product_name_fr||p.product_name||"").trim();
   const brand=String(p.brands||"").split(",")[0].trim();
   if(name){
     const fullName=brand&&!name.toLowerCase().includes(brand.toLowerCase())?name+" — "+brand:name;
     const input=document.getElementById("ciName");if(input)input.value=fullName;
   }
   const w=barcodeWeight(p.quantity);
   if(w){
     const u=document.getElementById("ciUnit"),n=document.getElementById("ciQty");
     if(u)u.value=w.unit;
     if(n)n.value=w.qty;
   }
   const already=stock()[slug(document.getElementById("ciName")?.value||"")];
   const loc=document.getElementById("ciLoc"),min=document.getElementById("ciMin"),expire=document.getElementById("ciExp");
   if(already){
     if(loc)loc.value=already.location;
     if(min)min.value=already.min;
     if(expire)expire.value=already.expiry||"";
   }
   const add=document.getElementById("ciAddToStock");if(add)add.checked=true;
   barcodeMessage("Produit trouvé : "+(name||"nom à compléter")+". "+(w?"Quantité du paquet proposée : "+w.qty+" "+w.unit+". ":"Quantité à saisir. ")+"Vérifie les champs puis appuie sur Enregistrer.");
   document.getElementById("ciName")?.scrollIntoView({behavior:"smooth",block:"center"});
 }catch(e){
   barcodeMessage("Recherche en ligne indisponible. Le code est conservé ; renseigne le nom et la quantité manuellement.");
 }
}

nav=reNav;render=reRender;openRecipe=id=>{editor=Number(id);setTab("recettes")};render();
})();
