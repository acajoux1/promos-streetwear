"""Régression de la veille au premier plan (`veille.js`).

Le service worker a son test (`test_veille_fond.py`) ; celui-ci couvre le
chemin que l'utilisateur déclenche en ouvrant le site : `veille.js` doit
signaler les mêmes seuils et retours en stock, une seule fois, et le faire en
passant par le moteur partagé `veille-moteur.js` plutôt qu'en recalculant pour
son compte. Le harnais Node observe à la fois les notifications envoyées et les
arguments remis au moteur.

Les deux contrôles restés dans la page — alerte à filtres enregistrés et offre
15 % moins chère ailleurs — ont leur propre scénario : ils doivent notifier une
seule fois, ignorer un article qui ne passe pas le filtre et une remise sous le
seuil de 15 %. Le harnais y emploie le vrai `pass()` et le vrai
`shoePriceBounds()` découpés dans `app.js` : le test ne peut pas vérifier une
réplique restée en arrière.

Un dernier scénario exerce de la même façon les aides de classement d'`app.js`,
`catOf()` et `searchScore()`, sur des articles aux champs réels (nom, rayon,
étiquettes, tailles) plutôt que sur des bouchons.
"""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
HARNAIS = RACINE / "tests" / "veille_page_harness.js"


@unittest.skipUnless(shutil.which("node"), "Node.js requis pour rejouer la page")
class TestVeillePremierPlan(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.resultat = subprocess.run(
            ["node", str(HARNAIS)],
            cwd=str(RACINE),
            capture_output=True,
            text=True,
            timeout=120,
        )
        if cls.resultat.returncode != 0:
            raise AssertionError(
                "Le harnais a échoué :\n" + (cls.resultat.stderr or cls.resultat.stdout)
            )
        cls.runs = json.loads(cls.resultat.stdout)
        cls.reel = cls.runs["reel"]
        cls.espion = cls.runs["espion"]
        cls.filtres = cls.runs["filtres"]
        cls.aides = cls.runs["aides"]
        cls.bornes = cls.runs["bornes"]
        cls.proprietesCat = cls.runs["proprietesCat"]
        cls.proprietesSearch = cls.runs["proprietesSearch"]

    def test_seuil_atteint(self):
        seuils = [n for n in self.reel["premier"] if n["t"] == "Seuil atteint"]
        self.assertEqual(len(seuils), 1)
        self.assertEqual(seuils[0]["b"], "Sneaker A à 70,00 € (objectif 80,00 €)")
        self.assertEqual(seuils[0]["tag"], "a1")

    def test_retour_en_stock(self):
        retours = [n for n in self.reel["premier"] if n["t"] == "Retour en stock"]
        self.assertEqual(len(retours), 1)
        self.assertEqual(retours[0]["b"], "Sweat B — taille 42 de nouveau disponible")
        self.assertEqual(retours[0]["tag"], "a2")

    def test_rien_d_autre_que_les_deux_cas_prevus(self):
        # Seuil non atteint (70 €, objectif 50 €) et taille toujours épuisée
        # (41) ne doivent produire aucune notification.
        self.assertEqual(len(self.reel["premier"]), 2)
        self.assertEqual(self.reel["signalePremier"], 2)

    def test_retour_signale_n_est_plus_suivi(self):
        self.assertNotIn("42", self.reel["retoursApres"]["a2"])
        self.assertIn("41", self.reel["retoursApres"]["a2"])

    def test_pas_de_doublon_a_la_verification_suivante(self):
        self.assertEqual(self.reel["second"], [])
        self.assertEqual(self.reel["signaleSecond"], 0)

    def test_la_page_passe_par_le_moteur_partage(self):
        # Un seul appel, avec les seuils et les retours de la page, les articles
        # issus de M() et les tailles lues par sizePrice().
        self.assertEqual(len(self.espion["appels"]), 1)
        appel = self.espion["appels"][0]
        self.assertEqual(appel["seuils"], ["a1", "a3"])
        self.assertEqual(appel["retours"], ["a2"])
        self.assertEqual(sorted(appel["taillesRetours"]), ["41", "42"])
        self.assertEqual(appel["articleA1"]["prix"], 70)
        self.assertEqual(appel["tailleA2"], [59.9, 0])
        # Et la page notifie bien ce que le moteur a renvoyé : si elle recalculait
        # ses alertes, rien de l'espion ne sortirait.
        self.assertEqual(len(self.espion["premierePage"]), 1)
        self.assertEqual(self.espion["premierePage"][0]["b"], "espion")

    def test_alerte_filtree_notifie_une_fois(self):
        alertes = [n for n in self.filtres["premier"] if n["t"] == "Alerte · Baskets"]
        self.assertEqual(len(alertes), 1)
        self.assertEqual(alertes[0]["b"], "Baskets D — 100,00 € chez Boutique B")
        self.assertEqual(alertes[0]["tag"], "a4")
        self.assertIn("a:a4", self.filtres["vusApres"])

    def test_moins_cher_ailleurs_notifie_une_fois(self):
        # 80 € contre 100 € suivis : 20 % de moins, au-delà du seuil de 15 %.
        offres = [n for n in self.filtres["premier"] if n["t"] == "Moins cher ailleurs"]
        self.assertEqual(len(offres), 1)
        self.assertEqual(offres[0]["b"], "Baskets D à 80,00 € (vous suivez 100,00 €)")
        self.assertEqual(offres[0]["tag"], "a4")
        self.assertIn("x:a4:8000", self.filtres["vusApres"])

    def test_filtres_rien_d_autre_ni_doublon(self):
        # Exactement les deux alertes attendues : rien pour l'offre à 90 €
        # (10 %, sous le seuil) ni pour l'article d'une autre boutique, rien au
        # passage suivant, et deux repères seulement.
        self.assertEqual(
            [(n["t"], n["b"]) for n in self.filtres["premier"]],
            [
                ("Alerte · Baskets", "Baskets D — 100,00 € chez Boutique B"),
                ("Moins cher ailleurs", "Baskets D à 80,00 € (vous suivez 100,00 €)"),
            ],
        )
        self.assertEqual(sorted(self.filtres["vusApres"]), ["a:a4", "x:a4:8000"])
        self.assertEqual(self.filtres["second"], [])
        self.assertEqual(self.filtres["signaleSecond"], 0)

    def test_catOf_classe_les_articles_reels(self):
        # Rayon de la boutique quand il parle (sneakers, t-shirts, accessoires,
        # maroquinerie), titre sinon (air force), et lingerie avant le reste du
        # vestiaire.
        self.assertEqual(
            self.aides["cats"],
            {
                "sneakers": "chau",
                "tee": "tee",
                "hoodie": "vet",
                "boxer": "sub",
                "casquette": "acc",
                "sac": "acc",
                "sansRayon": "chau",
            },
        )

    def test_searchScore_accepte_synonyme_pluriel_et_taille(self):
        # « baskets » trouve « sneakers » par synonyme, « sneakers » marque en
        # plus le titre, « 42 » tombe sur la taille, et une recherche vide
        # laisse tout passer.
        scores = self.aides["scores"]
        self.assertEqual(scores["synonyme"], 9)
        self.assertEqual(scores["pluriel"], 66)
        self.assertEqual(scores["taille"], 3)
        self.assertEqual(scores["vide"], 1)

    def test_searchScore_ecarte_les_articles_hors_sujet(self):
        # Aucun mot cherché (même en mode tolérant) et aucun synonyme d'un
        # autre article : la recherche élimine au lieu de classer au hasard.
        scores = self.aides["scores"]
        self.assertEqual(scores["absent"], 0)
        self.assertEqual(scores["absentRelax"], 0)
        self.assertEqual(scores["autreArticle"], 0)

    def test_shoePriceBounds_sur_donnees_reelles(self):
        # IDX/SZ_MAP réels : min/max par lien, variantes, prix par taille et
        # repli sur le prix de l'article quand aucune donnée n'est présente.
        bornes = self.bornes
        self.assertEqual(bornes["idx"], {"min": 80, "max": 120})
        self.assertEqual(bornes["variantes"], {"min": 90, "max": 110})
        self.assertEqual(bornes["prixParTaille"], {"min": 95, "max": 105})
        self.assertEqual(bornes["idxP"], {"min": 85, "max": 95})
        self.assertEqual(bornes["repli"], {"min": 75, "max": 75})

    def test_catOf_proprietes(self):
        # catOf() reste dans l'ensemble des rayons connus et est déterministe,
        # sur des articles générés plutôt que sur les six fixtures.
        self.assertEqual(self.proprietesCat["violations"], [])
        self.assertGreaterEqual(self.proprietesCat["total"], 100)

    def test_searchScore_proprietes(self):
        # searchScore() reste numérique, non négatif, déterministe et vaut 1
        # pour une recherche vide, sur des articles et requêtes générés.
        self.assertEqual(self.proprietesSearch["violations"], [])
        self.assertGreaterEqual(self.proprietesSearch["total"], 100)


if __name__ == "__main__":
    unittest.main(verbosity=2)
