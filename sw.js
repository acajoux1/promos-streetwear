var V="promos-d6b42c28";
// Ne pas précacher les gros JSON : l’installation du service worker ne doit pas
// échouer lorsque les données produits dépassent le quota de cache disponible.
var SHELL=["./","index.html","app.js","veille.js","style.css","manifest.json","methode.html","etat.html","fonts/archivo-400.woff2","fonts/archivo-700.woff2","icone-192.png","img/story-rue.jpg","img/story-anime.jpg","img/story-skate.jpg","img/story-vente.jpg","img/story-basket.jpg"];
// Précachés à part : la version du cache ne suit que la coquille, donc ces
// fichiers changent à chaque relevé sans créer de nouveau cache. Ils rendent
// l’application réellement consultable hors ligne.
var HORS_LIGNE=["data/promos-top.json","data/etat.json"];

self.addEventListener("install",function(e){
  e.waitUntil(caches.open(V).then(function(c){
    // Fichier par fichier : un seul échec ne condamne plus toute l’installation,
    // et le service worker peut prendre la main dès que la coquille est là.
    return Promise.all(SHELL.concat(HORS_LIGNE).map(function(u){
      return c.add(u).catch(function(){});
    }));
  }).then(function(){return self.skipWaiting()}));
});

self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==V}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});

// Clic sur une notification de veille : ramener l’onglet existant sur la fiche.
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  var url=(e.notification.data&&e.notification.data.url)||"./";
  var base=url.split("#")[0];
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){
      var c=cs[i];
      if(c.url.indexOf(base)===0){
        if(c.navigate){try{c.navigate(url)}catch(err){}}
        return c.focus();
      }
    }
    if(self.clients.openWindow)return self.clients.openWindow(url);
  }));
});

/* Réseau d’abord, avec une vraie annulation au bout de 10 s : sans cela la
   requête continuait en arrière-plan et la copie en cache pouvait arriver
   après le repli hors ligne. */
function reseauDAbord(req,options,delai){
  var ctrl=new AbortController();
  var t=setTimeout(function(){ctrl.abort()},delai||10000);
  var opt=Object.assign({signal:ctrl.signal},options||{});
  return fetch(req,opt).then(function(res){
    clearTimeout(t);
    return res;
  },function(err){
    clearTimeout(t);
    throw err;
  });
}

self.addEventListener("fetch",function(e){
  var r=e.request;
  if(r.method!=="GET")return;
  var u=new URL(r.url);
  if(u.origin!==location.origin)return;

  // Les JSON sont toujours demandés au réseau en premier. En cas d'échec,
  // utiliser la dernière copie effectivement mise en cache.
  if(/(?:promos|prix_tailles|tailles_index|history|sante)\.json$/.test(u.pathname)){
    e.respondWith(
      reseauDAbord(r,{cache:"no-store"},10000).then(function(res){
        if(!res.ok)throw new Error("HTTP "+res.status);
        var copy=res.clone();
        caches.open(V).then(function(c){c.put(u.pathname,copy);});
        return res;
      }).catch(function(){
        return caches.match(u.pathname).then(function(hit){
          return hit||new Response("Données hors ligne indisponibles",{
            status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}
          });
        });
      })
    );
    return;
  }

  // Réseau d'abord pour les fichiers de l'application afin qu'une mise à jour
  // soit visible dès que GitHub Pages sert la nouvelle version.
  e.respondWith(reseauDAbord(r,{cache:"no-cache"},10000).then(function(res){
    if(res.ok){var copy=res.clone();caches.open(V).then(function(c){c.put(r,copy);});}
    return res;
  }).catch(function(){return caches.match(r,{ignoreSearch:true});}));
});
