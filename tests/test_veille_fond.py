"""Régression du réveil en arrière-plan de la veille (`periodicsync`).

Le service worker n'a pas d'autre moyen d'être vérifié ici : ce test le charge
dans un faux navigateur (Node) et lui envoie l'événement du système. Il doit
signaler un seuil atteint et une taille revenue en stock, une seule fois, et
ignorer une balise qu'il ne connaît pas. Le harnais sert aussi de garde-fou au
partage de la logique avec la page (veille-moteur.js) : si le worker se remet à
calculer les alertes pour son compte, le test ne voit plus rien.
"""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
HARNAIS = RACINE / "tests" / "veille_fond_harness.js"


@unittest.skipUnless(shutil.which("node"), "Node.js requis pour rejouer le service worker")
class TestVeilleEnFond(unittest.TestCase):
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

    def test_seuil_atteint(self):
        seuils = [n for n in self.runs["premier"] if n["t"] == "Seuil atteint"]
        self.assertEqual(len(seuils), 1)
        self.assertEqual(seuils[0]["b"], "Sneaker A à 70,00 € (objectif 80,00 €)")
        self.assertEqual(seuils[0]["tag"], "a1")

    def test_retour_en_stock(self):
        retours = [n for n in self.runs["premier"] if n["t"] == "Retour en stock"]
        self.assertEqual(len(retours), 1)
        self.assertEqual(retours[0]["b"], "Sweat B — taille 42 de nouveau disponible")
        self.assertEqual(retours[0]["tag"], "a2")

    def test_rien_d_autre_que_les_deux_cas_prevus(self):
        # Seuil non atteint (70 €, objectif 50 €) et taille toujours épuisée
        # (41) ne doivent produire aucune notification.
        self.assertEqual(len(self.runs["premier"]), 2)

    def test_pas_de_doublon_au_reveil_suivant(self):
        self.assertEqual(self.runs["second"], [])

    def test_balise_inconnue_ignoree(self):
        self.assertEqual(self.runs["autre"], [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
