/* Harnais de test : charge veille.js dans un faux navigateur et appelle sa
   vérification de premier plan (W.Veille.verifier), puis recommence avec un
   moteur espion pour voir ce que la page lui transmet, puis avec une alerte
   à filtres et deux offres comparées pour les deux contrôles qui restent dans
   veille.js, et enfin sur les aides de classement d'app.js (catOf, searchScore)
   exercées sur des articles réels. Imprime du JSON.
   Appelé par tests/test_veille_page.py, jamais par le site. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const racine = path.join(__dirname, "..");
const lire = (nom) => fs.readFileSync(path.join(racine, nom), "utf8");

/* app.js est un script global (aucune IIFE) : ses aides sont les globales que
   veille.js appelle sur window et que compute() applique à chaque article.
   Plutôt que de les réécrire ici — des copies à garder d'accord —, on découpe
   leur source dans app.js et on la rejoue : le test exerce le code de
   l'interface lui-même, donc aucune divergence possible. Si l'une change de
   dépendances ou disparaît, le harnais échoue bruyamment au lieu de tester une
   version périmée. Le compte d'accolades suffit : aucune de ces fonctions n'a
   d'accolade dans une chaîne. Les déclarations reprises (`var SUB=…;`,
   `var SYN={…};`) n'ont pas de point-virgule à l'intérieur, donc la première
   `;` les termine. */
/* L'interface est en trois fichiers depuis le découpage : les aides peuvent
   vivre dans l'un ou l'autre, donc on cherche dans l'ensemble, dans l'ordre
   de chargement de la page. */
const APP = ["app-accueil.js", "app-fiche.js", "app.js"].map(lire).join("\n");
function decouper(nom) {
  const fonction = new RegExp("^function " + nom + "\\(", "m").exec(APP);
  if (fonction) {
    let profondeur = 0;
    for (let i = APP.indexOf("{", fonction.index); i < APP.length; i++) {
      if (APP[i] === "{") profondeur++;
      else if (APP[i] === "}" && --profondeur === 0) return APP.slice(fonction.index, i + 1);
    }
    throw new Error("fin de " + nom + "() introuvable dans app.js");
  }
  const declaration = new RegExp("^var " + nom + "=", "m").exec(APP);
  if (!declaration) throw new Error("app.js ne définit plus " + nom);
  const fin = APP.indexOf(";", declaration.index);
  if (fin < 0) throw new Error("fin de var " + nom + " introuvable dans app.js");
  return APP.slice(declaration.index, fin + 1);
}

/* Les aides reprises et leurs dépendances propres au fichier : regex de rayons
   (SUB…SHOEB), COND et normCond pour l'état d'une taille, table des synonymes
   et normalisation. Les `var` d'abord, puis les fonctions, qui sont hissées de
   toute façon. */
const AIDES_APP = [
  "LM",
  "SUB",
  "TEE",
  "ACC",
  "SHOE",
  "APP",
  "SHOEB",
  "COND",
  "SYN",
  "cleanSearchStr",
  "fuzzyHas",
  "_lev",
  "HIDDEN_BRANDS",
  "pathOf",
  "searchVariants",
  "splitSizeLabel",
  "normCond",
  "norm",
  "uniqueRawSizes",
  "getT",
  "sizeOfferList",
  "catOf",
  "searchScore",
  "pass",
  "shoePriceBounds",
];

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

  /* Le filtre, le prix d'une offre comparée et les aides de classement, repris
     d'app.js. IDX et SZ_MAP restent vides et les offres comparées n'ont pas de
     prix par taille, d'où le repli de shoePriceBounds() sur x.prix ; les tailles
     cherchées, elles, sont lues dans les articles comme sur le site. */
  sab.IDX = o.idx || {};
  sab.SZ_MAP = o.sz || {};
  sab.sizeOfferList = () => ({});
  AIDES_APP.forEach((nom) => {
    vm.runInContext(decouper(nom), sab, { filename: "app.js#" + nom });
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

/* Articles tels que la page les reçoit, avec leurs vrais champs (nom, marque,
   boutique, rayon, étiquettes, tailles) : les aides de classement travaillent
   sur ces données, pas sur des bouchons. a15 n'a pas de rayon, comme beaucoup
   de fiches, et se classe par son titre. */
const AIDES_ARTICLES = {
  sneakers: {
    lien: "https://boutique-a.example/products/sneakers-chuck-70",
    nom: "Sneakers Chuck 70",
    marque: "Converse",
    boutique: "Boutique A",
    cat: ["Footwear", "Sneakers"],
    tailles: ["42", "43"],
  },
  tee: {
    lien: "/products/tee-shirt-logo",
    nom: "T-shirt Logo",
    marque: "Boutique B",
    boutique: "Boutique B",
    cat: ["Apparel", "T-shirts"],
    tailles: ["S"],
  },
  hoodie: {
    lien: "/products/hoodie-heavyweight",
    nom: "Hoodie Heavyweight",
    marque: "Boutique B",
    boutique: "Boutique B",
    cat: ["Apparel"],
    tailles: ["L"],
  },
  boxer: {
    lien: "/products/boxer-coton",
    nom: "Boxer Coton",
    marque: "Boutique B",
    boutique: "Boutique B",
    cat: ["Apparel", "Underwear"],
    tailles: ["M"],
  },
  casquette: {
    lien: "/products/casquette-noire",
    nom: "Casquette Noire",
    marque: "Boutique A",
    boutique: "Boutique A",
    cat: ["Accessories", "Headwear"],
    tailles: [],
  },
  sac: {
    lien: "/products/sac-a-main-monogram",
    nom: "Sac à main Monogram",
    marque: "Boutique A",
    boutique: "Boutique A",
    cat: ["Bagages et maroquinerie"],
    tailles: [],
  },
  sansRayon: {
    lien: "/products/air-force-1",
    nom: "Air Force 1",
    marque: "Nike",
    boutique: "Boutique A",
  },
};

/* Articles dont le prix varie par taille, avec leurs données IDX/SZ_MAP
   réalistes : min/max par lien, variantes par taille, prix par taille et repli
   sur le prix de l'article. shoePriceBounds() doit lire ces données au lieu de
   retomber sur x.prix. */
const BORNES_ARTICLES = {
  idx: { lien: "b-idx", nom: "Sneaker IDX", prix: 90 },
  variantes: { lien: "b-var", nom: "Sneaker Var", prix: 90 },
  prixParTaille: { lien: "b-ppt", nom: "Sneaker PPT", prix: 90 },
  idxP: { lien: "b-idxp", nom: "Sneaker IdxP", prix: 90 },
  repli: { lien: "b-repli", nom: "Sneaker Repli", prix: 75 },
};
const BORNES_IDX = {
  "b-idx": { min: 80, max: 120 },
  "b-idxp": { p: { "42": 85, "43": 95 } },
};
const BORNES_SZ = {
  "b-var": { variantes: [{ taille: "42", prix: 90 }, { taille: "43", prix: 110 }] },
  "b-ppt": { prix_par_taille: { "42": 95, "43": 105 } },
};

/* Les aides de classement d'app.js sur ces articles : le rayon déduit par
   catOf() et la recherche tolérante de searchScore() (synonyme, pluriel,
   taille, absence). */
function parcoursAides() {
  const { sab } = creerPage({ articles: AIDES_ARTICLES });
  const a = AIDES_ARTICLES;
  return {
    cats: {
      sneakers: sab.catOf(a.sneakers),
      tee: sab.catOf(a.tee),
      hoodie: sab.catOf(a.hoodie),
      boxer: sab.catOf(a.boxer),
      casquette: sab.catOf(a.casquette),
      sac: sab.catOf(a.sac),
      sansRayon: sab.catOf(a.sansRayon),
    },
    scores: {
      synonyme: sab.searchScore(a.sneakers, "baskets", false),
      pluriel: sab.searchScore(a.sneakers, "sneakers", false),
      taille: sab.searchScore(a.sneakers, "42", false),
      absent: sab.searchScore(a.sneakers, "manteau", false),
      absentRelax: sab.searchScore(a.sneakers, "manteau", true),
      autreArticle: sab.searchScore(a.boxer, "baskets", false),
      vide: sab.searchScore(a.sneakers, "  ", false),
    },
  };
}

function parcoursBornes() {
  const page = creerPage({ articles: BORNES_ARTICLES, idx: BORNES_IDX, sz: BORNES_SZ });
  const a = BORNES_ARTICLES;
  const out = {};
  Object.keys(a).forEach((k) => {
    out[k] = page.sab.shoePriceBounds(a[k]);
  });
  return out;
}

/* Propriétés de catOf() : le résultat reste dans l'ensemble des rayons
   connus et la fonction est déterministe, sur des articles générés. */
function parcoursProprietesCat() {
  const { sab } = creerPage({ articles: {}, d: [] });
  const rayonsPossibles = [
    ["Footwear", "Sneakers"],
    ["Apparel", "T-shirts"],
    ["Apparel"],
    ["Accessories", "Headwear"],
    ["Apparel", "Underwear"],
    [],
  ];
  const mots = ["sneakers", "shoes", "tee", "shirt", "hoodie", "boxer", "cap", "hat", "socks", "bag", "air", "force"];
  const marques = ["Converse", "Nike", "Boutique B", "Adidas", "Puma"];
  const boutiques = ["Boutique A", "Boutique B"];
  let seed = 20261207;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  }
  function pick(arr) {
    return arr[Math.floor(rnd() * arr.length)];
  }
  const violations = [];
  let total = 0;
  for (let i = 0; i < 300; i++) {
    const article = {
      lien: "/products/" + pick(mots) + "-" + i,
      nom: pick(mots) + (rnd() < 0.5 ? " Pro" : ""),
      marque: pick(marques),
      boutique: pick(boutiques),
      cat: pick(rayonsPossibles),
      tailles: rnd() < 0.6 ? [String(36 + Math.floor(rnd() * 12))] : [],
    };
    total++;
    try {
      const c = sab.catOf(article);
      if (!["chau", "tee", "vet", "sub", "acc"].includes(c))
        violations.push("catOf hors ensemble: " + c);
      const c2 = sab.catOf(article);
      if (c2 !== c) violations.push("catOf non déterministe");
    } catch (e) {
      violations.push("catOf exception: " + (e && e.stack ? e.stack : e));
    }
    if (violations.length >= 10) break;
  }
  return { total, violations };
}

/* Propriétés de searchScore() : résultat numérique non négatif, déterministe,
   et 1 pour une recherche vide, sur des articles et requêtes générés. */
function parcoursProprietesSearch() {
  const { sab } = creerPage({ articles: {}, d: [] });
  const mots = ["sneakers", "shoes", "tee", "shirt", "hoodie", "boxer", "cap", "hat", "socks", "bag", "air", "force", "manteau"];
  const marques = ["Converse", "Nike", "Boutique B", "Adidas", "Puma"];
  const boutiques = ["Boutique A", "Boutique B"];
  const rayonsPossibles = [
    ["Footwear", "Sneakers"],
    ["Apparel", "T-shirts"],
    ["Apparel"],
    ["Accessories", "Headwear"],
    ["Apparel", "Underwear"],
    [],
  ];
  let seed = 7012026;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  }
  function pick(arr) {
    return arr[Math.floor(rnd() * arr.length)];
  }
  const violations = [];
  let total = 0;
  for (let i = 0; i < 300; i++) {
    const article = {
      lien: "/products/" + pick(mots) + "-" + i,
      nom: pick(mots) + (rnd() < 0.5 ? " Pro" : ""),
      marque: pick(marques),
      boutique: pick(boutiques),
      cat: pick(rayonsPossibles),
      tailles: rnd() < 0.6 ? [String(36 + Math.floor(rnd() * 12))] : [],
    };
    const requetes = ["", "   ", pick(mots), pick(mots) + "s", "42", pick(mots) + " " + pick(mots), "manteau"];
    for (const relax of [false, true]) {
      for (const q of requetes) {
        total++;
        try {
          const s = sab.searchScore(article, q, relax);
          if (typeof s !== "number" || !Number.isFinite(s) || s < 0)
            violations.push("searchScore non numérique/négatif: " + s);
          const s2 = sab.searchScore(article, q, relax);
          if (s2 !== s) violations.push("searchScore non déterministe");
          if (q.trim() === "" && s !== 1) violations.push("recherche vide != 1: " + s);
        } catch (e) {
          violations.push("searchScore exception: " + (e && e.stack ? e.stack : e));
        }
        if (violations.length >= 10) break;
      }
      if (violations.length >= 10) break;
    }
    if (violations.length >= 10) break;
  }
  return { total, violations };
}

(async () => {
  const reel = await parcoursReel();
  const espion = await parcoursMoteurEspion();
  const filtres = await parcoursFiltres();
  const aides = parcoursAides();
  const bornes = parcoursBornes();
  const proprietesCat = parcoursProprietesCat();
  const proprietesSearch = parcoursProprietesSearch();
  process.stdout.write(
    JSON.stringify({ reel, espion, filtres, aides, bornes, proprietesCat, proprietesSearch })
  );
})().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
