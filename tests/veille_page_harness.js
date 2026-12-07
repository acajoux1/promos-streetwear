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

/* app.js est un script global (aucune IIFE) : pass() et shoePriceBounds() y
   sont des globales, celles que veille.js appelle sur window. Plutôt que de les
   réécrire ici — deux copies à garder d'accord —, on découpe leur source dans
   app.js et on la rejoue : le test exerce le code de l'interface lui-même, donc
   aucune divergence possible. Si l'une des deux change de dépendances, le
   harnais échoue bruyamment au lieu de tester une version périmée. Le compte
   d'accolades suffit : ces deux fonctions n'ont pas d'accolade dans une chaîne. */
function extraireFonction(source, nom) {
  const debut = source.indexOf("function " + nom + "(");
  if (debut < 0) throw new Error("app.js ne définit plus " + nom + "()");
  let profondeur = 0;
  for (let i = source.indexOf("{", debut); i < source.length; i++) {
    if (source[i] === "{") profondeur++;
    else if (source[i] === "}" && --profondeur === 0) return source.slice(debut, i + 1);
  }
  throw new Error("fin de " + nom + "() introuvable dans app.js");
}
const APP = lire("app.js");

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

  /* Le vrai filtre et le vrai prix d'une offre comparée, repris d'app.js. Le
     filtre du scénario n'a ni catégorie ni recherche : les aides de
     classification de pass() (catOf, searchScore…) ne sont donc jamais lues.
     IDX est vide et les offres n'ont pas de prix par taille, d'où le repli de
     shoePriceBounds() sur x.prix. */
  sab.IDX = {};
  sab.sizeOfferList = () => ({});
  vm.runInContext(extraireFonction(APP, "pass"), sab, { filename: "app.js#pass" });
  vm.runInContext(extraireFonction(APP, "shoePriceBounds"), sab, {
    filename: "app.js#shoePriceBounds",
  });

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
   d'une offre 15 % moins chère ailleurs. a4 répond aux deux ; a5 n'offre que
   10 % de moins et a6 vient d'une autre boutique, donc rien pour eux. */
const FILTRES = [
  {
    lien: "a4",
    nom: "Baskets D",
    prix: 100,
    boutique: "Boutique B",
    remise: 30,
    _alt: [{ lien: "x4", prix: 80 }],
  },
  {
    lien: "a5",
    nom: "Bottes E",
    prix: 100,
    boutique: "Boutique B",
    remise: 30,
    _alt: [{ lien: "x5", prix: 90 }],
  },
  { lien: "a6", nom: "Veste F", prix: 100, boutique: "Boutique A", remise: 30 },
];
/* La forme que app.js enregistre pour une alerte (curF) : un filtre réduit à la
   boutique, ce qui laisse de côté la classification des articles. */
const FILTRE = { cat: "all", b: "Boutique B", r: 0, pm: null, sz: [], br: [], re: false, q: "" };

async function parcoursFiltres() {
  const articles = {};
  FILTRES.forEach((x) => {
    articles[x.lien] = x;
  });
  const page = creerPage({
    articles,
    /* Les alertes à filtres lisent la liste affichée : a5 n'y figure pas, il
       ne sert qu'à la comparaison, et a6 y figure pour que pass() le voie et
       le rejette (autre boutique). */
    d: FILTRES.filter((x) => x.lien !== "a5"),
    /* Seuils suivis mais non atteints (50 € contre 100 €) : ils font entrer les
       deux articles dans la comparaison entre boutiques sans alerte de seuil. */
    seuils: { a4: { prix: 50, nom: "Baskets D" }, a5: { prix: 50, nom: "Bottes E" } },
    retours: {},
    news: { a4: 1, a6: 1 },
    alerts: [{ name: "Baskets", f: FILTRE }],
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
