importScripts("veille-moteur.js");

var V="promos-b2095030";
// Ne pas précacher les gros JSON : l’installation du service worker ne doit pas
// échouer lorsque les données produits dépassent le quota de cache disponible.
var SHELL=["./","index.html","app-accueil.js","app-fiche.js","app.js","veille.js","veille-moteur.js","style.css","manifest.json","methode.html","etat.html","fonts/archivo-400.woff2","fonts/archivo-700.woff2","icone-192.png","img/story-rue.jpg","img/story-anime.jpg","img/story-skate.jpg","img/story-vente.jpg","img/story-basket.jpg"];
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
    // « veille » garde la configuration de la veille (seuils, tailles suivies,
    // marques déjà notifiées) : elle survit aux mises à jour du cache.
    return Promise.all(ks.filter(function(k){return k!==V&&k!=="veille"}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});

/* --- Veille autonome ---------------------------------------------------
   Le site statique ne peut pas se réveiller seul, mais une application
   installée sur un navigateur qui gère Periodic Background Sync peut être
   réveillée par le système. On y refait alors les deux contrôles qui ne
   demandent que des nombres : seuil de prix atteint, taille revenue en stock.
   Les alertes enregistrées (requête + filtres) restent au premier plan. */
function lireConfig(){
  if(!self.caches)return Promise.resolve(null);
  return caches.open("veille").then(function(c){return c.match("veille.json")}).then(function(r){
    return r?r.json():null;
  }).catch(function(){return null});
}
function ecrireConfig(cfg){
  if(!self.caches)return Promise.resolve();
  return caches.open("veille").then(function(c){
    return c.put("veille.json",new Response(JSON.stringify(cfg),{headers:{"Content-Type":"application/json"}}));
  }).catch(function(){});
}
function verifierEnFond(){
  return lireConfig().then(function(cfg){
    if(!cfg)return;
    var seuils=cfg.seuils||{};
    var retours=cfg.retours||{};
    if(!Object.keys(seuils).length&&!Object.keys(retours).length)return;
    return Promise.all([
      fetch("data/promos.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
      fetch("data/tailles_index.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})
    ]).then(function(res){
      var promos=res[0],index=res[1];
      if(!promos||!Array.isArray(promos.items))return;
      var parLien={};promos.items.forEach(function(x){parLien[x.lien]=x});
      var idx=(index&&index.by_link)||{};
      var vus=cfg.vus||{};
      // Même logique que le premier plan (veille-moteur.js) : la page et le
      // réveil en arrière-plan ne peuvent pas signaler deux choses différentes.
      var out=self.VeilleMoteur.alertes({
        seuils:seuils,
        retours:retours,
        vus:vus,
        article:function(l){return parLien[l]},
        taille:function(l,sz){var e=idx[l];return e&&e.p?e.p[sz]:0}
      });
      return out.slice(0,4).reduce(function(p,n){
        return p.then(function(){
          vus[n.k]=Date.now();
          return self.registration.showNotification(n.t,{body:n.b,tag:n.l,icon:"icone-192.png",badge:"icone-192.png",data:{url:"./#p="+encodeURIComponent(n.l)}}).catch(function(){});
        });
      },Promise.resolve()).then(function(){
        if(!out.length)return;
        cfg.vus=vus;
        return ecrireConfig(cfg);
      });
    });
  }).catch(function(){});
}
self.addEventListener("periodicsync",function(e){
  if(e.tag==="veille-promos")e.waitUntil(verifierEnFond());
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

  // Les JSON de data/ sont toujours demandés au réseau en premier, mais avec
  // revalidation (« no-cache ») : le 304 laisse GitHub Pages répondre sans
  // retélécharger un fichier inchangé. En cas d'échec, utiliser la dernière
  // copie mise en cache. Clé de cache = chemin sans requête : une URL
  // horodatée créait une entrée de plus à chaque passage.
  if(/\/data\/[^/]+\.json$/.test(u.pathname)){
    e.respondWith(
      reseauDAbord(r,{cache:"no-cache"},10000).then(function(res){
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
    if(res.ok){var copy=res.clone();caches.open(V).then(function(c){c.put(u.pathname,copy);});}
    return res;
  }).catch(function(){return caches.match(u.pathname);}));
});
