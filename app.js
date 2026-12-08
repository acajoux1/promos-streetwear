/* État, filtres, recherche, filtres actifs et démarrage de l'interface.
   `app-accueil.js` et `app-fiche.js` sont chargés avant ce fichier : les
   appels de démarrage en bas les trouvent donc déjà définis. */
var PER=48,D=[],M={},SZ_MAP={},FAV={},NEWS={},hasNew=false,L=[],onlyFav=false,onlyNew=false,onlyDrop=false,onlyTop=false,onlyRE=false,onlyWatch=false,tm,SZ={},BR={},BRN={},CAT="all",GEN="all",TYPE="all",SYS="EU",shownN=0,cur=null,pickedSize="",io=null,dirty=false,dirtyF=false,hs=0,ign=false,PROFILE_TAB=false,raf=0,topOn=false,MAJ="",PROFIL_FILTER=false,onlyVisite=false,RELAX=false,STYL="all";
var PRIX_VISITE=null,VISITE_T=0,BAISSES={};
var IDX={},HIST={},HIST_LOAD=null,DETAIL_P=null,DETAIL_LOADED=false,DEDUP=true;
var BRLIST=[],BRNAME={},BRCNT={},BRQ="";
var HIDDEN_BRANDS={};
var WATCH={};
var PROF_KIND="haut",PROF_SYS="EU";
PROFIL_FILTER=!!ls("profFiltre");
var RE_OK=["Laced Run"];
var CATS=[
  ["all","Tout",""],
  ["vet","Vêtements",""],
  ["chau","Chaussures",""],
  ["tee","T-shirts",""],
  ["sub","Sous-vêtements",""],
  ["acc","Accessoires",""]
];
var CL={vet:"Vêtements",chau:"Chaussures",tee:"T-shirts",sub:"Sous-vêtements",acc:"Accessoires"};
/* Types d'article : de la famille la plus large au détail le plus fin. L'ordre
   compte — « sweatpants » doit être un pantalon avant d'être un sweat, un
   « t-shirt » ne doit pas tomber dans les chemises. */
var TYPES=[
["sous-vetement","Sous-vêtements",/\b(underwear|lingerie|boxers?|briefs?|trunks?|cale[çc]ons?|thongs?|strings?|bralettes?|panties|slips?)\b/],
["chaussettes","Chaussettes",/\b(socks?|chaussettes?)\b/],
["maillot","Maillots de bain",/\b(swimwear|swimsuits?|swim|maillots?|bikinis?|boardshorts?|baignade)\b/],
["robe-jupe","Robes & jupes",/\b(dresses?|robes?|skirts?|jupes?)\b/],
["tshirt","T-shirts",/\b(t[\s-]?shirts?|tshirts?|tees?|jerseys?|short[\s-]?sleeve)\b/],
["debardeur","Débardeurs",/\b(tanks?|debardeurs?|débardeurs?|camisoles?|singlets?|vest[\s-]?tops?|sleeveless)\b/],
["top","Tops & blouses",/\b(tops?|blouses?|camis?|tunics?|bodysuits?|henleys?|midlayers?|base[\s-]?layers?)\b/],
["polo","Polos",/\bpolos?\b/],
["chemise","Chemises",/\b(overshirts?|shackets?|chemises?|shirts?|flannels?)\b/],
["manteau","Manteaux",/\b(coats?|manteaux?|parkas?|trench|doudounes?|puffer|down[\s-]?jackets?|anoraks?|capes?|nuptse|jkt)\b/],
["veste","Vestes",/\b(jackets?|jacke|vestes?|blousons?|bombers?|windbreakers?|blazers?|gilets?|vests?|softshell|hardshell|fleece[\s-]?jackets?|outerwear|coach)\b/],
["survetement","Survêtements",/\b(tracksuits?|track[\s-]?suits?|surv[eê]tements?|two[\s-]?piece)\b/],
["sweat","Sweats",/\b(hoodies?|hoody|sweatshirts?|sweats?|crewnecks?|pullovers?|zip[\s-]?ups?|q(?:uarter)?[\s-]?zip|track[\s-]?tops?|warm[\s-]?ups?|fleeces?)\b/],
["pull","Pulls",/\b(jumpers?|knitwear|knits?|cardigans?|sweaters?|pulls?|mohair)\b/],
["short","Shorts",/\b(shorts?|bermudas?)\b/],
["pantalon","Pantalons",/\b(pants?|pantalons?|trousers?|jeans?|denim|chinos?|cargos?|joggers?|jogging|sweatpants?|workpants?|snopants?|leggings?|tights|overalls?|dungarees?|bottoms?|carpenter|ribcage|straight|wide[\s-]?legs?|baggy|501|550|568|874)\b/],
["botte","Bottes",/\b(boots?|bottes?|bottines?|booties?)\b/],
["sandale","Sandales",/\b(sandals?|sandales?|slides?|mules?|claquettes?|tongs?|flip[\s-]?flops?)\b/],
["ville","Mocassins & derbies",/\b(loafers?|mocassins?|derbies?|derby|richelieu|oxfords?|boat[\s-]?shoes?|espadrilles?|ballerines?|heels?|talons?|wallabee)\b/],
["chausson","Chaussons & clogs",/\b(clogs?|crocs|slippers?|chaussons?|birkenstocks?)\b/],
["sneaker","Sneakers",/\b(sneakers?|shoes?|trainers?|baskets?|footwear|runners?|jordan\s?\d|dunk|air[\s-]?max|air[\s-]?force|samba|gazelle|campus|superstar|yeezy|ultraboost|vomero|pegasus|gel[\s-])\b/],
["couvre-chef","Casquettes & bonnets",/\b(caps?|hats?|beanies?|bonnets?|casquettes?|chapeaux?|bucket[\s-]?hats?|headbands?|bandanas?|balaclavas?|brimmers?|5[\s-]?panel)\b/],
["maison","Maison & cuisine",/\b(kettles?|cooksets?|cookware|ladles?|bowls?|dispensers?|benches?|tool[\s-]?sets?|barista|flasks?|candles?|incense|ashtrays?|grinders?|vases?|candlesticks?|placemats?|lamps?|mirrors?|clocks?|tumblers?|quencher)\b/],
["skate","Skate",/\b(decks?|wheels?|trucks?|griptapes?|skateboards?|bearings?)\b/],
["sac","Sacs",/\b(bags?|backpacks?|totes?|sacs?|pouches?|sacoches?|hip[\s-]?bags?|bum[\s-]?bags?|luggage|valises?)\b/],
["ceinture","Ceintures",/\b(belts?|ceintures?)\b/],
["portefeuille","Portefeuilles",/\b(wallets?|cardholders?|portefeuilles?|card[\s-]?holders?)\b/],
["lunettes","Lunettes",/\b(sunglasses|lunettes|eyewear)\b/],
["bijou","Montres & bijoux",/\b(watches|montres?|jewell?ery|bracelets?|necklaces?|colliers?|earrings?|rings?|bagues?|cha[iî]nes?)\b/],
["echarpe-gants","Écharpes & gants",/\b(scarfs?|scarves|écharpes?|echarpes?|gloves?|gants?|mittens?|moufles?)\b/]
];
var TY_NAME={};
TYPES.forEach(function(t){TY_NAME[t[0]]=t[1]});
TY_NAME["autre-vet"]="Autres vêtements";TY_NAME["autre-chau"]="Autres chaussures";
TY_NAME["autre-acc"]="Autres accessoires";TY_NAME["autre-sub"]="Autres sous-vêtements";
var LET=["XXS","XS","S","M","L","XL","XXL","XXXL"];
var TOP_SIZES=["XS","S","M","L","XL","XXL"];
var PANT_SIZES={
  EU:["34","36","38","40","42","44","46","48","50","52"],
  UK:["6","8","10","12","14","16","18","20"],
  US:["26","28","29","30","31","32","33","34","36","38","40"]
};
var SHOE_SIZES=["36","37","38","39","40","40.5","41","42","42.5","43","44","44.5","45","46","47"];
var LM={"xxs":"XXS","x-small":"XS","xs":"XS","extra small":"XS","small":"S","s":"S","medium":"M","m":"M","large":"L","l":"L","x-large":"XL","xl":"XL","extra large":"XL","xx-large":"XXL","xxl":"XXL","2xl":"XXL","xxx-large":"XXXL","xxxl":"XXXL","3xl":"XXXL"};
var SUB=/\b(boxers?|briefs?|thongs?|tanga|culottes?|caleçons?|calecons?|underwear|undies|lingerie|bras?|bralettes?|soutien[\s-]?gorges?|sous[\s-]?v[eê]tements?|panties)\b/;
var TEE=/\b(t[\s-]?shirts?|tees?|tshirts?)\b/;
var ACC=/\b(bags?|backpack|sacs?|tote|caps?|hats?|beanie|bonnet|casquette|bob|scarf|echarpe|écharpe|gloves?|gants?|socks?|chaussettes?|belt|ceinture|wallet|portefeuille|keyring|sunglasses|lunettes|watch|montre|bottle|towel|serviette|hip ?bag|pouch|trousse|lanyard|laces|lacets|cardholder|headband|bandana)\b/;
var SHOE=/\b(sneakers?|shoes?|boots?|sandals?|sandales?|slides?|clogs?|loafers?|trainers?|mules?|chaussures?|baskets?|footwear|air (max|force|jordan|liquid|rift|zoom|presto|vapormax)|jordan \d+|dunk|samba|gazelle|campus|superstar|stan smith|yeezy|ultraboost|chuck|old skool|sk8|authentic|slip[\s-]?on|runner|cortez|vomero|pegasus|clifton|bondi|speedcross|xt[\s]?6|gel[\s-]\w+|boston|arizona|birki|new balance \d)\b/;
var APP=/\b(hoodies?|hoody|sweats?|sweatshirts?|jackets?|vestes?|pants?|pantalons?|shorts?|jeans?|joggers?|cargos?|coats?|manteaux?|parkas?|fleeces?|shirts?|chemises?|polos?|dress|robes?|skirts?|jupes?|leggings?|tights|tops?|jumpers?|knits?|pulls?|cardigans?|vests?|gilets?|bombers?|windbreakers?|anoraks?|tracksuits?|crewnecks?|pullovers?|trousers?|denim|overshirts?|shackets?|swim|maillot|bodysuit|jersey|sweatpants?|chinos?|overalls?|dungarees?)\b/;
var SHOEB=/\b(birkenstock|crocs|vans|converse|hoka|salomon|asics|saucony|mizuno|dr\.? martens|clarks)\b/;
var COND=/(recond|refurb|neuf|new|occasion|used|seconde)/i;
var GEN_NAMES={femme:"Femme",homme:"Homme",mixte:"Unisexe"};
var GEN_F=/\b(women'?s?|womans?|wmns|femmes?|ladies|for women)\b|\b(bralettes?|panties|thongs?)\b/i;
var GEN_H=/\b(men'?s?|hommes?|for men)\b|\b(boxer briefs?|jockstraps?)\b/i;
var GEN_W=/(?:^|[\s(])W['’](?=\s|$)|(?:^|[\s(])W(?=\s)/;
var GEN_PF=/(?:^|[-/])(femmes?|women|womens|wmns|girls?)(?=[-/]|$)/i;
var GEN_PH=/(?:^|[-/])(hommes?|men|mens|boys?)(?=[-/]|$)/i;

/* Stockage local : une écriture refusée (quota plein, navigation privée) ne
   doit pas passer sous silence. On libère d'abord ce qui est reconstruit au
   relevé suivant, on réessaie, puis on prévient visiblement si ça échoue. */
var STORAGE_WARN=false;
function storageWarn(){
if(STORAGE_WARN)return;
STORAGE_WARN=true;
var w=document.getElementById("warn");
if(!w)return;
w.style.display="";
w.innerHTML+=(w.innerHTML?"<br>":"")+"⚠ Mémoire du navigateur pleine : favoris, alertes et préférences ne sont plus enregistrés.";
}
function ls(k,v){
if(v===undefined){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
try{localStorage.setItem(k,JSON.stringify(v))}
catch(e){
try{
localStorage.removeItem("snap");
localStorage.removeItem("view");
localStorage.setItem(k,JSON.stringify(v));
}catch(e2){storageWarn();return null}
}
}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function f(n){return Number(n).toFixed(2).replace(".",",")+" €"}
function $(id){return document.getElementById(id)}
function fdate(s){var d=new Date(s);return isNaN(d)?"?":d.toLocaleDateString("fr-FR")}
function thumb(u,w){
if(!u)return u;
if(/cdn\.shopify\.com|\/cdn\/shop\//.test(u)){
try{var o=new URL(u);o.searchParams.set("width",String(w||400));return o.toString()}catch(e){}
}
return u;
}
function recent(d,n){
if(!d)return false;
var t=new Date(d+"T00:00:00Z").getTime();
return (Date.now()-t)<=(n+1)*86400000;
}
function isDrop(x){return x.prec!=null&&x.prec>x.prix+0.01&&recent(x.chg,7)}
var MARQUES_SYNONYMES={"nike sportswear":"nike","nike air":"nike","nike sb":"nike","adidas originals":"adidas","adidas performance":"adidas","adidas terrex":"adidas","the north face":"the north face","tnf":"the north face","carhartt wip":"carhartt","under armour":"under armour","dr martens":"dr martens","dr. martens":"dr martens","levi's":"levis","levis":"levis","vans vault":"vans","puma select":"puma","asics tiger":"asics","salomon sportstyle":"salomon","reebok classics":"reebok","hoka one one":"hoka","timberland pro":"timberland","calvin klein jeans":"calvin klein","champion reverse weave":"champion","lacoste live":"lacoste"};
function normBrandName(s){
s=String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
s=s.replace(/\s+/g," ");
return MARQUES_SYNONYMES[s]||s;
}
function normModelName(s){
return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"");
}
function brandOf(x){return (x.marque||"").trim()}
function bkey(x){return normBrandName(brandOf(x))}
function nkey(x){return normModelName(x.nom||"")}
function brandNorm(s){return normBrandName(s)}
function modelKey(s){return normModelName(s)}
function cleanSearchStr(s){
return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
/* Tolérance aux fautes de frappe : distance d'édition <= 2 sur les mots. */
function _lev(a,b){
if(a===b)return 0;
if(!a.length)return b.length;
if(!b.length)return a.length;
var prev=[],cur=[];
for(var j=0;j<=b.length;j++)prev[j]=j;
for(var i=1;i<=a.length;i++){
cur[0]=i;
for(var j=1;j<=b.length;j++){
var c=(a.charAt(i-1)===b.charAt(j-1))?0:1;
cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+c);
}
var t=prev;prev=cur;cur=t;
}
return prev[b.length];
}
function fuzzyHas(hay,needle){
needle=String(needle||"").trim();
if(!needle)return true;
if(hay.indexOf(needle)>=0)return true;
var words=hay.split(/\s+/);
for(var i=0;i<words.length;i++){
var w=words[i];
if(w.length<3||Math.abs(w.length-needle.length)>2)continue;
if(_lev(w,needle)<=2)return true;
if(w.indexOf(needle)===0||needle.indexOf(w)===0)return true;
}
return false;
}
function pathOf(x){
var p=(x.lien||"").replace(/^https?:\/\/[^\/]+/,"");
try{p=decodeURIComponent(p)}catch(e){}
return p;
}
function toks(x){
var s=(pathOf(x)+" "+(x.nom||"")).toLowerCase();
var m=s.match(/[a-z0-9]{6,}/g)||[];
var o=[];
m.forEach(function(t){if(/[a-z]/.test(t)&&/\d/.test(t)&&o.indexOf(t)<0)o.push(t)});
return o;
}
function savePrefs(){ls("prefs",{cat:CAT,gen:GEN,ty:TYPE,sty:STYL,tri:$("tri").value,sz:Object.keys(SZ),br:Object.keys(BR),b:$("boutique").value,r:+$("remise").value,pm:$("pmax").value,re:onlyRE,new:onlyNew,drop:onlyDrop,top:onlyTop,vis:onlyVisite,dup:DEDUP})}
function _curProfileState(){
return {cat:CAT,gen:GEN,ty:TYPE,sty:STYL,tri:$("tri").value,sz:Object.keys(SZ),br:Object.keys(BR),b:$("boutique").value,r:+$("remise").value,pm:$("pmax").value,q:$("q").value.trim(),new:onlyNew,drop:onlyDrop,top:onlyTop,re:onlyRE,vis:onlyVisite,dup:DEDUP};
}
function saveProfile(){
var name=($("profName")||{}).value||"";name=name.trim();
if(!name)return;
var profs=ls("profiles")||{};
profs[name]=_curProfileState();
ls("profiles",profs);
renderProfiles();
if($("profName"))$("profName").value="";
}
function loadProfile(name){
var profs=ls("profiles")||{};
var p=profs[name];if(!p)return;
if(["all","vet","chau","tee","sub","acc"].indexOf(p.cat)>=0)CAT=p.cat;
if(["all","femme","homme","mixte"].indexOf(p.gen)>=0)GEN=p.gen;
if(typeof p.ty==="string")TYPE=p.ty;
if(["all","urbain","luxe","habille","classique"].indexOf(p.sty)>=0)STYL=p.sty;
if(["remise","prix","prixd","pepite"].indexOf(p.tri)>=0)$("tri").value=p.tri;
SZ={};(p.sz||[]).forEach(function(s){SZ[s]=1});
BR={};(p.br||[]).forEach(function(b){BR[b]=1});
if(typeof p.b==="string")$("boutique").value=p.b;
if(p.r)$("remise").value=String(p.r);
if(p.pm!==undefined&&p.pm!==null)$("pmax").value=p.pm;
$("q").value=p.q||"";
onlyNew=!!p.new;onlyDrop=!!p.drop;onlyTop=!!p.top;onlyRE=!!p.re;onlyVisite=!!p.vis;
if(typeof p.dup==="boolean")DEDUP=p.dup;
syncChips();
syncUrl();
apply();
}
function deleteProfile(name){
var profs=ls("profiles")||{};
delete profs[name];
ls("profiles",profs);
renderProfiles();
}
function renderProfiles(){
var el=$("profList");if(!el)return;
var profs=ls("profiles")||{};
var names=Object.keys(profs);
if(!names.length){el.innerHTML="Aucun profil sauvegardé.";return}
el.innerHTML=names.map(function(n){
var safe=JSON.stringify(n);
return '<div style="display:flex;gap:6px;align-items:center;margin:4px 0"><button type="button" class="chip" data-loadprof='+safe+'>'+esc(n)+'</button><button type="button" class="chip" data-delprof='+safe+' aria-label="Supprimer">✕</button></div>';
}).join("");
/* Délégation : évite l'échappement fragile dans les attributs onclick. */
if(!el._bound){el._bound=true;el.addEventListener("click",function(e){
var lb=e.target.closest("[data-loadprof]");if(lb){loadProfile(lb.getAttribute("data-loadprof"));return}
var db=e.target.closest("[data-delprof]");if(db){deleteProfile(db.getAttribute("data-delprof"))}
});}
}
function loadPrefs(){
var p=ls("prefs");
if(!p)return;
if(["all","vet","chau","tee","sub","acc"].indexOf(p.cat)>=0)CAT=p.cat;
if(["all","femme","homme","mixte"].indexOf(p.gen)>=0)GEN=p.gen;
if(typeof p.ty==="string")TYPE=p.ty;
if(["all","urbain","luxe","habille","classique"].indexOf(p.sty)>=0)STYL=p.sty;
if(["remise","prix","prixd","pepite"].indexOf(p.tri)>=0)$("tri").value=p.tri;
(p.sz||[]).forEach(function(s){SZ[s]=1});
(p.br||[]).forEach(function(b){BR[b]=1});
if(typeof p.b==="string")$("boutique").value=p.b;
if(p.r)$("remise").value=String(p.r);
if(p.pm!==undefined&&p.pm!==null)$("pmax").value=p.pm;
onlyRE=!!p.re;onlyNew=!!p.new;onlyDrop=!!p.drop;onlyTop=!!p.top;onlyVisite=!!p.vis;
if(typeof p.dup==="boolean")DEDUP=p.dup;
syncChips();
}
/* Vue partageable : l'URL porte l'ensemble des filtres actifs, pas seulement
   le rayon et le type. L'URL explicite gagne sur les préférences locales. */
function _qp(name){
var m=new RegExp("[?&]"+name+"=([^&]*)").exec(location.search);
return m?decodeURIComponent(m[1]):null;
}
function fromUrl(){
if(typeof location==="undefined")return;
try{
var m=/[?&]cat=([a-z]+)/.exec(location.search);
if(m&&CL[m[1]])CAT=m[1];
var t=_qp("type");
if(t&&TY_NAME[t])TYPE=t;
var g=_qp("gen");
if(g&&GEN_NAMES[g])GEN=g;
var s=_qp("styl");
if(s&&["all","urbain","luxe","habille","classique"].indexOf(s)>=0)STYL=s;
var b=_qp("b");
if(b!==null)$("boutique").value=b;
var r=_qp("r");
if(r!==null)$("remise").value=r;
var pm=_qp("pm");
if(pm!==null)$("pmax").value=pm;
var q=_qp("q");
if(q!==null)$("q").value=q;
var sz=_qp("sz");
SZ={};if(sz)sz.split(",").forEach(function(s){if(s)SZ[s]=1});
var br=_qp("br");
BR={};if(br)br.split(",").forEach(function(b){if(b)BR[b]=1});
var flags=_qp("f");
if(flags){
var F=flags.split(",");
onlyNew=F.indexOf("new")>=0;onlyDrop=F.indexOf("drop")>=0;onlyTop=F.indexOf("top")>=0;
onlyRE=F.indexOf("re")>=0;onlyVisite=F.indexOf("vis")>=0;
}
}catch(e){}
}
function syncUrl(){
if(typeof location==="undefined"||typeof history==="undefined"||!history.replaceState)return;
try{
var p=[];
if(CAT!=="all")p.push("cat="+CAT);
if(TYPE!=="all")p.push("type="+encodeURIComponent(TYPE));
if(GEN!=="all")p.push("gen="+GEN);
if(STYL!=="all")p.push("styl="+STYL);
var b=$("boutique").value;if(b)p.push("b="+encodeURIComponent(b));
var r=$("remise").value;if(r&&r!=="0")p.push("r="+r);
var pm=$("pmax").value;if(pm)p.push("pm="+encodeURIComponent(pm));
var q=$("q").value.trim();if(q)p.push("q="+encodeURIComponent(q));
var sz=Object.keys(SZ);if(sz.length)p.push("sz="+sz.map(encodeURIComponent).join(","));
var br=Object.keys(BR);if(br.length)p.push("br="+br.map(encodeURIComponent).join(","));
var flags=[];
if(onlyNew)flags.push("new");if(onlyDrop)flags.push("drop");if(onlyTop)flags.push("top");
if(onlyRE)flags.push("re");if(onlyVisite)flags.push("vis");
if(flags.length)p.push("f="+flags.join(","));
history.replaceState(history.state,"",location.pathname+(p.length?"?"+p.join("&"):"")+location.hash);
}catch(e){}
}
function copyViewLink(){
syncUrl();
var url=location.href;
if(navigator.clipboard){navigator.clipboard.writeText(url).then(function(){
var el=document.querySelector('.res-head .fbtn');
if(el){var old=el.textContent;el.textContent="Copié ✓";setTimeout(function(){el.textContent=old},1600)}
}).catch(function(){})}
else{prompt("Lien de cette vue :",url)}
}
/* Genre : l'étiquette de la boutique fait foi, sinon son rayon (URL), sinon
   le titre. Aucun signal explicite : l'article reste avec les unisexes, plutôt
   que d'être rangé d'office dans un genre inventé. */
function genOf(x){
if(x._g)return x._g;
var tags=((x.cat||[]).join(" ")).toLowerCase();
var f=/gender:(womens?|woman|women|femme)/.test(tags);
var m=/gender:(mens?|man|men|homme)/.test(tags);
var g;
if(f&&m)g="mixte";
else if(f)g="femme";
else if(m)g="homme";
else if(/gender:(unisex|kids|enfant)/.test(tags))g="mixte";
else{
var s=x.nom||"";
var p=pathOf(x);
var fs=GEN_F.test(s)||GEN_W.test(s)||GEN_PF.test(p);
var ms=GEN_H.test(s)||GEN_PH.test(p);
if(fs&&ms)g="mixte";
else if(fs)g="femme";
else if(ms)g="homme";
else g="mixte";
}
x._g=g;return g;
}
function catOf(x){
if(x._c)return x._c;
var cat=((x.cat||[]).join(" ")).toLowerCase();
var txt=((x.nom||"")+" "+pathOf(x).replace(/[-_\/.]/g," ")).toLowerCase();
var c;
if(/underwear|lingerie|sous-v|boxers?|briefs?/.test(cat))c="sub";
else if(/footwear|shoes|sneaker/.test(cat))c="chau";
else if(/accessor|headwear|\bbags?\b|socks|\bhats?\b|bagage|maroquinerie/.test(cat))c="acc";
else if(/apparel|clothing/.test(cat))c=SUB.test(txt)?"sub":((TEE.test(cat)||TEE.test(txt))?"tee":"vet");
else if(SUB.test(txt))c="sub";
else if(TEE.test(txt))c="tee";
else if(ACC.test(txt))c="acc";
else if(SHOE.test(txt))c="chau";
else if(APP.test(txt))c="vet";
else if(SHOEB.test(txt))c="chau";
else c="vet";
x._c=c;return c;
}
/* Type fin d'un article, déduit du titre, du rayon et des étiquettes de la
   boutique. Aucun signal : « Autres … » plutôt qu'un type inventé. */
function typeCat(x){
var t=((x.cat||[]).join(" ")).toLowerCase();
if(/footwear|shoes|sneakers?/.test(t))return "chau";
if(/accessor|headwear|bags?|socks|caps?|hats?|bagage|maroquinerie/.test(t))return "acc";
if(/underwear|lingerie/.test(t))return "sub";
return "vet";
}
function typeOf(x){
if(x._ty)return x._ty;
var txt=((x.nom||"")+" "+pathOf(x).replace(/[-_\/.]/g," ")+" "+((x.cat||[]).join(" "))).toLowerCase();
var ty=null;
for(var i=0;i<TYPES.length&&!ty;i++)if(TYPES[i][2].test(txt))ty=TYPES[i][0];
if(!ty)ty="autre-"+typeCat(x);
x._ty=ty;return ty;
}
function splitSizeLabel(raw){
var s=String(raw||"").trim();
if(s.indexOf("/")<0)return {taille:s,etat:""};
var parts=s.split("/").map(function(p){return p.trim()}).filter(Boolean);
for(var i=1;i<parts.length;i++){
if(COND.test(parts[i]))return {taille:parts.slice(0,i).join("/"),etat:normCond(parts[i])};
}
return {taille:s,etat:""};
}
function normCond(v){
var s=String(v).toLowerCase();
if(/recond|refurb/.test(s))return "Reconditionné";
if(/neuf|new/.test(s))return "Neuf";
if(/occasion|used|seconde/.test(s))return "Occasion";
return String(v);
}
function norm(s){
s=String(s).trim();
var sp=splitSizeLabel(s);
if(sp.etat)s=sp.taille;
s=s.toLowerCase().replace(/^(eu|fr)\s*/,"");
if(LM[s])return LM[s];
var m=s.match(/^(\d{2}(?:[.,]5)?)(?:\s*(1\/3|2\/3))?$/);
if(m)return m[1].replace(",",".")+(m[2]?" "+m[2]:"");
var u=s.match(/^(uk|us)\s*(\d{1,2}(?:\.5)?)$/);
if(u)return u[1].toUpperCase()+" "+u[2];
return null;
}
function getT(x){
if(!x._t){x._t=[];uniqueRawSizes(x).forEach(function(s){var n=norm(s)||s;if(x._t.indexOf(n)<0)x._t.push(n)})}
return x._t;
}
function uniqueRawSizes(x){
if(x._ur)return x._ur;
var seen={},out=[];
var extra=SZ_MAP[x.lien];
var idx=IDX[x.lien];
var src=(extra&&Array.isArray(extra.tailles)&&extra.tailles.length)?extra.tailles:((idx&&Array.isArray(idx.t)&&idx.t.length)?idx.t:(x.tailles||[]));
src.forEach(function(s){
var raw=String(s||"").trim();
if(!raw)return;
var valNorm=norm(raw)||raw.toUpperCase();
var key=valNorm.toUpperCase();
if(!seen[key]){seen[key]=1;out.push(valNorm)}
});
x._ur=out;
return out;
}
function sizeOfferList(x){
if(x._sol)return x._sol;
var by={};
function add(libelle,prix,ancien){
var pv=Number(prix);
if(!(pv>0))return false;
var sp=splitSizeLabel(libelle);
var key=norm(sp.taille)||String(sp.taille||"").toUpperCase();
if(!key)return false;
var list=by[key]||(by[key]=[]);
for(var i=0;i<list.length;i++)if(Math.abs(list[i].prix-pv)<0.01&&list[i].etat===sp.etat)return false;
var an=Number(ancien);
list.push({prix:pv,ancien:(an>pv?an:null),etat:sp.etat});
return true;
}
var extra=SZ_MAP[x.lien];
var got=0;
if(extra&&Array.isArray(extra.variantes)&&extra.variantes.length){
extra.variantes.forEach(function(v){if(v&&v.disponible!==false&&add(v.taille,v.prix,v.ancien_prix))got++});
}
if(!got&&extra&&extra.prix_par_taille&&typeof extra.prix_par_taille==="object"){
Object.keys(extra.prix_par_taille).forEach(function(k){if(add(k,extra.prix_par_taille[k],null))got++});
}
if(!got&&x.prix_par_taille&&typeof x.prix_par_taille==="object"){
Object.keys(x.prix_par_taille).forEach(function(k){add(k,x.prix_par_taille[k],null)});
}
if(!got&&IDX[x.lien]&&IDX[x.lien].p&&typeof IDX[x.lien].p==="object"){
Object.keys(IDX[x.lien].p).forEach(function(k){add(k,IDX[x.lien].p[k],null)});
}
Object.keys(by).forEach(function(k){by[k].sort(function(a,b){return a.prix-b.prix})});
x._sol=by;
return by;
}
/* Prix par taille. Un prix de taille n'est repris du prix de l'article que si
   aucune variante n'en donne : sinon toutes les tailles sembleraient au même
   prix, alors que la boutique les vend à des prix différents. */
function sizePriceMap(x){
if(x._spm)return x._spm;
var map={},has=false;
var by=sizeOfferList(x);
Object.keys(by).forEach(function(k){if(by[k].length){map[k]=by[k][0].prix;has=true}});
if(!has&&typeof x.prix==="number"&&x.prix>0){
uniqueRawSizes(x).forEach(function(sz){map[sz]=x.prix});
}
x._spm=map;
return map;
}
function allSizes(x){
var seen={},out=[];
uniqueRawSizes(x).forEach(function(t){if(!seen[t]){seen[t]=1;out.push(t)}});
Object.keys(sizeOfferList(x)).forEach(function(t){if(!seen[t]){seen[t]=1;out.push(t)}});
epuisees(x).forEach(function(t){if(!seen[t]){seen[t]=1;out.push(t)}});
return out.sort(function(a,b){
var na=val(a),nb=val(b);
var fa=isNaN(na),fb=isNaN(nb);
if(fa!==fb)return fa?1:-1;
if(!fa)return na-nb;
var ia=LET.indexOf(String(a).toUpperCase()),ib=LET.indexOf(String(b).toUpperCase());
if(ia>=0&&ib>=0)return ia-ib;
return String(a).localeCompare(String(b));
});
}
function shoePriceBounds(x){
if(x._sb)return x._sb;
var idx=IDX[x.lien];
if(idx&&typeof idx.min==="number"&&typeof idx.max==="number"&&idx.min>0){
x._sb={min:idx.min,max:idx.max};
return x._sb;
}
var min=0,max=0,has=false;
var by=sizeOfferList(x);
Object.keys(by).forEach(function(k){
var list=by[k];
if(!list||!list.length)return;
var lo=list[0].prix,hi=list[list.length-1].prix;
if(!(lo>0)||!(hi>0))return;
if(!has){min=lo;max=hi;has=true;return}
if(lo<min)min=lo;
if(hi>max)max=hi;
});
if(!has){
var p=Number(x.prix);
min=(p>0?p:0);
max=min;
}
x._sb={min:min,max:max};
return x._sb;
}
function priceRangeLabel(x){
var b=shoePriceBounds(x);
if(b.max>b.min+0.01)return f(b.min)+" – "+f(b.max);
return f(b.min);
}
function val(t){var n=parseFloat(t.replace(/^[A-Z]+\s*/,""));if(t.indexOf("1/3")>=0)n+=.33;if(t.indexOf("2/3")>=0)n+=.67;return n}
function fill(id,label,arr){
var el=$(id);
if(!arr.length){el.style.display="none";el.innerHTML="";return}
el.style.display="";
el.innerHTML='<div class="lbl">'+label+'</div><div class="tabs tabs-h">'+arr.map(function(t){return '<button type="button" class="chip sz'+(SZ[t]?" on":"")+'" data-s="'+t+'" aria-pressed="'+(SZ[t]?"true":"false")+'">'+t+'</button>'}).join("")+'</div>';
}
function pruneSZBR(){
var items=D.filter(function(x){return CAT==="all"||catOf(x)===CAT});
var availSZ={},availBR={};
items.forEach(function(x){
getT(x).forEach(function(t){availSZ[t]=1});
var k=bkey(x);
if(k)availBR[k]=1;
});
Object.keys(SZ).forEach(function(k){if(!availSZ[k])delete SZ[k]});
Object.keys(BR).forEach(function(k){if(!availBR[k])delete BR[k]});
syncProfFilter();
}
function profSizes(){
var p=getProfData(),out=[];
["haut","bas","chau"].forEach(function(k){
if(!p[k])return;
var n=norm(p[k])||p[k];
if(n&&out.indexOf(n)<0)out.push(n);
});
return out;
}
// Les trois tailles du profil restent filtrées même après un changement de catégorie.
function syncProfFilter(){
if(!PROFIL_FILTER)return;
var list=profSizes();
SZ={};
list.forEach(function(s){SZ[s]=1});
}
function buildSizes(){
var items=D.filter(function(x){return CAT==="all"||catOf(x)===CAT});
var all={};
items.forEach(function(x){getT(x).forEach(function(t){all[t]=1})});
var keys=Object.keys(all);
var lt=LET.filter(function(t){return all[t]});
var eu=keys.filter(function(t){return /^\d/.test(t)}).sort(function(a,b){return val(a)-val(b)});
var uk=keys.filter(function(t){return /^UK/.test(t)}).sort(function(a,b){return val(a)-val(b)});
var us=keys.filter(function(t){return /^US/.test(t)}).sort(function(a,b){return val(a)-val(b)});
var av={EU:eu,UK:uk,US:us};
if(!av[SYS].length){SYS=eu.length?"EU":uk.length?"UK":us.length?"US":"EU"}
fill("szLet","Tailles vêtements",CAT==="chau"?[]:lt);
var sys=["EU","UK","US"].filter(function(k){return av[k].length});
var se=$("szSys");
if(sys.length>1){
se.style.display="";
se.innerHTML='<div class="lbl">Système de pointures</div><div class="tabs tabs-h">'+sys.map(function(k){return '<button type="button" class="chip sys'+(k===SYS?" on":"")+'" data-y="'+k+'" aria-pressed="'+(k===SYS)+'">'+k+'</button>'}).join("")+'</div>';
}else{se.style.display="none";se.innerHTML=""}
fill("szNum",(CAT==="chau"?"Pointures":"Pointures / pantalons")+" ("+SYS+")",av[SYS]);
}
function buildBrands(){
var items=D.filter(function(x){return CAT==="all"||catOf(x)===CAT});
var c={},name={};
items.forEach(function(x){var k=bkey(x);if(!k)return;c[k]=(c[k]||0)+1;name[k]=brandOf(x)});
var ks=Object.keys(c);
Object.keys(BR).forEach(function(k){if(ks.indexOf(k)<0&&c[k])ks.push(k)});
BRLIST=ks;BRNAME=name;BRCNT=c;
var el=$("brands");
if(!ks.length){el.style.display="none";el.innerHTML="";return}
el.style.display="";
el.innerHTML='<div class="lbl">Marques</div><input id="brandSearch" placeholder="Rechercher une marque…" value="'+esc(BRQ||"")+'"><div class="brand-list" id="brandList"></div>';
renderBrandList();
}
function renderBrandList(){
var box=$("brandList");
if(!box)return;
var q=(BRQ||"").toLowerCase().trim();
var ks=BRLIST.filter(function(k){return !q||k.indexOf(q)>=0});
ks=ks.slice().sort(function(a,b){
var sa=BR[a]?1:0,sb=BR[b]?1:0;
if(sa!==sb)return sb-sa;
return (BRCNT[b]||0)-(BRCNT[a]||0);
});
box.innerHTML=ks.length?ks.map(function(k){
var hidden=!!HIDDEN_BRANDS[k];
return '<button type="button" class="brand-row'+(BR[k]?" on":"")+(hidden?" hidden-brand":"")+'" data-b="'+esc(k)+'" aria-pressed="'+(BR[k]?"true":"false")+'"><span>'+esc(BRNAME[k]||k)+'</span><span class="cnt">'+(BRCNT[k]||0)+'</span></button><button type="button" class="brand-hide" data-hide="'+esc(k)+'" aria-label="Masquer la marque" title="Masquer">'+(hidden?"↻":"✕")+'</button>';
}).join(""):'<div class="s">Aucune marque trouvée</div>';
}
function buildDup(){
var T={},N={};
D.forEach(function(x){
x._k=toks(x);
x._k.forEach(function(t){(T[t]=T[t]||[]).push(x)});
var k=nkey(x);
if(k.length>=8)(N[k]=N[k]||[]).push(x);
});
D.forEach(function(x){
var seen={},alt=[];
function add(y){if(y!==x&&y.boutique!==x.boutique&&!seen[y.lien]){seen[y.lien]=1;alt.push(y)}}
x._k.forEach(function(t){(T[t]||[]).forEach(add)});
var k=nkey(x);
if(k.length>=8)(N[k]||[]).forEach(add);
if(alt.length){
x._alt=alt;
var min=Math.min.apply(null,alt.map(function(y){return y.prix}));
x._best=x.prix<=min;
}
});
var G={};
D.forEach(function(x){
x._gid="";
var k=nkey(x);
if(k.length>=12&&bkey(x))(G[bkey(x)+"|"+k]=G[bkey(x)+"|"+k]||[]).push(x);
});
Object.keys(G).forEach(function(k){
var grp=G[k];
if(grp.length<2)return;
var shops={};
grp.forEach(function(y){shops[y.boutique]=1});
if(Object.keys(shops).length<2)return;
var min=Math.min.apply(null,grp.map(function(y){return shoePriceBounds(y).min}));
grp.forEach(function(y){y._gid=k;y._grpN=Object.keys(shops).length;y._grpMin=min});
});
}
function renderStyles(){
var el=$("styles");
if(!el)return;
var cnt={all:0,urbain:0,luxe:0,habille:0,classique:0};
D.forEach(function(x){
if(CAT!=="all"&&catOf(x)!==CAT)return;
if(TYPE!=="all"&&typeOf(x)!==TYPE)return;
if(GEN!=="all"&&genOf(x)!==GEN)return;
cnt.all++;cnt[styleOf(x)]++;
});
el.innerHTML=[['all','Tout']].concat(STYLES).map(function(s){
return '<button type="button" class="chip styb'+(STYL===s[0]?" on":"")+'" data-sty="'+s[0]+'" aria-pressed="'+(STYL===s[0])+'">'+s[1]+'<span class="gcnt">'+cnt[s[0]]+'</span></button>';
}).join("");
}
/* Compteurs par rayon : ils suivent le type, le genre et le style déjà
   choisis, mais pas la catégorie elle-même, pour que « Tout » dise ce que
   donnerait son retrait. */
function catCounts(){
var c={};
D.forEach(function(x){
if(TYPE!=="all"&&typeOf(x)!==TYPE)return;
if(GEN!=="all"&&genOf(x)!==GEN)return;
if(STYL!=="all"&&styleOf(x)!==STYL)return;
c.all=(c.all||0)+1;
var k=catOf(x);
c[k]=(c[k]||0)+1;
});
return c;
}
function catChip(c,n,cls){
return '<button type="button" class="chip '+cls+(c[0]===CAT?" on":"")+'" data-c="'+c[0]+'" aria-pressed="'+(c[0]===CAT)+'">'+c[1]+'<span class="gcnt">'+(n||0)+'</span></button>';
}
function renderCats(){
var n=catCounts();
$("cats").innerHTML=CATS.map(function(c){return catChip(c,n[c[0]],"catb")}).join("");
var bar=$("catBar");
if(bar)bar.innerHTML=CATS.map(function(c){return catChip(c,n[c[0]],"catq")}).join("");
renderTypes();
renderGens();
renderStyles();
renderStyleTiles();
}
/* Changer de rayon depuis le tiroir ou la barre des résultats : le type
   reste s'il existe encore dans le nouveau rayon, sinon il retombe sur
   « Tout » via renderTypes(). */
function setCat(c){
CAT=c||"all";
TYPE_MORE=false;
pruneSZBR();
renderCats();buildSizes();buildBrands();apply(true);
}
function typeCounts(){
var c={};
D.forEach(function(x){
if(CAT!=="all"&&catOf(x)!==CAT)return;
var t=typeOf(x);
c[t]=(c[t]||0)+1;
});
return c;
}
/* Seuls les types les plus fournis restent affichés : le tiroir doit rester
   court. Le type choisi reste visible même replié, et une puce ouvre le reste. */
var TYPE_MORE=false,TYPE_MAIN=8;
function renderTypes(){
var el=$("types");
if(!el)return;
var c=typeCounts();
if(TYPE!=="all"&&!c[TYPE])TYPE="all";
var ks=Object.keys(c).sort(function(a,b){return c[b]-c[a]});
if(!ks.length){el.innerHTML="";return}
var main=ks.slice(0,TYPE_MAIN);
if(TYPE!=="all"&&main.indexOf(TYPE)<0)main.push(TYPE);
var hidden=ks.filter(function(k){return main.indexOf(k)<0});
var shown=TYPE_MORE?ks:main;
var tot=0;ks.forEach(function(k){tot+=c[k]});
var h='<button type="button" class="chip tyb'+(TYPE==="all"?" on":"")+'" data-t="all" aria-pressed="'+(TYPE==="all")+'">Tout<span class="gcnt">'+tot+'</span></button>';
h+=shown.map(function(k){
return '<button type="button" class="chip tyb'+(TYPE===k?" on":"")+'" data-t="'+k+'" aria-pressed="'+(TYPE===k)+'">'+esc(TY_NAME[k]||k)+'<span class="gcnt">'+c[k]+'</span></button>';
}).join("");
if(hidden.length){
h+='<button type="button" class="chip ty-more" id="tyMore" aria-expanded="'+TYPE_MORE+'">'+(TYPE_MORE?"Moins de types":"Plus de types ("+hidden.length+")")+'</button>';
}
el.innerHTML=h;
var more=$("tyMore");
if(more)more.addEventListener("click",function(){TYPE_MORE=!TYPE_MORE;renderTypes();var b=$("tyMore");if(b&&b.focus)b.focus()});
}
function renderGens(){
var el=$("gens");
if(!el)return;
var cnt={all:0,femme:0,homme:0,mixte:0};
D.forEach(function(x){
if(CAT!=="all"&&catOf(x)!==CAT)return;
if(TYPE!=="all"&&typeOf(x)!==TYPE)return;
cnt.all++;cnt[genOf(x)]++;
});
el.innerHTML=[["all","Tout"],["femme","Femme"],["homme","Homme"],["mixte","Unisexe"]].map(function(g){
return '<button type="button" class="chip genb'+(GEN===g[0]?" on":"")+'" data-g="'+g[0]+'" aria-pressed="'+(GEN===g[0])+'">'+g[1]+'<span class="gcnt">'+cnt[g[0]]+'</span></button>';
}).join("");
}
function syncChips(){
[["cVisite",onlyVisite],["cWatch",onlyWatch],["cNew",onlyNew],["cDrop",onlyDrop],["cTop",onlyTop],["cRE",onlyRE],["cDup",DEDUP]].forEach(function(p){
var el=$(p[0]);
if(!el)return;
el.className="chip"+(p[1]?" on":"");
el.setAttribute("aria-pressed",p[1]?"true":"false");
});
}
function toggleDup(){DEDUP=!DEDUP;syncChips();apply()}
function setBd(id,n){var e=$(id);if(!e)return;e.textContent=n;e.style.display=n?"":"none"}
function actives(){
var a=[];
var q=$("q").value.trim();
if(q)a.push(["q","","“"+q+"”"]);
if(CAT!=="all")a.push(["cat","",CL[CAT]]);
if(TYPE!=="all")a.push(["type","",TY_NAME[TYPE]||TYPE]);
if(GEN!=="all")a.push(["gen","",GEN_NAMES[GEN]]);
var b=$("boutique").value;if(b)a.push(["b","",b]);
var r=+$("remise").value;if(r)a.push(["r","","−"+r+" %+"]);
var pm=parseFloat($("pmax").value);if(!isNaN(pm))a.push(["pm","","≤ "+pm+" €"]);
Object.keys(SZ).forEach(function(s){a.push(["sz",s,s])});
Object.keys(BR).forEach(function(k){a.push(["br",k,BRN[k]||k])});
if(onlyRE)a.push(["re","","🇷🇪 Réunion"]);
if(onlyNew)a.push(["new","","Nouveautés"]);
if(onlyDrop)a.push(["drop","","Baisses"]);
if(onlyTop)a.push(["top","","Top 30"]);
if(onlyVisite)a.push(["vis","","Baissé depuis votre visite"]);
if(STYL!=="all")a.push(["sty","",STY_NAME[STYL]||STYL]);
if(onlyFav)a.push(["fav","","Favoris"]);
if(PROFIL_FILTER)a.push(["prof","","Profil tailles"]);
return a;
}
function renderPills(){
var a=actives(),el=$("pills");
if(!a.length){el.style.display="none";el.innerHTML="";return}
el.style.display="flex";
el.innerHTML='<button class="pl2 clr" data-k="all">✕ Tout effacer</button>'+a.map(function(p){return '<button class="pl2" data-k="'+p[0]+'" data-v="'+esc(p[1])+'">'+esc(p[2])+'</button>'}).join("");
}
function updHomeBtn(){
var hb=$("hBtn");
if(!hb)return;
var hasAct=actives().length>0||$("tri").value!=="remise";
hb.className="sqbtn"+(hasAct?" on":"");
hb.title=hasAct?"Réinitialiser et revenir en haut":"Revenir en haut";
}
function updBtn(){
var n=0;
if(CAT!=="all")n++;
if(TYPE!=="all")n++;
if(GEN!=="all")n++;
if(STYL!=="all")n++;
if($("boutique").value)n++;
if(+$("remise").value)n++;
if($("pmax").value)n++;
if(Object.keys(SZ).length)n++;
if(Object.keys(BR).length)n++;
if(onlyFav)n++;
if(onlyNew)n++;
if(onlyDrop)n++;
if(onlyTop)n++;
if(onlyRE)n++;
if(onlyVisite)n++;
if($("tri").value!=="remise")n++;
var fb=$("fBtn");
if(fb)fb.innerHTML="≡"+(n?'<b class="n">'+n+"</b>":"");
if(fb)fb.className="sqbtn"+(n?" on":"");
syncQuick();
updTabs();
setBd("bd1",(CAT!=="all"?1:0)+(TYPE!=="all"?1:0)+(GEN!=="all"?1:0)+(STYL!=="all"?1:0)+(onlyFav?1:0)+(onlyNew?1:0)+(onlyDrop?1:0)+(onlyTop?1:0)+(onlyRE?1:0)+(onlyVisite?1:0));
setBd("bd2",($("boutique").value?1:0)+(+$("remise").value?1:0)+($("pmax").value?1:0)+($("tri").value!=="remise"?1:0));
setBd("bd3",Object.keys(SZ).length+Object.keys(BR).length+(PROFIL_FILTER?1:0));
var pn=$("pmNote");
if(pn){var sk=Object.keys(SZ);pn.textContent=sk.length===1?"Prix de la taille "+sk[0]+" uniquement":""}
renderPills();
updHomeBtn();
syncUrl();
}
function smartHome(){
if(sheetOpen())closeSheet();
if(drawerOpen())closePanel();
var hasAct=actives().length>0||$("tri").value!=="remise";
if(hasAct){
resetAll();
/* resetAll amène aux résultats : on remonte d'un coup, sans animer depuis
   le bas de la page. */
window.scrollTo({top:0,behavior:"auto"});
}else{
window.scrollTo({top:0,behavior:"smooth"});
}
}
function keepView(force){
var el=$("n");
if(!el)return;
var top=el.getBoundingClientRect().top+window.scrollY-$("bar").offsetHeight-6;
if(top<0)top=0;
if(force||window.scrollY>top)window.scrollTo(0,top);
}
/* Après un filtre, une recherche ou un changement d'onglet, amener les
   résultats sous les yeux : le repère est le titre « Toutes les promos »,
   pas le haut de l'accueil, qui laisse les sections éditoriales au-dessus. */
function scrollToTopResults(){
try{localStorage.removeItem("view")}catch(e){}
var el=$("resH"),bar=$("bar");
if(!el){window.scrollTo(0,0);return}
var target=Math.max(0,el.getBoundingClientRect().top+window.scrollY-(bar?bar.offsetHeight:0)-8);
window.scrollTo({top:target,behavior:"auto"});
}
function drawerOpen(){return $("drawer").className==="open"}
function sheetOpen(){return $("sheet").className==="open"}
// Ouvre la fiche : le focus part sur le bouton de fermeture, toujours visible.
function showSheet(label){
rememberFocus();
var s=$("sheet");
s.setAttribute("role","dialog");
s.setAttribute("aria-modal","true");
s.setAttribute("aria-label",label||"Fenêtre");
s.className="open";
document.body.style.overflow="hidden";
var bx=$("shClose");
if(bx&&bx.focus){try{bx.focus({preventScroll:true})}catch(e){}}
if(hs===0)pushO();
}
function pushO(){try{history.pushState({o:1},"");hs=1}catch(e){}}
function popO(){
if(hs>0){
hs=0;ign=true;
try{history.back()}catch(e){ign=false}
setTimeout(function(){ign=false},600);
}
}
window.addEventListener("popstate",function(){
if(ign){ign=false;return}
hs=0;
if(sheetOpen())hideSheet();
else if(drawerOpen())hidePanel();
});
function togglePanel(){
rememberFocus();
PROFILE_TAB=false;
$("drawer").className="open";
$("fBtn").setAttribute("aria-expanded","true");
document.body.style.overflow="hidden";
$("panel").scrollTop=0;
renderProfileSection();
updBtn();
if(hs===0)pushO();
}
function hidePanel(forceTop){
PROFILE_TAB=false;
$("drawer").className="";
$("fBtn").setAttribute("aria-expanded","false");
document.body.style.overflow="";
updBtn();
if(dirty){
var fz=dirtyF||!!forceTop;
dirty=false;dirtyF=false;
render();
if(forceTop)scrollToTopResults();
else keepView(fz);
}else if(forceTop){
scrollToTopResults();
}
restoreFocus();
}
function closePanel(){
hidePanel();
popO();
}
function openAlertsFromPanel(){hidePanel();openAlerts()}

function showWarn(j){
var msgs=[];
var st=j.statut||{};
var muettes=[];
Object.keys(st).forEach(function(k){
if(st[k].ok===false){muettes.push(k);msgs.push(k+" n’a pas pu être mis à jour (données du "+fdate(st[k].depuis)+")")}
});
/* Même seuil que le chien de garde (3 h) : entre 3 h et 40 h, la page
   affichait « Mis à jour … · Auto 1h » sans réserve alors que le site était
   figé. Au-delà de 6 h, les prix sont explicitement datés. */
var age=(Date.now()-new Date(j.maj).getTime())/3600000;
var heures=Math.max(1,Math.round(age));
/* `maj` date le dernier relevé complet : une boutique muette fige la date
   sans que la collecte soit en panne, il faut le dire autrement. */
if(age>3){
if(muettes.length)msgs.push("Dernier relevé complet il y a "+heures+" h : "+muettes.join(", ")+(muettes.length>1?" n’ont":" n’a")+" pas répondu depuis");
else msgs.push("Données anciennes ("+heures+" h) : la mise à jour automatique semble en panne");
}
if(age>6)msgs.push("Prix relevés il y a "+heures+" h : à vérifier chez la boutique avant d’acheter");
var w=$("warn");
if(msgs.length){w.style.display="";w.innerHTML="⚠ "+msgs.map(esc).join("<br>⚠ ")}
else{w.style.display="none"}
}
function goneFavCount(){
var n=0;
Object.keys(FAV).forEach(function(l){if(!M[l])n++});
return n;
}

function updNewsAndFavBubble(){
var nb=$("newsBubble");
if(!nb)return;
var newCnt=Object.keys(NEWS).length;
var goneCnt=goneFavCount();
var visCnt=onlyVisite?0:Object.keys(BAISSES).length;
if(!newCnt&&!goneCnt&&!visCnt){
nb.style.display="none";
nb.innerHTML="";
return;
}
var txt=[];
if(visCnt)txt.push("<b>"+visCnt+"</b> baisse"+(visCnt>1?"s":"")+" depuis votre dernière visite");
if(newCnt)txt.push("<b>"+newCnt+"</b> nouveauté"+(newCnt>1?"s":""));
if(goneCnt)txt.push("<b>"+goneCnt+"</b> favori"+(goneCnt>1?"s retirés":" retiré"));
var btns=[];
if(visCnt)btns.push('<button type="button" class="nb-btn" id="nbVis">Voir les baisses</button>');
if(visCnt)btns.push('<button type="button" class="nb-btn" id="nbVisSkip">Ignorer</button>');
if(newCnt)btns.push('<button type="button" class="nb-btn" id="nbNew">Voir nouveautés</button>');
if(goneCnt)btns.push('<button type="button" class="nb-btn" id="nbGone">Voir favoris retirés</button>');
nb.style.display="flex";
nb.innerHTML='<div>'+txt.join(" · ")+'</div><div class="news-bubble-actions">'+btns.join("")+'</div>';
}

function getProfData(){
var p=ls("myProf2");
if(p&&typeof p==="object")return {haut:p.haut||"",bas:p.bas||"",chau:p.chau||""};
return {haut:"",bas:"",chau:""};
}

function renderProfileSection(){
var sec=$("profBox");
if(!sec)return;
var saved=getProfData();
var list=PROF_KIND==="haut"?TOP_SIZES:(PROF_KIND==="bas"?PANT_SIZES[PROF_SYS]:SHOE_SIZES);
var activeVal=saved[PROF_KIND]||"";

var badges=[];
if(saved.haut)badges.push("Haut "+saved.haut);
if(saved.bas)badges.push("Bas "+saved.bas);
if(saved.chau)badges.push("Chaussures "+saved.chau);

var sysHtml="";
if(PROF_KIND==="bas"){
sysHtml='<div class="prof-sys-tabs">'+
["EU","UK","US"].map(function(sys){
return '<button type="button" class="chip'+(PROF_SYS===sys?" on":"")+'" data-psys="'+sys+'">'+sys+'</button>';
}).join("")+
'</div>';
}

sec.innerHTML='<div class="prof-block">'+
'<div class="lbl">Mon profil tailles</div>'+
'<div class="s prof-line">'+(badges.length?esc(badges.join(" · ")):"Aucune taille enregistrée")+'</div>'+
'<div class="prof-sub-tabs">'+
'<button type="button" class="chip'+(PROF_KIND==="haut"?" on":"")+'" data-pkind="haut">👕 Hauts</button>'+
'<button type="button" class="chip'+(PROF_KIND==="bas"?" on":"")+'" data-pkind="bas">👖 Bas</button>'+
'<button type="button" class="chip'+(PROF_KIND==="chau"?" on":"")+'" data-pkind="chau">👟 Chaussures</button>'+
'</div>'+
sysHtml+
'<div class="prof-presets">'+
list.map(function(v){
var fullVal=(PROF_KIND==="bas"&&PROF_SYS!=="EU")?(PROF_SYS+" "+v):v;
var isOn=(activeVal===fullVal||activeVal===v);
return '<button type="button" class="chip'+(isOn?" on":"")+'" data-pval="'+esc(fullVal)+'">'+esc(v)+'</button>';
}).join("")+
'</div>'+
(activeVal?'<div class="prow"><button type="button" class="chip" id="clearProf">Effacer ('+esc(activeVal)+')</button></div>':'')+
'<div class="prow"><button type="button" class="chip'+(PROFIL_FILTER?" on":"")+'" id="profFilter">Filtrer tout le catalogue</button></div>'+
'</div>';
}

(function(){
var b=document.createElement("div");b.id="brands";
var sz=$("szLet");sz.parentNode.insertBefore(b,sz);
var w=document.createElement("div");w.id="warn";w.style.display="none";
var n=$("n");n.parentNode.insertBefore(w,n);

var drawerPanel=$("panel");
renderProfileSection();

drawerPanel.addEventListener("click",function(e){
var pk=e.target.closest("[data-pkind]");
if(pk){PROF_KIND=pk.getAttribute("data-pkind");renderProfileSection();return}
var ps=e.target.closest("[data-psys]");
if(ps){PROF_SYS=ps.getAttribute("data-psys");renderProfileSection();return}
var pv=e.target.closest("[data-pval]");
if(pv){
var valP=pv.getAttribute("data-pval");
var prof=getProfData();
var same=(prof[PROF_KIND]===valP);
prof[PROF_KIND]=same?"":valP;
ls("myProf2",prof);
SZ={};
if(!same){
var normP=norm(valP)||valP;
SZ[normP]=1;
if(PROF_KIND==="chau")CAT="chau";
else if(CAT==="chau")CAT="vet";
}
if(PROFIL_FILTER)syncProfFilter();
buildSizes();renderCats();renderProfileSection();apply();
return;
}
if(e.target.closest("#clearProf")){
var prof=getProfData();
var prevVal=prof[PROF_KIND];
prof[PROF_KIND]="";
ls("myProf2",prof);
if(prevVal){
delete SZ[prevVal];
var np=norm(prevVal);
if(np)delete SZ[np];
}
buildSizes();renderProfileSection();apply();
}
if(e.target.closest("#profFilter")){
PROFIL_FILTER=!PROFIL_FILTER;
ls("profFiltre",PROFIL_FILTER);
if(PROFIL_FILTER)syncProfFilter();
else if(!profSizes().length){SZ={};buildSizes()}
renderProfileSection();apply();
}
});

var savedProf=getProfData();
if(savedProf.chau){var nc=norm(savedProf.chau)||savedProf.chau;SZ[nc]=1}
if(savedProf.haut){var nh=norm(savedProf.haut)||savedProf.haut;SZ[nh]=1}
if(savedProf.bas){var nb=norm(savedProf.bas)||savedProf.bas;SZ[nb]=1}

$("newsBubble").addEventListener("click",function(e){
if(e.target.closest("#nbVis")){onlyVisite=true;onlyNew=false;onlyFav=false;syncChips();favCount();apply(true,true)}
if(e.target.closest("#nbVisSkip")){BAISSES={};PRIX_VISITE=null;VISITE_T=0;ls("prix_visite",null);ls("visite",0);updNewsAndFavBubble()}
if(e.target.closest("#nbNew")){onlyNew=true;onlyFav=false;syncChips();favCount();apply(true,true)}
if(e.target.closest("#nbGone")){onlyFav=true;onlyNew=false;syncChips();favCount();apply(true,true)}
});

var s=document.createElement("div");s.id="sheet";
s.innerHTML='<div class="sh-bg"></div><div class="sh-panel"><div class="sh-top"><button type="button" class="sh-x" id="shClose" aria-label="Fermer" onclick="closeSheet()">✕</button></div><div class="sh-body" id="shBody"></div></div>';
document.body.appendChild(s);
s.querySelector(".sh-bg").addEventListener("click",closeSheet);
s.addEventListener("click",function(e){
var szBtn=e.target.closest(".sz-item");
if(szBtn){
var t=szBtn.getAttribute("data-sz");
pickedSize=(pickedSize===t)?"":t;
  renderPickedSizePrice();
  if(cur)setHash(cur,pickedSize);
  return;
}
var rb=e.target.closest("[data-ret]");
if(rb){
var xx=M[cur]||FAV[cur];
if(xx)toggleRetour(xx,rb.getAttribute("data-ret"));
renderPickedSizePrice();
return;
}
var shopRow=e.target.closest(".shop-row");
if(shopRow){
$("boutique").value=shopRow.getAttribute("data-shop")||"";
closeSheet();
apply(true,true);
return;
}
if(e.target.closest("#shFav")){
toggleFavL(cur);
var bt=$("shFav");
if(bt){bt.textContent=FAV[cur]?"♥":"♡"}
return;
}
if(e.target.closest("#shWatch")){
toggleWatch(cur);
var bw=$("shWatch");
if(bw){bw.textContent=WATCH[cur]?"★":"☆"}
return;
}
if(e.target.closest("#shShare")){shareCur();return}
var g=e.target.closest(".al-go");
if(g){
var A=ls("alerts")||[];
var a=A[+g.getAttribute("data-i")];
if(a){closeSheet();applyF(a.f)}
return;
}
var d=e.target.closest(".al-del");
if(d){
var B=ls("alerts")||[];
B.splice(+d.getAttribute("data-i"),1);
ls("alerts",B);
updBell();
openAlerts();
}
});
document.addEventListener("keydown",function(e){
if(e.key==="Escape"){if(sheetOpen())closeSheet();else if(drawerOpen())closePanel();return}
if(sheetOpen())trapFocus(e,$("sheet"));
else if(drawerOpen())trapFocus(e,$("drawer"));
});
})();

function setDens(d){
ls("dens",d);
document.body.classList.toggle("dense",d===3);
Array.prototype.forEach.call(document.querySelectorAll(".dn"),function(b){
b.className="chip dn"+(+b.getAttribute("data-d")===d?" on":"");
});
}
(function(){
var dr=$("dens");
if(!dr)return;
dr.innerHTML='<button type="button" class="chip dn" data-d="2">▦ Normal</button><button type="button" class="chip dn" data-d="3">▩ Compact</button>';
dr.addEventListener("click",function(e){
var b=e.target.closest(".dn");
if(b)setDens(+b.getAttribute("data-d"));
});
setDens(ls("dens")===3?3:2);
})();

$("g").innerHTML=Array(9).join('<div class="card sk"><div class="ph"></div><div class="in"><div class="skl"></div><div class="skl s2"></div></div></div>');

function sig(){return JSON.stringify([curF(),onlyFav,onlyNew,onlyDrop,onlyTop,onlyVisite,$("tri").value])}
function saveView(){
if(!MAJ)return;
ls("view",{t:Date.now(),y:window.scrollY,n:shownN,s:sig(),m:MAJ});
}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")saveView()});
window.addEventListener("pagehide",saveView);
function restoreView(){
var v=ls("view");
if(!v||Date.now()-v.t>1800000||v.m!==MAJ||v.s!==sig())return;
if(!(v.y>300))return;
var guard=0;
while(shownN<v.n&&shownN<L.length&&guard<60){more();guard++}
setTimeout(function(){window.scrollTo(0,v.y)},80);
}

function fetchSizeIndex(){
return fetch("data/tailles_index.json").then(function(r){
if(!r.ok)return {};
return r.json();
}).catch(function(){return {}});
}
function applySizeIndex(j){
IDX={};
if(j&&j.by_link&&typeof j.by_link==="object")IDX=j.by_link;
D.forEach(function(x){delete x._ur;delete x._spm;delete x._sb;delete x._t;delete x._sol});
return IDX;
}
function loadSizeDetail(){
if(DETAIL_P)return DETAIL_P;
DETAIL_P=fetch("data/prix_tailles.json").then(function(r){
if(!r.ok)throw new Error("HTTP "+r.status);
return r.json();
}).then(function(j){
SZ_MAP={};
if(j&&j.by_link&&typeof j.by_link==="object"){
SZ_MAP=j.by_link;
}else if(j&&Array.isArray(j.articles)){
j.articles.forEach(function(a){if(a&&a.lien)SZ_MAP[a.lien]=a});
}
DETAIL_LOADED=true;
D.forEach(function(x){delete x._spm;delete x._sb;delete x._sol});
return SZ_MAP;
}).catch(function(){DETAIL_P=null;return {}});
return DETAIL_P;
}

function loadHistory(){
if(HIST_LOAD)return HIST_LOAD;
HIST_LOAD=fetch("data/history.json").then(function(r){
if(!r.ok)return {};
return r.json();
}).then(function(j){
HIST=(j&&typeof j==="object")?j:{};
return HIST;
}).catch(function(){HIST={};return HIST});
return HIST_LOAD;
}

var chargeLe=0;
function loadPromos(isAuto){
// Seul promos.json bloque le premier rendu : l'index des tailles (1,1 Mo) est
// demandé une fois la grille affichée, puis appliqué sans la recharger.
return fetch("data/promos.json").then(function(r){return r.json()}).then(function(j){
var changed=!MAJ||MAJ!==j.maj;
D=j.items||[];
MAJ=j.maj;
M={};
D.forEach(function(x){
M[x.lien]=x;
catOf(x);
BRN[bkey(x)]=brandOf(x);
x._titleClean=cleanSearchStr((x.marque||"")+" "+(x.nom||""));
x._allClean=cleanSearchStr((x.marque||"")+" "+(x.nom||"")+" "+(x.boutique||"")+" "+((x.cat||[]).join(" ")));
});
chargeLe=Date.now();
buildDup();
FAV=ls("fav")||{};
var snap=ls("snap");
var links=D.map(function(x){return x.lien});
if(!snap){snap={maj:j.maj,links:links,prev:null};ls("snap",snap)}
else if(snap.maj!==j.maj){snap={maj:j.maj,links:links,prev:snap.links};ls("snap",snap)}
calcBaisses();
NEWS={};
if(snap.prev){
hasNew=true;
var p={};snap.prev.forEach(function(l){p[l]=1});
D.forEach(function(x){if(!p[x.lien])NEWS[x.lien]=1});
}
var d=new Date(j.maj);
var ageMaj=Math.max(0,(Date.now()-d.getTime())/3600000);
var relMaj=ageMaj<1?"moins d’une heure":(ageMaj<24?"il y a "+Math.round(ageMaj)+" h":"il y a "+Math.round(ageMaj/24)+" j");
var enPanne=Object.keys(j.statut||{}).filter(function(k){return j.statut[k].ok===false}).length;
$("maj").textContent="Dernier relevé complet le "+d.toLocaleDateString("fr-FR")+" à "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})+" · "+relMaj+(enPanne?" · "+enPanne+" boutique"+(enPanne>1?"s":"")+" en échec":"");
if(!isAuto){
var bs=[];D.forEach(function(x){if(bs.indexOf(x.boutique)<0)bs.push(x.boutique)});
bs.forEach(function(b){var o=document.createElement("option");o.value=b;var st=(j.statut||{})[b];var age="";if(st&&st.depuis){var ah=Math.max(0,(Date.now()-new Date(st.depuis).getTime())/3600000);age=ah<1?" (<1 h)":(ah<24?" ("+Math.round(ah)+" h)":" ("+Math.round(ah/24)+" j)");}o.textContent=b+age;$("boutique").appendChild(o)});
}
if(!hasNew)$("cNew").style.display="none";
showWarn(j);
updNewsAndFavBubble();
HIDDEN_BRANDS=ls("hiddenBrands")||{};
WATCH=ls("watch")||{};
if(!isAuto){var hasUrlParams=/[?&](cat|type|gen|styl|b=|r=|pm=|q=|sz=|br=|f=)/.test(location.search);if(!hasUrlParams)loadPrefs();fromUrl()}
if(PROFIL_FILTER)syncProfFilter();
renderCats();renderProfileSection();buildSizes();buildBrands();favCount();renderHome();renderProfiles();
if(changed||!isAuto)apply(true);
updBell();
if(!isAuto)restoreView();
openFromHash();
if(!isAuto)importSharedFavs();
if(!isAuto)noterVisite();
document.dispatchEvent(new CustomEvent("promos:maj",{detail:{maj:j.maj}}));
annotateBasSuivi();
renderSelection();
/* Les tailles arrivent après le premier rendu : les cartes et les filtres sont
   redessinés à ce moment-là, sans recharger promos.json ni remonter la page. */
return fetchSizeIndex().then(function(jidx){
applySizeIndex(jidx);
buildSizes();
/* draw() repart à PER cartes : on redéplie celles déjà chargées, sinon
   l'index tronque la grille d'une position restaurée ou d'un défilement
   entamé pendant son téléchargement. */
var garde=0,n=shownN;
apply(true);
while(shownN<n&&shownN<L.length&&garde++<60)more();
});
});
}

/* L'historique (708 Ko) n'arrive qu'après la grille : badges 90 jours et sélection. */
(function(){
function run(){loadHistory().then(function(){annotateBasSuivi();renderSelection();renderTrending()})}
if("requestIdleCallback" in window)requestIdleCallback(run,{timeout:3500});
else setTimeout(run,1500);
})();

chargerVisite();
/* Cache optionnel de la fiche : les descriptions (95 Ko) ne sont demandées
   qu'à l'ouverture d'une fiche, par paintMot, pour ne pas peser sur le premier
   écran. histoires.json reste chargé ici : il est minuscule. */
loadHistoiresExtra();
loadPromos(false).catch(function(){
$("g").innerHTML="";
$("maj").textContent="Données introuvables : nouvelle tentative en cours…";
/* Réessai borné : un réseau qui manque une fois au démarrage ne doit pas
   laisser la page vide jusqu'au prochain rechargement manuel. */
var essais=0;
(function relancer(){
if(essais++>=2)return;
setTimeout(function(){
loadPromos(false).catch(relancer);
},4000*essais);
})();
});

setInterval(function(){
if(document.visibilityState==="visible"&&!drawerOpen()&&!sheetOpen()){
loadPromos(true).catch(function(){});
}
},3600000);

/* Revenir sur l'onglet après un moment le remet à jour sans action : la
   collecte tourne chaque heure, mais la copie affichée peut dater d'hier. */
document.addEventListener("visibilitychange",function(){
if(document.visibilityState!=="visible")return;
if(!chargeLe||Date.now()-chargeLe<900000)return;
if(drawerOpen()||sheetOpen())return;
loadPromos(true).catch(function(){});
});

function favCount(){$("cFav").textContent="♥ "+Object.keys(FAV).length;$("cFav").className="fbtn"+(onlyFav?" on":"")}
/* Une recherche se lit dans la grille : on y va dès qu'un mot est saisi,
   sinon le champ, collé en haut, semble ne rien faire. */
function onSearch(){clearTimeout(tm);tm=setTimeout(function(){apply(true,!!$("q").value.trim())},100)}
function apply(soft,forceTop){updBtn();savePrefs();draw(soft,forceTop)}
function toggleFav2(){onlyFav=!onlyFav;favCount();apply()}
function toggleNew(){onlyNew=!onlyNew;syncChips();apply()}
function toggleDrop(){onlyDrop=!onlyDrop;syncChips();apply()}
function toggleTop(){onlyTop=!onlyTop;syncChips();apply()}
function toggleRE(){onlyRE=!onlyRE;syncChips();apply()}
function toggleVisite(){onlyVisite=!onlyVisite;syncChips();apply()}
function toggleWatchFilter(){onlyWatch=!onlyWatch;syncChips();apply()}
function toggleWatch(l){
if(!l)return;
if(WATCH[l])delete WATCH[l];else WATCH[l]=1;
ls("watch",WATCH);
var b=document.querySelector('.watchbtn[data-l="'+CSS.escape(l)+'"]');
if(b)b.textContent=WATCH[l]?"★":"☆";
}

function resetAll(){
$("q").value="";$("pmax").value="";
$("boutique").value="";$("remise").value="0";$("tri").value="remise";
SZ={};BR={};CAT="all";GEN="all";TYPE="all";STYL="all";TYPE_MORE=false;SYS="EU";BRQ="";onlyFav=false;onlyNew=false;onlyDrop=false;onlyTop=false;onlyRE=false;onlyVisite=false;
PROFIL_FILTER=false;ls("profFiltre",false);
syncChips();
renderCats();renderProfileSection();buildSizes();buildBrands();favCount();
if(drawerOpen()){
dirty=true;dirtyF=true;
updBtn();savePrefs();compute();updRes();
hidePanel(true);
popO();
}else{
apply(true,true);
scrollToTopResults();
}
}

$("pills").addEventListener("click",function(e){
var p=e.target.closest(".pl2");
if(!p)return;
var k=p.getAttribute("data-k"),v=p.getAttribute("data-v");
if(k==="all"){resetAll();return}
if(k==="q")$("q").value="";
else if(k==="cat"){CAT="all";TYPE_MORE=false;pruneSZBR();renderCats();buildSizes();buildBrands()}
else if(k==="gen")GEN="all";
else if(k==="type"){TYPE="all";renderCats()}
else if(k==="b")$("boutique").value="";
else if(k==="r")$("remise").value="0";
else if(k==="pm")$("pmax").value="";
else if(k==="sz"){delete SZ[v];buildSizes()}
else if(k==="br"){delete BR[v];buildBrands()}
else if(k==="re")onlyRE=false;
else if(k==="new")onlyNew=false;
else if(k==="drop")onlyDrop=false;
else if(k==="top")onlyTop=false;
else if(k==="vis")onlyVisite=false;
else if(k==="sty"){STYL="all";renderStyles();renderStyleTiles()}
else if(k==="fav"){onlyFav=false;favCount()}
else if(k==="prof"){PROFIL_FILTER=false;ls("profFiltre",false);renderProfileSection()}
syncChips();
apply();
});

$("cats").addEventListener("click",function(e){
var b=e.target.closest(".catb");
if(b)setCat(b.getAttribute("data-c"));
});
var catBar=$("catBar");
if(catBar)catBar.addEventListener("click",function(e){
var b=e.target.closest(".catq");
if(b)setCat(b.getAttribute("data-c"));
});
$("gens").addEventListener("click",function(e){
var b=e.target.closest(".genb");
if(!b)return;
GEN=b.getAttribute("data-g");
renderGens();
apply();
});
$("panel").addEventListener("click",function(e){
var ty=e.target.closest(".tyb");
if(ty){TYPE=ty.getAttribute("data-t")||"all";renderCats();apply();return}
var sy=e.target.closest(".styb");
if(sy){STYL=sy.getAttribute("data-sty")||"all";renderStyles();apply();return}
var s=e.target.closest(".sz");
if(s){
var k=s.getAttribute("data-s");
if(SZ[k]){delete SZ[k];s.classList.remove("on")}else{SZ[k]=1;s.classList.add("on")}
s.setAttribute("aria-pressed",SZ[k]?"true":"false");
apply();return;
}
var bh=e.target.closest(".brand-hide");
if(bh){
var hk=bh.getAttribute("data-hide");
if(HIDDEN_BRANDS[hk])delete HIDDEN_BRANDS[hk];else HIDDEN_BRANDS[hk]=1;
ls("hiddenBrands",HIDDEN_BRANDS);
renderBrandList();
apply();
return;
}
var br=e.target.closest(".brand-row");
if(br){
var bk=br.getAttribute("data-b");
if(BR[bk]){delete BR[bk]}else{BR[bk]=1}
renderBrandList();
apply();return;
}
var y=e.target.closest(".sys");
if(y){SYS=y.getAttribute("data-y");buildSizes();}
});
$("panel").addEventListener("input",function(e){
if(e.target.id==="brandSearch"){
BRQ=e.target.value;
renderBrandList();
}
});

window.addEventListener("hashchange",function(){
if(location.hash.indexOf("#p=")===0){if(!sheetOpen())openFromHash()}
else if(sheetOpen())hideSheet();
});

/* Recherche tolérante : accents déjà retirés, pluriels ramenés au singulier,
   synonymes usuels du vestiaire, et un nombre cherché correspond aussi à une taille. */
var SYN={
"chaussure":"sneaker shoe basket trainer","chaussures":"sneaker shoe basket sneakers",
"basket":"chaussure sneaker shoe","baskets":"chaussure sneaker shoes",
"sneaker":"chaussure shoe basket","sneakers":"chaussure shoes baskets",
"trainer":"sneaker chaussure","trainers":"sneaker chaussure",
"tshirt":"tee shirt","teeshirt":"tshirt tee","tee":"tshirt shirt",
"sweat":"sweatshirt hoodie","sweatshirt":"sweat hoodie","hoodie":"sweat sweatshirt",
"pantalon":"pants trousers","pantalons":"pants trousers","jean":"denim jeans","jeans":"denim jean",
"veste":"jacket coat","manteau":"coat jacket parka","pull":"jumper sweater knit",
"casquette":"cap hat","bonnet":"beanie hat","chapeau":"hat cap",
"sac":"bag backpack","sacoche":"bag pouch","chaussettes":"socks","chaussette":"socks",
"ceinture":"belt","chemise":"shirt","short":"shorts","soulier":"sneaker chaussure"
};
function searchVariants(t){
var out=[t];
var st=(t.length>4&&/s$/.test(t))?t.slice(0,-1):t;
if(st!==t)out.push(st);
var syn=SYN[t]||SYN[st];
if(syn)syn.split(" ").forEach(function(a){if(a&&out.indexOf(a)<0)out.push(a)});
return out;
}
function searchScore(x,rawQ,relax){
var cq=cleanSearchStr(rawQ);
if(!cq)return 1;
var terms=cq.split(/\s+/).filter(Boolean);
var allStr=x._allClean||cleanSearchStr((x.marque||"")+" "+(x.nom||"")+" "+(x.boutique||""));
var titleStr=x._titleClean||cleanSearchStr((x.marque||"")+" "+(x.nom||""));
var sizes=null,hits=0;

for(var i=0;i<terms.length;i++){
var vars=searchVariants(terms[i]);
var hit=false;
for(var j=0;j<vars.length&&!hit;j++){
if(fuzzyHas(allStr,vars[j]))hit=true;
}
if(!hit&&/^\d{2}(?:[.,]5)?$/.test(terms[i])){
if(!sizes)sizes=getT(x).map(function(s){return String(s).toLowerCase()});
var n=terms[i].replace(",",".");
if(sizes.indexOf(n)>=0||sizes.indexOf(n+" 1/3")>=0)hit=true;
}
if(!hit){
if(relax)continue;
return 0;
}
hits++;
}
if(relax&&!hits)return 0;

var score=relax?0:1;
if(titleStr.indexOf(cq)>=0)score+=50;
terms.forEach(function(t){
var best=0;
searchVariants(t).forEach(function(v){
if((" "+titleStr+" ").indexOf(" "+v+" ")>=0)best=Math.max(best,15);
else if(fuzzyHas(titleStr,v))best=Math.max(best,8);
});
score+=best||2;
});
return score;
}

function curF(){
var pm=parseFloat($("pmax").value);
return {q:$("q").value.trim(),cat:CAT,type:TYPE,gen:GEN,styl:STYL,b:$("boutique").value,r:+$("remise").value,pm:isNaN(pm)?null:pm,sz:Object.keys(SZ),br:Object.keys(BR),re:onlyRE};
}
function pass(x,F,relax){
if(F.cat!=="all"&&catOf(x)!==F.cat)return false;
if(typeof HIDDEN_BRANDS!=="undefined"&&typeof bkey==="function"&&HIDDEN_BRANDS[bkey(x)])return false;
if(F.type&&F.type!=="all"&&typeOf(x)!==F.type)return false;
if(F.gen&&F.gen!=="all"&&genOf(x)!==F.gen)return false;
if(F.styl&&F.styl!=="all"&&styleOf(x)!==F.styl)return false;
if(F.b&&x.boutique!==F.b)return false;
if(x.remise<F.r)return false;
if(F.pm!=null){
if(pxOf(x)>F.pm)return false;
}
if(F.re&&RE_OK.indexOf(x.boutique)<0)return false;
if(F.br.length&&F.br.indexOf(bkey(x))<0)return false;
if(F.sz.length){
var t=getT(x);
if(!F.sz.some(function(s){return t.indexOf(s)>=0}))return false;
}
if(F.q){
var sc=searchScore(x,F.q,relax);
if(!sc)return false;
x._qScore=sc;
}else{
x._qScore=0;
}
return true;
}
function applyF(F){
$("q").value=F.q||"";
$("pmax").value=F.pm==null?"":F.pm;
$("boutique").value=F.b||"";
$("remise").value=String(F.r||0);
CAT=F.cat||"all";
TYPE=(F.type&&TY_NAME[F.type])?F.type:"all";
GEN=(F.gen&&GEN_NAMES[F.gen])?F.gen:"all";
STYL=(F.styl&&STY_NAME[F.styl])?F.styl:"all";
SZ={};(F.sz||[]).forEach(function(s){SZ[s]=1});
BR={};(F.br||[]).forEach(function(b){BR[b]=1});
onlyRE=!!F.re;onlyFav=false;onlyNew=false;onlyDrop=false;onlyTop=false;onlyVisite=false;
syncChips();
renderCats();renderProfileSection();buildSizes();buildBrands();favCount();apply();
}
function compute(relax){
var F=curF();
var tri=$("tri").value;
var base=onlyFav?Object.keys(FAV).map(function(l){return M[l]||Object.assign({},FAV[l],{gone:true})}):D;
L=base.filter(function(x){
if(onlyNew&&!NEWS[x.lien])return false;
if(onlyDrop&&!isDrop(x))return false;
if(onlyTop&&x.inf)return false;
if(onlyVisite&&!BAISSES[x.lien])return false;
if(onlyWatch&&!WATCH[x.lien])return false;
return pass(x,F,relax);
});
L.sort(function(a,c){
if(F.q&&(c._qScore||0)!==(a._qScore||0)){
return (c._qScore||0)-(a._qScore||0);
}
if(tri==="pepite"){
return (c.remise*1.5-(c.prix/10))-(a.remise*1.5-(a.prix/10));
}
if(onlyTop)return c.remise-a.remise;
if(tri==="prix"){
return pxOf(a)-pxOf(c);
}
if(tri==="prixd"){
return Object.keys(SZ).length===1?pxOf(c)-pxOf(a):shoePriceBounds(c).max-shoePriceBounds(a).max;
}
return c.remise-a.remise;
});
if(DEDUP){
var seenG={};
L=L.filter(function(x){
var g=x._gid;
if(!g)return true;
if(seenG[g])return false;
seenG[g]=1;
return true;
});
}
if(onlyTop)L=L.slice(0,30);
}
function updRes(){
var sr=$("showRes");
if(sr)sr.textContent="Voir "+L.length+" résultat"+(L.length>1?"s":"");
}
function draw(soft,forceTop){
compute();
var exact=L.length;
RELAX=false;
/* Aucun résultat exact : on propose les articles qui partagent au moins un
   terme plutôt qu'un écran vide. La requête reste notée comme infructueuse. */
if(!exact&&$("q").value.trim()){
compute(true);
RELAX=L.length>0;
logVide($("q").value);
}
updRes();
if(drawerOpen()){
dirty=true;
if(!soft)dirtyF=true;
return;
}
render();
if(forceTop)scrollToTopResults();
else keepView(!soft);
}

var sb=$("selBlock");
if(sb)sb.addEventListener("click",function(e){
var it=e.target.closest(".sel-item");
if(it)openSheet(it.getAttribute("data-l"));
});

$("g").addEventListener("click",function(e){
var btn=e.target.closest(".fav");
if(btn){
var l=btn.getAttribute("data-l");
toggleFavL(l);
if(onlyFav){var y=window.scrollY;draw(true);window.scrollTo(0,y)}
else{
btn.className="fav"+(FAV[l]?" on":"");
btn.textContent=FAV[l]?"♥":"♡";
}
return;
}
/* Toute la carte ouvre la fiche : l'image, mais aussi la zone noire (marque,
   nom, prix, tailles). Seul « Voir l'offre » garde son lien boutique. */
var card=e.target.closest(".card");
if(card&&!e.target.closest(".offer")){
e.preventDefault();
openSheet(card.getAttribute("data-l"));
}
});

/* --- Accueil éditorial, filtres rapides, barre mobile ----------------- */
function syncQuick(){
var r=+($("remise")?$("remise").value:0);
Array.prototype.forEach.call(document.querySelectorAll("#quickF .qf"),function(b){
b.classList.toggle("on",+b.getAttribute("data-r")===r);
});
}
/* L'onglet actif suit la vue réelle : favoris, recherche en cours, filtres de
   catégorie, sinon l'accueil. Le profil n'est actif que tant que son tiroir
   est ouvert. */
function updTabs(){
var nav="home";
if(onlyFav)nav="fav";
else if($("q")&&$("q").value.trim())nav="search";
else if(actives().length)nav="cats";
if(PROFILE_TAB&&drawerOpen())nav="profile";
var ids={home:"bnHome",search:"bnSearch",fav:"bnFav",cats:"bnCats",profile:"bnProfile"};
Object.keys(ids).forEach(function(k){
var b=document.getElementById(ids[k]);
if(b)b.classList.toggle("on",nav===k);
});
}
(function(){
var qf=$("quickF");
if(qf)qf.addEventListener("click",function(e){
var b=e.target.closest(".qf");
if(!b)return;
$("remise").value=b.getAttribute("data-r");
apply(true);
});
/* Bandeau piloté par data/promo_band.json : plus de texte saisonnier codé en
   dur (le « Black Friday » restait affiché toute l’année). Fichier absent ou
   vide = pas de bandeau. */
var band=$("promoBand");
if(band){
if(ls("promoOff")===1)band.remove();
else fetch("data/promo_band.json").then(function(r){return r.ok?r.json():null}).then(function(b){
var t=b&&typeof b.texte==="string"?b.texte.trim():"";
if(!t){band.remove();return}
var fin=b.jusqua?new Date(b.jusqua):null;
if(fin&&!isNaN(fin)&&fin<new Date()){band.remove();return}
$("promoText").textContent=t;
band.hidden=false;
$("promoX").addEventListener("click",function(){ls("promoOff",1);band.remove()});
}).catch(function(){band.remove()});
}
function tab(id,fn){var b=document.getElementById(id);if(b)b.addEventListener("click",fn)}
tab("bnHome",function(){PROFILE_TAB=false;resetAll();window.scrollTo({top:0,behavior:"auto"})});
tab("bnSearch",function(){window.scrollTo({top:0,behavior:"smooth"});var q=$("q");if(q)setTimeout(function(){q.focus({preventScroll:true})},260)});
tab("bnFav",function(){onlyFav=true;onlyNew=onlyDrop=onlyTop=onlyVisite=false;syncChips();favCount();apply(true,true)});
tab("bnCats",function(){var t=$("catTiles");if(t)t.scrollIntoView({behavior:"smooth",block:"center"})});
tab("bnProfile",function(){
if(!drawerOpen())togglePanel();
PROFILE_TAB=true;
updTabs();
setTimeout(function(){
var p=$("profBox"),panel=$("panel");
if(!p||!panel)return;
/* Le bloc est replié dans sa section : on l'ouvre, puis on y amène le
   tiroir lui-même, pas la page derrière. */
var d=p.closest("details");
if(d&&!d.open)d.open=true;
panel.scrollTop+=p.getBoundingClientRect().top-panel.getBoundingClientRect().top-10;
},180);
});
})();
/* « Dans le même univers » et le trending ouvrent une fiche. */
document.addEventListener("click",function(e){
var it=e.target.closest(".same-item")||e.target.closest(".trend-item");
if(it)openSheet(it.getAttribute("data-l"));
});
var styleRail=$("styleTiles");
if(styleRail)styleRail.addEventListener("click",function(e){
var b=e.target.closest(".tile");
if(b)homeStyle(b.getAttribute("data-sty"));
});

window.addEventListener("scroll",function(){
if(raf)return;
raf=requestAnimationFrame(function(){
raf=0;
var s=window.scrollY>700;
if(s!==topOn){topOn=s;$("top").style.display=s?"block":"none"}
updTraveller();
var sp=document.querySelector(".wordmark-spread");
if(sp&&!REDUCED){
var vh=window.innerHeight||800;
var q=Math.max(0,Math.min(1,window.scrollY/vh));
sp.style.transform="translateY("+(16+q*22).toFixed(1)+"%)";
sp.style.opacity=(1-q*.55).toFixed(2);
}
});
},{passive:true});
window.addEventListener("resize",function(){updTraveller()},{passive:true});

/* --- Navigation ------------------------------------------------------- */
function backTop(){window.scrollTo({top:0,behavior:"smooth"})}
function goResults(){
var el=$("n"),bar=$("bar");
var y=el?el.getBoundingClientRect().top+window.scrollY-(bar?bar.offsetHeight:0)-10:0;
try{window.scrollTo({top:Math.max(0,y),behavior:"smooth"})}catch(e){window.scrollTo(0,Math.max(0,y))}
}

/* --- Produit voyageur : un seul article déplacé au défilement ---------- */
var TRAV=null,REDUCED=false;
try{REDUCED=window.matchMedia("(prefers-reduced-motion:reduce)").matches}catch(e){}
var TSTOPS=[[0,62,30,-7,1,1],[0.34,71,23,3,1.05,1],[0.62,53,15,-4,0.86,0.6],[0.86,43,8,2,0.66,0]];
function initTraveller(){
if(REDUCED||TRAV)return;
var el=$("traveller");
if(!el)return;
var pick=null;
for(var i=0;i<L.length;i++){if(L[i]&&L[i].image){pick=L[i];break}}
if(!pick)return;
var img=$("travImg");
if(!img)return;
img.src=thumb(pick.image,600);
TRAV=el;
updTraveller();
}
function updTraveller(){
if(!TRAV)return;
var vh=window.innerHeight||800;
var p=Math.max(0,Math.min(1,window.scrollY/(vh*0.95)));
var a=TSTOPS[0],b=TSTOPS[TSTOPS.length-1];
for(var i=0;i<TSTOPS.length-1;i++){
if(p>=TSTOPS[i][0]&&p<=TSTOPS[i+1][0]){a=TSTOPS[i];b=TSTOPS[i+1];break}
}
var t=(p-a[0])/((b[0]-a[0])||1);
t=t<0?0:t>1?1:t;
t=t*t*(3-2*t);
var x=a[1]+(b[1]-a[1])*t,y=a[2]+(b[2]-a[2])*t,r=a[3]+(b[3]-a[3])*t,s=a[4]+(b[4]-a[4])*t,o=a[5]+(b[5]-a[5])*t;
TRAV.style.transform="translate3d("+x.toFixed(2)+"vw,"+y.toFixed(2)+"vh,0) rotate("+r.toFixed(2)+"deg) scale("+s.toFixed(3)+")";
TRAV.style.opacity=o.toFixed(3);
TRAV.style.visibility=o<0.03?"hidden":"visible";
}

/* --- Apparition discrète des sections au défilement --------------------
   Les sections sont masquées par la classe `reveal` posée ici seulement :
   sans JavaScript, ou avec un mouvement réduit, elles restent visibles. */
function initReveal(){
if(REDUCED||!("IntersectionObserver" in window))return;
var list=document.querySelectorAll(".home-sec");
if(!list.length)return;
var watch=new IntersectionObserver(function(entries){
entries.forEach(function(en){
if(en.isIntersecting){en.target.classList.add("in");watch.unobserve(en.target)}
});
},{rootMargin:"0px 0px -6% 0px"});
Array.prototype.forEach.call(list,function(s){s.classList.add("reveal");watch.observe(s)});
}
try{initReveal()}catch(e){}

/* --- Courbe d'historique tracée à l'ouverture -------------------------- */
function drawSpark(){
var p=document.querySelector("#shBody .spark path");
if(!p||!p.getTotalLength)return;
try{
var len=p.getTotalLength();
p.style.strokeDasharray=len;
p.style.strokeDashoffset=len;
p.getBoundingClientRect();
p.style.transition="stroke-dashoffset 2s cubic-bezier(.2,.7,.3,1)";
p.style.strokeDashoffset=0;
}catch(e){}
}

function showVersionBanner(){
if($("verBar"))return;
var b=document.createElement("div");
b.id="verBar";
b.innerHTML="<span>Nouvelle version du site.</span><button type=\"button\">Recharger</button>";
b.querySelector("button").addEventListener("click",function(){location.reload()});
document.body.appendChild(b);
}
if("serviceWorker" in navigator){
window.addEventListener("load",function(){
var hadCtrl=!!navigator.serviceWorker.controller;
navigator.serviceWorker.register("sw.js").catch(function(){});
navigator.serviceWorker.addEventListener("controllerchange",function(){
if(hadCtrl)showVersionBanner();
hadCtrl=true;
});
});
}
