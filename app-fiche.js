/* Fiche produit : tailles et prix, historique, comparateur, partage et
   retours en stock. Chargé avant app.js ; `window.sizePrice` y est
   exposé parce que veille.js le lit sur la page. */
/* Bloc de tailles : les pointures épuisées restent visibles, sans prix inventé,
   et peuvent être surveillées pour un retour en stock. */
function szListHtml(x){
var uSizes=allSizes(x);
if(!uSizes.length)return "";
var spm=sizePriceMap(x),off={};
epuisees(x).forEach(function(t){off[t]=1});
var items=uSizes.map(function(t){
var pv=spm[t],isOff=!pv&&off[t];
return '<button type="button" class="sz-item'+(pickedSize===t?" on":"")+(isOff?" off":"")+'" data-sz="'+esc(t)+'" aria-pressed="'+(pickedSize===t)+'">'+esc(t)+(isOff?'<em>épuisée</em>':(pv?'<em>'+esc(f(pv))+'</em>':''))+'</button>';
}).join("");
var note=Object.keys(off).length?'<div class="sz-off-note">Touchez une taille épuisée pour être prévenu de son retour.</div>':"";
return '<div class="lbl">Tailles &amp; prix</div><div class="sz-list">'+items+'</div>'+note;
}
function szBlockHtml(x){
if(!allSizes(x).length)return '<div id="szWrap"></div>';
return '<div id="szWrap">'+szListHtml(x)+'</div>';
}
function renderSheetSizes(){
var x=M[cur]||FAV[cur];
var wrap=$("szWrap");
if(!x||!wrap)return;
wrap.innerHTML=szListHtml(x);
renderPickedSizePrice();
}
function setHash(l,t){
try{
var url=location.pathname+location.search+(l?("#p="+encodeURIComponent(l)+(t?"&t="+encodeURIComponent(t):"")):"");
history.replaceState(history.state||{o:1},"",url);
}catch(e){}
}
function deepLink(l,t){
return location.origin+location.pathname+"#p="+encodeURIComponent(l)+(t?"&t="+encodeURIComponent(t):"");
}
function openFromHash(){
var h=location.hash||"";
if(h.indexOf("#p=")!==0)return false;
var rest=h.slice(3),t="";
var i=rest.indexOf("&t=");
if(i>=0){t=decodeURIComponent(rest.slice(i+3));rest=rest.slice(0,i)}
var lien=decodeURIComponent(rest);
if(!M[lien])return false;
/* Lien direct : la fiche s'ouvre sur une entrée d'historique neuve, calquée
   sur le reste du site. Sans cela, la fermeture revenait sur l'URL #p=… et
   rouvrait aussitôt la fiche. */
if(!sheetOpen()){
try{history.replaceState(history.state||{o:1},"",location.pathname+location.search)}catch(e){}
}
openSheet(lien);
if(t){pickedSize=t;renderPickedSizePrice();setHash(lien,t)}
return true;
}
function histStats(x){
var h=HIST[x.lien];
if(!h||!h.h||!h.h.length)return null;
var pts=[];
h.h.slice(-12).forEach(function(p){if(p&&typeof p[1]==="number"&&p[1]>0)pts.push(p)});
if(!pts.length)return null;
var min=pts[0][1],minD=pts[0][0],max=pts[0][1];
pts.forEach(function(p){if(p[1]<min){min=p[1];minD=p[0]}if(p[1]>max)max=p[1]});
return {min:min,minD:minD,max:max,pts:pts,n:pts.length};
}
function sparkline(pts){
if(pts.length<2)return "";
var vals=pts.map(function(p){return p[1]});
var mn=Math.min.apply(null,vals),mx=Math.max.apply(null,vals);
var W=280,H=44,step=W/(pts.length-1);
var d=pts.map(function(p,i){var y=mx===mn?H/2:H-((p[1]-mn)/(mx-mn))*(H-8)-4;return (i?"L":"M")+Math.round(i*step)+" "+Math.round(y)}).join(" ");
return '<svg class="spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="none" stroke="#2C4A8F" stroke-width="1.5"/></svg>';
}
function renderHistBlock(x){
var el=$("histWrap");
if(!el||!x)return;
var s=histStats(x);
if(!s){el.innerHTML="";return}
var h='<div class="lbl">Historique</div><div class="hist-line">Plus bas vu : <b>'+f(s.min)+'</b> le '+fdate(s.minD)+'</div>'+sparkline(s.pts);
var real=s.max>0?Math.round((1-x.prix/s.max)*100):0;
if(s.n>=2&&real<x.remise-10)h+='<div class="hist-warn">Remise réelle sur les prix observés : <b>−'+real+' %</b> (affichée : −'+x.remise+' %)</div>';
if(x.ancien_prix&&s.max&&x.ancien_prix<=s.max*1.02)h+='<div class="hist-warn">Prix barré peu crédible : déjà vu à '+f(s.max)+'</div>';
el.innerHTML=h;
drawSpark();
}
function renderPickedSizePrice(){
var x=M[cur]||FAV[cur];
var box=$("szPickBox");
Array.prototype.forEach.call(document.querySelectorAll("#shBody .sz-item"),function(el){
el.classList.toggle("on",el.getAttribute("data-sz")===pickedSize);
});
if(!box)return;
if(!x||!pickedSize){box.style.display="none";box.innerHTML="";return}
var list=sizeOfferList(x)[pickedSize]||[];
box.style.display="";
if(!list.length){
if(epuisees(x).indexOf(pickedSize)<0){
box.innerHTML="Taille <b>"+esc(pickedSize)+"</b> · Prix site : <b>"+esc(priceRangeLabel(x))+"</b>";
}else{
var r=retours(),w=!!(r[cur]&&r[cur][pickedSize]);
box.innerHTML='<div class="sz-offer-h">Taille '+esc(pickedSize)+'</div>'+
'<div class="sz-offer"><span>Épuisée sur ce site</span><b>—</b></div>'+
'<div class="retour-row"><button type="button" class="fbtn'+(w?" on":"")+'" data-ret="'+esc(pickedSize)+'">'+(w?"Alerte de retour en place ✓":"Me prévenir si elle revient")+'</button></div>';
}
renderCmp();
return;
}
var etats={};
list.forEach(function(o){etats[o.etat||""]=1});
var multi=Object.keys(etats).length>1;
box.innerHTML='<div class="sz-offer-h">Taille '+esc(pickedSize)+'</div>'+list.map(function(o){
return '<div class="sz-offer">'+(multi?'<span>'+esc(o.etat||"Prix site")+'</span>':'')+'<b>'+f(o.prix)+'</b>'+(o.ancien?'<s>'+f(o.ancien)+'</s>':'')+'</div>';
}).join("");
renderCmp();
}

/* --- Prix de la taille, visites, retours en stock, focus -------------- */
/* Prix retenu par les filtres et le tri : celui de la seule taille choisie,
   sinon le plus bas de l'article. */
function pxOf(x){
var ks=Object.keys(SZ);
if(ks.length===1){
var v=sizePriceMap(x)[ks[0]];
if(v>0)return v;
}
return shoePriceBounds(x).min;
}
function median(vals){
var a=vals.filter(function(v){return v>0}).sort(function(p,q){return p-q});
if(!a.length)return null;
var m=Math.floor(a.length/2);
return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
/* Pointures connues mais indisponibles, publiées par l'index des tailles. */
function epuisees(x){
var e=IDX[x.lien];
return (e&&Array.isArray(e.e))?e.e:[];
}
function sizePrice(l,s){
var e=IDX[l];
return (e&&e.p&&e.p[s]>0)?e.p[s]:0;
}
window.sizePrice=sizePrice;
function retours(){
var r=ls("retours");
return (r&&typeof r==="object")?r:{};
}
function toggleRetour(x,size){
var r=retours();
r[x.lien]=r[x.lien]||{};
if(r[x.lien][size])delete r[x.lien][size];
else r[x.lien][size]={nom:x.nom,taille:size};
if(!Object.keys(r[x.lien]).length)delete r[x.lien];
ls("retours",r);
try{
if(window.Veille&&Veille.demander&&"Notification" in window&&Notification.permission==="default")Veille.demander();
}catch(e){}
}
/* Baisses depuis la dernière visite : une photo des prix est gardée d'une
   visite à l'autre, ce qui montre ce qui a réellement baissé depuis, sans
   dépendre de la granularité quotidienne de l'historique. */
function chargerVisite(){
PRIX_VISITE=ls("prix_visite");
VISITE_T=+ls("visite")||0;
}
function noterVisite(){
var snap={};
D.forEach(function(x){snap[x.lien]=Math.round(x.prix*100)});
ls("prix_visite",snap);
ls("visite",Date.now());
}
function calcBaisses(){
BAISSES={};
if(!PRIX_VISITE||typeof PRIX_VISITE!=="object")return;
D.forEach(function(x){
var old=PRIX_VISITE[x.lien];
if(!(old>0))return;
var avant=old/100;
if(x.prix<avant-0.5)BAISSES[x.lien]={avant:avant,ecart:avant-x.prix};
});
VISITE_T=+ls("visite")||VISITE_T;
}
/* Focus rendu à l'élément qui a ouvert une couche, et piégé dedans tant
   qu'elle est ouverte : au clavier, on ne sort plus de la fiche par erreur. */
var FOCUS_BACK=null;
function rememberFocus(){FOCUS_BACK=document.activeElement}
function restoreFocus(){
var el=FOCUS_BACK;FOCUS_BACK=null;
if(el&&el.focus&&document.contains(el)){try{el.focus({preventScroll:true})}catch(e){}}
}
function trapFocus(e,root){
if(e.key!=="Tab"||!root)return;
var all=root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
var list=[];
Array.prototype.forEach.call(all,function(el){if(el.offsetParent!==null||el===document.activeElement)list.push(el)});
if(!list.length)return;
var first=list[0],last=list[list.length-1];
if(e.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))){e.preventDefault();last.focus()}
else if(!e.shiftKey&&(document.activeElement===last||!root.contains(document.activeElement))){e.preventDefault();first.focus()}
}
/* --- Comparateur : la même paire, vue chez les autres boutiques -------- */
function cmpBlockHtml(x){
if(!M[x.lien]||!x._alt||!x._alt.length)return "";
var list=x._alt.slice().sort(function(a,b){return shoePriceBounds(a).min-shoePriceBounds(b).min});
var best=shoePriceBounds(list[0]).min;
var own=x.prix;
var med=median(list.map(function(y){return shoePriceBounds(y).min}));
var line='<div class="cmp-line">'+list.length+(list.length>1?" autres boutiques":" autre boutique")+
(best<own-0.01?" · dès "+f(best)+", soit "+f(own-best)+" de moins":" · aucun meilleur prix ce jour")+'</div>';
/* Le prix barré se juge sur les prix réellement pratiqués ailleurs. */
if(med&&x.ancien_prix>med*1.05){
line+='<div class="cmp-med">Prix médian ailleurs : '+f(med)+' · le prix barré ('+f(x.ancien_prix)+') est '+Math.round((x.ancien_prix/med-1)*100)+' % au-dessus</div>';
}
var rows=list.map(function(y){
var b=shoePriceBounds(y);
var szP=null;
if(pickedSize){
var offer=(sizeOfferList(y)||{})[pickedSize];
if(offer&&offer.length)szP=offer[0].prix;
}
var isBest=best<own-0.01&&Math.abs(b.min-best)<0.01;
return '<a class="altl'+(isBest?" is-best":"")+'" href="'+esc(y.lien)+'" target="_blank" rel="noopener"><span>'+esc(y.boutique)+
(szP!=null?'<i class="cmp-sz">'+esc(pickedSize)+" : "+f(szP)+'</i>':"")+
(isBest?'<i class="cmp-tag">meilleur prix</i>':"")+'</span><b>'+f(b.min)+(b.max>b.min+0.01?'<em> – '+f(b.max)+'</em>':"")+'</b></a>';
}).join("");
return '<div id="cmpWrap"><div class="lbl">Ailleurs</div>'+line+rows+'</div>';
}
function renderCmp(){
var wrap=$("cmpWrap");
var x=cur?(M[cur]||FAV[cur]):null;
if(!wrap||!x)return;
wrap.outerHTML=cmpBlockHtml(x);
}

/* --- Plus bas depuis le début du suivi, d'après notre propre historique -- */
/* L'ancienneté affichée est celle des relevés réellement collectés : 5 jours
   aujourd'hui, davantage plus tard. Aucun badge ne parle de 90 jours. */
function basSuivi(l){
var h=HIST[l];
if(!h||!h.h||!h.h.length)return null;
/* Moins de trois relevés : le « plus bas » ne veut rien dire, on se tait. */
if(h.h.length<3)return null;
var min=null,first=null;
/* « d » est la date de première observation, conservée même quand les points
   les plus anciens ont été élagués : l'ancienneté affichée reste vraie. */
if(h.d){var t0=new Date(h.d+"T00:00:00Z").getTime();if(!isNaN(t0))first=t0}
h.h.forEach(function(p){
if(!p||typeof p[1]!=="number"||!(p[1]>0))return;
var t=new Date(p[0]+"T00:00:00Z").getTime();
if(isNaN(t))return;
if(first===null||t<first)first=t;
if(min===null||p[1]<min)min=p[1];
});
if(first===null||!(min>0))return null;
return {min:min,days:Math.max(1,Math.ceil((Date.now()-first)/86400000))};
}
function annotateBasSuivi(){
if(!Object.keys(HIST).length)return;
var cards=document.querySelectorAll("#g .card[data-l]");
Array.prototype.forEach.call(cards,function(c){
var el=c.querySelector(".tag-low");
if(!el)return;
var l=c.getAttribute("data-l"),x=M[l];
if(!x||x.gone){el.hidden=true;return}
var lo=basSuivi(l);
if(lo===null||!(lo.min>0)){el.hidden=true;return}
if(x.prix<=lo.min+0.01){
var t="PLUS BAS · "+lo.days+" J";
if(el.textContent!==t)el.textContent=t;
el.className="tag tb tag-low";
el.hidden=false;
}else{
var t2="MIN "+lo.days+" J · "+f(lo.min);
if(el.textContent!==t2)el.textContent=t2;
el.className="tag tg tag-low";
el.hidden=false;
}
});
}
/* --- Sélection de la semaine : au plus bas depuis le début du suivi ---- */
function renderSelection(){
var box=$("selBlock");
if(!box)return;
if(!Object.keys(HIST).length)return;
if(actives().length||$("tri").value!=="remise"){box.hidden=true;box.innerHTML="";return}
var cand=[];
D.forEach(function(x){
var h=HIST[x.lien];
if(!h||!h.h||h.h.length<3)return;
var vals=h.h.map(function(p){return p[1]}).filter(function(v){return v>0});
if(vals.length<3)return;
var mn=Math.min.apply(null,vals);
if(!(mn>0))return;
if(x.prix>mn*1.02)return;
cand.push({x:x,low:mn});
});
cand.sort(function(a,b){return (b.x.remise||0)-(a.x.remise||0)});
cand=cand.slice(0,5);
if(cand.length<3){box.hidden=true;box.innerHTML="";return}
box.hidden=false;
box.innerHTML='<div class="sel-h"><span class="lbl">La sélection de la semaine</span><span class="sel-n">au plus bas depuis le début du suivi</span></div>'+cand.map(function(c){
var x=c.x;
return '<button type="button" class="sel-item" data-l="'+esc(x.lien)+'">'+
(x.image?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+esc(thumb(x.image,120))+'">':'')+
'<span class="sel-in"><b>'+esc(x.nom)+'</b><em>'+esc(x.marque)+' · '+esc(x.boutique)+'</em></span>'+
'<span class="sel-p"><b>'+f(x.prix)+'</b><em>−'+x.remise+' % · au plus bas</em></span></button>';
}).join("");
}
function logVide(q){
q=String(q||"").toLowerCase().trim();
if(!q)return;
var v=ls("vides")||[];
if(v.indexOf(q)>=0)return;
v.unshift(q);
ls("vides",v.slice(0,40));
}

/* --- Favoris partageables --------------------------------------------- */
function favsShareURL(){
var ks=Object.keys(FAV);
if(!ks.length)return "";
var b="";
try{b=btoa(unescape(encodeURIComponent(ks.join("\n"))))}catch(e){return ""}
b=b.replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
return location.origin+location.pathname+"#f="+b;
}
function shareFavs(){
var url=favsShareURL();
if(!url){alert("Aucun favori à partager pour le moment.");return}
var n=Object.keys(FAV).length;
var txt=n+" favori"+(n>1?"s":"")+" streetwear repéré"+(n>1?"s":"")+" sur PROMOS.";
if(navigator.share){
navigator.share({title:"PROMOS.",text:txt,url:url}).catch(function(){});
}else if(navigator.clipboard){
navigator.clipboard.writeText(txt+"\n"+url).then(function(){
var el=$("cFav");
if(el){var old=el.textContent;el.textContent="lien copié ✓";setTimeout(function(){el.textContent=old},1600)}
}).catch(function(){});
}
}
function importSharedFavs(){
var h=location.hash||"";
if(h.indexOf("#f=")!==0)return false;
var s=h.slice(3).replace(/-/g,"+").replace(/_/g,"/");
var txt="";
try{txt=decodeURIComponent(escape(atob(s)))}catch(e){return false}
var links=txt.split(/[\n,]+/).filter(function(l){return /^https?:\/\//.test(l)});
if(!links.length)return false;
try{history.replaceState(history.state||{o:1},"",location.pathname+location.search)}catch(e){}
var known=links.filter(function(l){return !!M[l]}).length;
var nb=$("newsBubble");
if(!nb)return false;
nb.style.display="flex";
nb.innerHTML='<div><b>'+links.length+'</b> favori'+(links.length>1?"s":"")+' partagé'+(links.length>1?"s":"")+(known<links.length?" · "+known+" encore en promo":"")+'</div><div class="news-bubble-actions"><button type="button" class="nb-btn" id="nbImp">Importer</button><button type="button" class="nb-btn" id="nbSkip">Ignorer</button></div>';
var imp=$("nbImp"),skip=$("nbSkip");
if(imp)imp.addEventListener("click",function(){
links.forEach(function(l){if(M[l]&&!FAV[l])FAV[l]=Object.assign({},M[l])});
ls("fav",FAV);favCount();
if(onlyFav)draw(true);
else{syncFavs();updNewsAndFavBubble()}
});
if(skip)skip.addEventListener("click",function(){updNewsAndFavBubble()});
return true;
}

function openSheet(l){
var x=M[l]||FAV[l];
if(!x)return;
cur=l;
pickedSize="";
noterVu(l);
var szHtml=szBlockHtml(x)+'<div id="szPickBox" class="sz-pick-price" style="display:none"></div>';
var alt=cmpBlockHtml(x);
var seuil=window.Veille?Veille.ficheHtml(x):"";
var small=thumb(x.image),big=thumb(x.image,700);
var sg=sigOf(x);
var idHtml=sg?'<div class="sh-id">'+(sg.y?"Depuis "+sg.y+" · ":"")+esc(sg.t)+'</div>':"";
var img=x.image?'<img class="sh-img" id="shImg" referrerpolicy="no-referrer" src="'+esc(small)+'" alt="" onerror="this.style.visibility=\'hidden\'">':"";
$("shBody").innerHTML=img+'<div class="b">'+esc(x.marque)+' · '+esc(x.boutique)+'</div><div class="sh-t">'+esc(x.nom)+'</div>'+idHtml+'<div><span class="now big">'+priceRangeLabel(x)+'</span><span class="old">'+f(x.ancien_prix)+'</span><span class="pct2">−'+x.remise+' %</span></div><div class="deal-signal">'+dealSignal(x)+'</div>'+motBlockHtml(x)+szHtml+'<div id="histWrap" class="hist"></div>'+alt+storyBlockHtml(x)+suggestHtml(x)+'<div class="sh-act"><a class="go" href="'+esc(x.lien)+'" target="_blank" rel="noopener">Voir l’offre ↗</a><button class="fbtn" id="shFav" aria-label="Favori">'+(FAV[l]?"♥":"♡")+'</button><button class="fbtn" id="shWatch" aria-label="Surveiller">'+(WATCH[l]?"★":"☆")+'</button><button class="fbtn" id="shShare">Partager</button></div>'+seuil;
$("shBody").scrollTop=0;
showSheet("Fiche produit");
setHash(l,"");
paintMot(l);
loadHistory().then(function(){if(cur===l)renderHistBlock(M[l]||FAV[l])});
if(!DETAIL_LOADED)loadSizeDetail().then(function(){if(cur===l)renderSheetSizes()});
if(x.image&&big&&big!==small){
var im=new Image();
im.referrerPolicy="no-referrer";
im.onload=function(){var el=$("shImg");if(el&&cur===l)el.src=big};
im.src=big;
}
}

function hideSheet(){
$("sheet").className="";
document.body.style.overflow="";
cur=null;pickedSize="";
setHash(null);
if(onlyFav){var y=window.scrollY;draw(true);window.scrollTo(0,y)}
else syncFavs();
if(typeof renderPourVous==="function")renderPourVous();
restoreFocus();
}
function closeSheet(){
hideSheet();
popO();
}
function shareCur(){
var x=M[cur]||FAV[cur];
if(!x)return;
var txt=x.nom+" — "+priceRangeLabel(x)+" (−"+x.remise+" %) chez "+x.boutique;
var url=deepLink(cur,pickedSize);
if(navigator.share){
navigator.share({title:x.nom,text:txt,url:url}).catch(function(){});
}else if(navigator.clipboard){
navigator.clipboard.writeText(txt+"\n"+url).then(function(){var b=$("shShare");if(b)b.textContent="Copié ✓"}).catch(function(){});
}
}
