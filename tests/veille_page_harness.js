/* Harnais de test : charge veille.js dans un faux navigateur et appelle sa
   vérification de premier plan (W.Veille.verifier), puis recommence avec un
   moteur espion pour voir ce que la page lui transmet. Imprime du JSON.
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
function creerPage() {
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

  sab.D = [];
  sab.NEWS = {};
  sab.M = ARTICLES;
  sab.sizePrice = (l, sz) => TAILLES[l + "|" + sz] || 0;
  sab.deepLink = (l) => l;

  sab.localStorage.setItem("seuils", JSON.stringify(SEUILS));
  sab.localStorage.setItem("retours", JSON.stringify(RETOURS));
  sab.localStorage.setItem("vus", JSON.stringify({}));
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

(async () => {
  const reel = await parcoursReel();
  const espion = await parcoursMoteurEspion();
  process.stdout.write(JSON.stringify({ reel, espion }));
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
