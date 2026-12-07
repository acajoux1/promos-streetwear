"""Régression de la veille au premier plan (`veille.js`).

Le service worker a son test (`test_veille_fond.py`) ; celui-ci couvre le
chemin que l'utilisateur déclenche en ouvrant le site : `veille.js` doit
signaler les mêmes seuils et retours en stock, une seule fois, et le faire en
passant par le moteur partagé `veille-moteur.js` plutôt qu'en recalculant pour
son compte. Le harnais Node observe à la fois les notifications envoyées et les
arguments remis au moteur.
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


if __name__ == "__main__":
    unittest.main(verbosity=2)
