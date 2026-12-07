/* Harnais de test : charge veille.js dans un faux navigateur et appelle sa
   vérification de premier plan (W.Veille.verifier), puis recommence avec un
   moteur espion pour voir ce que la page lui transmet, et enfin avec une alerte
   à filtres et deux offres comparées pour les deux contrôles qui restent dans
   veille.js. Imprime du JSON.
   Appelé par tests/test_veille_page.py, jamais par le site. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const racine = path.join(__dirname, "..");
const lire = (nom) => fs.readFileSync(path.join(racine, nom), "utf8");

/* Mêmes cas que le réveil en arrière-plan : un seuil atteint, un seuil non
   atteint, une taille revenue en stock, une taille toujours épuisée. */
const SEUILS = {
  a1: { prix: 80, nom: "Sneaker A" },
  a3: { prix: 50, nom: "Casquette C" },
};
const RETOURS = { a2: { 42: { nom: "Sweat B" }, 41: { nom: "Sweat B" } } };
const ARTICLES = {
  a1: { lien: "a1", nom: "Sneaker A", prix: 70 },
  a2: { lien: "a2", nom: "Sweat B", prix: 60 },
  a3: { lien: "a3", nom: "Casquette C", prix: 70 },
};
const TAILLES = { "a2|42": 59.9, "a2|41": 0, "a3|42": 0 };

/* Faux navigateur minimal : localStorage, notifications, page. */
function creerPage(opts) {
  const o = opts || {};
  const stock = {};
  const notifs = [];
  const sab = {};
  vm.createContext(sab);
  sab.self = sab;
  sab.window = sab;
  sab.localStorage = {
    getItem: (k) => (k in stock ? stock[k] : null),
    setItem: (k, v) => {
      stock[k] = String(v);
    },
    removeItem: (k) => {
      delete stock[k];
    },
  };
  sab.Notification = {
    permission: "granted",
    requestPermission: () => Promise.resolve("granted"),
  };
  sab.navigator = {
    serviceWorker: {
      ready: Promise.resolve({
        showNotification(titre, options) {
          notifs.push({
            t: titre,
            b: (options && options.body) || "",
            tag: (options && options.tag) || "",
          });
          return Promise.resolve();
        },
      }),
    },
  };
  sab.document = { addEventListener() {}, getElementById: () => null };
  sab.addEventListener = () => {};
  sab.console = console;
  sab.setTimeout = setTimeout;
  sab.clearTimeout = clearTimeout;
  sab.Promise = Promise;

  sab.D = o.d || [];
  sab.NEWS = o.news || {};
  sab.M = o.articles || ARTICLES;
  sab.sizePrice = (l, sz) => TAILLES[l + "|" + sz] || 0;
  sab.deepLink = (l) => l;
  /* Répliques minimales de app.js : le filtre enregistré et le prix le plus
     bas d'une offre comparée, sans charger toute l'interface. */
  sab.pass = (x, F) => {
    if (!F) return false;
    if (F.cat && F.cat !== "all" && x.cat !== F.cat) return false;
    if (F.b && x.boutique !== F.b) return false;
    if (x.remise < F.r) return false;
    return true;
  };
  sab.shoePriceBounds = (y) => {
    const p = Number(y && y.prix) || 0;
    return { min: p, max: p };
  };

  sab.localStorage.setItem("seuils", JSON.stringify(o.seuils || SEUILS));
  sab.localStorage.setItem("retours", JSON.stringify(o.retours || RETOURS));
  sab.localStorage.setItem("vus", JSON.stringify({}));
  sab.localStorage.setItem("alerts", JSON.stringify(o.alerts || []));
  return { sab, notifs, stock, lire: (k) => JSON.parse(stock[k] || "null") };
}

async function reposer() {
  /* Laisse les promesses des notifications se résoudre. */
  await new Promise((r) => setTimeout(r, 20));
}

async function parcoursReel() {
  const page = creerPage();
  vm.runInContext(lire("veille-moteur.js"), page.sab, { filename: "veille-moteur.js" });
  vm.runInContext(lire("veille.js"), page.sab, { filename: "veille.js" });

  const premier = page.sab.Veille.verifier();
  await reposer();
  const notifsPremier = page.notifs.slice();
  const retoursApres = page.lire("retours");

  const second = page.sab.Veille.verifier();
  await reposer();
  return {
    signalePremier: premier,
    premier: notifsPremier,
    retoursApres,
    signaleSecond: second,
    second: page.notifs.slice(notifsPremier.length),
  };
}

async function parcoursMoteurEspion() {
  const page = creerPage();
  vm.runInContext(lire("veille-moteur.js"), page.sab, { filename: "veille-moteur.js" });
  const appels = [];
  page.sab.VeilleMoteur.alertes = function (o) {
    appels.push({
      seuils: Object.keys(o.seuils || {}),
      retours: Object.keys(o.retours || {}),
      taillesRetours: Object.keys((o.retours || {}).a2 || {}),
      articleA1: o.article && o.article("a1"),
      tailleA2: [o.taille && o.taille("a2", "42"), o.taille && o.taille("a2", "41")],
      vus: Object.keys(o.vus || {}),
    });
    return [{ t: "Seuil atteint", b: "espion", l: "a1", k: "s:a1:70" }];
  };
  vm.runInContext(lire("veille.js"), page.sab, { filename: "veille.js" });
  const n = page.sab.Veille.verifier();
  await reposer();
  return { appels, signale: n, premierePage: page.notifs.slice() };
}

/* Deux contrôles restés dans la page : une alerte à filtres et le repérage
   d'une offre 15 % moins chère ailleurs. Un article y répond ; un article qui
   ne passe pas le filtre, une offre à 10 % de moins (sous le seuil de 15 %) et
   une offre plus chère ne doivent rien dire. */
const FILTRES_ARTICLES = {
  a4: {
    lien: "a4",
    nom: "Baskets D",
    prix: 100,
    boutique: "Boutique B",
    cat: "Sneakers",
    remise: 30,
    _alt: [{ lien: "x4", prix: 80 }],
  },
  a5: {
    lien: "a5",
    nom: "Bottes E",
    prix: 100,
    boutique: "Boutique B",
    cat: "Sneakers",
    remise: 30,
    _alt: [{ lien: "x5", prix: 90 }],
  },
  a6: {
    lien: "a6",
    nom: "Veste F",
    prix: 100,
    boutique: "Boutique A",
    cat: "Sneakers",
    remise: 30,
  },
};

async function parcoursFiltres() {
  const page = creerPage({
    articles: FILTRES_ARTICLES,
    d: Object.values(FILTRES_ARTICLES),
    /* Seuils volontairement inatteignables (1 €) : les articles sont suivis
       pour la comparaison entre boutiques sans ajouter d'alerte de seuil. */
    seuils: { a4: { prix: 1, nom: "Baskets D" }, a5: { prix: 1, nom: "Bottes E" } },
    retours: {},
    news: { a4: 1, a6: 1 },
    alerts: [{ name: "Baskets", f: { cat: "Sneakers", b: "Boutique B", r: 0 } }],
  });
  vm.runInContext(lire("veille-moteur.js"), page.sab, { filename: "veille-moteur.js" });
  vm.runInContext(lire("veille.js"), page.sab, { filename: "veille.js" });

  const premier = page.sab.Veille.verifier();
  await reposer();
  const notifsPremier = page.notifs.slice();
  const vusApres = Object.keys(page.lire("vus") || {});

  const second = page.sab.Veille.verifier();
  await reposer();
  return {
    signalePremier: premier,
    premier: notifsPremier,
    vusApres,
    signaleSecond: second,
    second: page.notifs.slice(notifsPremier.length),
  };
}

(async () => {
  const reel = await parcoursReel();
  const espion = await parcoursMoteurEspion();
  const filtres = await parcoursFiltres();
  process.stdout.write(JSON.stringify({ reel, espion, filtres }));
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
