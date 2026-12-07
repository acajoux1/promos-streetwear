/* Moteur de la veille : les deux contrôles qui ne demandent que des nombres
   (seuil de prix atteint, taille revenue en stock). La page et le service
   worker s'en servent tous les deux — chargé par `<script>` dans index.html et
   par `importScripts` dans sw.js — pour qu'une même alerte sonne pareil au
   premier plan et en arrière-plan, et pour n'avoir qu'un seul endroit à
   corriger. Les repères `vus` sont lus ici : une alerte déjà signalée n'est
   jamais renvoyée, quel que soit celui des deux qui l'a signalée. */
(function(g){
function f(n){return Number(n).toFixed(2).replace(".",",")+" €"}
function alertes(o){
var seuils=o.seuils||{},retours=o.retours||{},vus=o.vus||{};
var article=o.article||function(){return null};
var taille=o.taille||function(){return 0};
var out=[];
Object.keys(seuils).forEach(function(l){
var s=seuils[l],x=article(l);
if(!x||!s||!(s.prix>0))return;
if(!(x.prix<=s.prix))return;
var k="s:"+l+":"+x.prix;
if(vus[k])return;
out.push({t:"Seuil atteint",b:x.nom+" à "+f(x.prix)+" (objectif "+f(s.prix)+")",l:l,k:k});
});
Object.keys(retours).forEach(function(l){
var x=article(l);
if(!x)return;
Object.keys(retours[l]||{}).forEach(function(sz){
if(!(taille(l,sz)>0))return;
var k="r:"+l+":"+sz;
if(vus[k])return;
out.push({t:"Retour en stock",b:x.nom+" — taille "+sz+" de nouveau disponible",l:l,k:k});
});
});
return out;
}
var api={alertes:alertes};
if(typeof module==="object"&&module.exports)module.exports=api;
g.VeilleMoteur=api;
})(typeof self!=="undefined"?self:globalThis);
