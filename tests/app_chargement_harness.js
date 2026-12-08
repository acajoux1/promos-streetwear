/* Charge les scripts de l'interface dans l'ordre exact de `index.html`, dans un
   faux navigateur minimal. Le découpage d'app.js (accueil, fiche) ne se vérifie
   pas à la syntaxe seule : un fichier chargé après un autre peut manquer une
   globale au moment du démarrage. Imprime du JSON. Appelé par
   tests/test_app_chargement.py, jamais par le site. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const racine = path.join(__dirname, "..");

/* Parent commun aux éléments de bouchon : le démarrage ancre deux blocs
   (`szLet`, `n`) dans la page, donc `parentNode.insertBefore` doit exister. */
const parent = { insertBefore() {}, appendChild() {}, removeChild() {} };

/* Élément DOM de bouchon : accepte tout ce que le démarrage écrit dessus. */
function element() {
  return {
    innerHTML: "",
    textContent: "",
    className: "",
    value: "",
    scrollTop: 0,
    style: {},
    dataset: {},
    parentNode: parent,
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains: () => false,
    },
    addEventListener() {},
    removeEventListener() {},
    appendChild() {},
    remove() {},
    querySelector: () => element(),
    querySelectorAll: () => [],
    closest: () => null,
    setAttribute() {},
    getAttribute: () => null,
    focus() {},
    blur() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }),
  };
}

const stock = {};
const contexte = {
  console: { log() {}, warn() {}, error() {}, info() {} },
  setTimeout,
  clearTimeout,
  setInterval: () => 0,
  clearInterval() {},
  addEventListener() {},
  removeEventListener() {},
  Promise,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  RegExp,
  Error,
  parseInt,
  parseFloat,
  isNaN,
  encodeURIComponent,
  decodeURIComponent,
  localStorage: {
    getItem: (k) => (k in stock ? stock[k] : null),
    setItem: (k, v) => {
      stock[k] = String(v);
    },
    removeItem: (k) => {
      delete stock[k];
    },
  },
  fetch: () => Promise.reject(new Error("hors ligne (test)")),
  location: {
    hash: "",
    href: "http://127.0.0.1/index.html",
    origin: "http://127.0.0.1",
    reload() {},
  },
  history: { pushState() {}, replaceState() {}, back() {} },
  navigator: { userAgent: "test" },
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
};
contexte.window = contexte;
contexte.self = contexte;
contexte.globalThis = contexte;
contexte.document = {
  getElementById: () => element(),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  createElement: () => element(),
  body: element(),
  documentElement: element(),
};
vm.createContext(contexte);

const html = fs.readFileSync(path.join(racine, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map((m) => m[1])
  .filter((nom) => /^app(-[^/]*)?\.js$/.test(nom));

const erreurs = [];
const charges = [];
for (const nom of scripts) {
  try {
    const code = fs.readFileSync(path.join(racine, nom), "utf8");
    vm.runInContext(code, contexte, { filename: nom });
    charges.push(nom);
  } catch (e) {
    erreurs.push(nom + " : " + (e && e.message ? e.message : String(e)));
  }
}

/* Une fonction de chaque fichier, pour qu'un bloc perdu au découpage se voie. */
const attendus = [
  "storyBlockHtml",
  "openShops",
  "annotateBasSuivi",
  "openSheet",
  "compute",
  "loadPromos",
  "shoePriceBounds",
  "updTraveller",
];
const manquants = attendus.filter((nom) => typeof contexte[nom] !== "function");
/* Données éditoriales déplacées avec l'accueil : un agent les lit, et la page
   les affiche. */
const donnees = ["HISTOIRES", "SIG", "STORIES", "TILES", "PAIRES"];
const donneesAbsentes = donnees.filter(
  (nom) => !contexte[nom] || typeof contexte[nom] !== "object"
);

process.stdout.write(
  JSON.stringify({ scripts, charges, erreurs, manquants, donneesAbsentes })
);
