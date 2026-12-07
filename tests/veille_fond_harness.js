/* Harnais de test : rejoue le gestionnaire `periodicsync` de sw.js dans un
   faux navigateur (caches, fetch, notifications) et imprime en JSON ce qu'il a
   notifié. Appelé par tests/test_veille_fond.py, jamais par le site. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const racine = path.join(__dirname, "..");
const lire = (nom) => fs.readFileSync(path.join(racine, nom), "utf8");

/* Un article sous son seuil, une taille revenue en stock, et deux cas qui ne
   doivent rien déclencher : seuil non atteint, taille toujours épuisée. */
const PROMOS = {
  items: [
    { lien: "a1", nom: "Sneaker A", prix: 70 },
    { lien: "a2", nom: "Sweat B", prix: 60 },
    { lien: "a3", nom: "Casquette C", prix: 70 },
  ],
};
const INDEX = {
  by_link: {
    a2: { p: { 42: 59.9, 41: 0 } },
    a3: { p: { 42: 0 } },
  },
};
const CONFIG = {
  seuils: {
    a1: { prix: 80, nom: "Sneaker A" },
    a3: { prix: 50, nom: "Casquette C" },
  },
  retours: {
    a2: { 42: { nom: "Sweat B" }, 41: { nom: "Sweat B" } },
  },
  vus: {},
};

/* Cache minimal : les corps sont gardés en texte pour qu'une même entrée
   puisse être relue plusieurs fois, comme le fait le vrai Cache. */
const magasins = {};
function fauxCache(nom) {
  if (!magasins[nom]) magasins[nom] = {};
  const m = magasins[nom];
  const cle = (k) => (typeof k === "string" ? k : k.url);
  return {
    match(k) {
      const v = m[cle(k)];
      return Promise.resolve(v === undefined ? undefined : new Response(v));
    },
    put(k, res) {
      return Promise.resolve(res)
        .then((r) => r.text())
        .then((txt) => {
          m[cle(k)] = txt;
        });
    },
    add() {
      return Promise.resolve();
    },
  };
}

const notifs = [];
const handlers = {};
const sab = {};
vm.createContext(sab);
sab.self = sab;
sab.caches = {
  open: (nom) => Promise.resolve(fauxCache(nom)),
  keys: () => Promise.resolve(Object.keys(magasins)),
  delete: () => Promise.resolve(true),
};
sab.fetch = (url) =>
  Promise.resolve({
    ok: true,
    json: () =>
      Promise.resolve(String(url).indexOf("tailles") >= 0 ? INDEX : PROMOS),
  });
sab.location = { origin: "https://exemple.test" };
sab.console = console;
sab.setTimeout = setTimeout;
sab.clearTimeout = clearTimeout;
sab.URL = URL;
sab.Response = Response;
sab.AbortController = AbortController;
sab.skipWaiting = () => Promise.resolve();
sab.clients = {};
sab.registration = {
  showNotification(titre, options) {
    notifs.push({
      t: titre,
      b: (options && options.body) || "",
      tag: (options && options.tag) || "",
    });
    return Promise.resolve();
  },
};
sab.addEventListener = (type, fn) => {
  (handlers[type] = handlers[type] || []).push(fn);
};
sab.importScripts = (nom) => {
  vm.runInContext(lire(nom), sab, { filename: nom });
};

fauxCache("veille");
magasins.veille["veille.json"] = JSON.stringify(CONFIG);
vm.runInContext(lire("sw.js"), sab, { filename: "sw.js" });

async function declencher(tag) {
  const avant = notifs.length;
  const attentes = [];
  (handlers.periodicsync || []).forEach((fn) => fn({
    tag,
    waitUntil(p) {
      attentes.push(p);
    },
  }));
  await Promise.all(attentes);
  return notifs.slice(avant);
}

(async () => {
  const premier = await declencher("veille-promos");
  /* Deuxième réveil sur les mêmes données : tout a déjà été signalé. */
  const second = await declencher("veille-promos");
  /* Une autre balise ne doit rien déclencher. */
  const autre = await declencher("autre-balise");
  process.stdout.write(JSON.stringify({ premier, second, autre }));
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
