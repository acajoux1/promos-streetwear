"""L'interface se charge dans l'ordre déclaré par `index.html`.

Le découpage d'`app.js` en trois fichiers (`app-accueil.js`, `app-fiche.js`,
`app.js`) n'a de sens que si l'ordre de `index.html` laisse chaque fichier
trouver les globales dont il a besoin au démarrage. La syntaxe de chaque
fichier ne le dit pas : ce test charge les trois, dans l'ordre de la page, dans
un faux navigateur Node, et vérifie qu'aucun n'échoue et que les fonctions et
les données éditoriales sont bien là. Il vérifie aussi que la coquille du
service worker précache les trois fichiers.
"""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from promo import version_sw

RACINE = Path(__file__).resolve().parents[1]
HARNAIS = RACINE / "tests" / "app_chargement_harness.js"
FICHIERS = ["app-accueil.js", "app-fiche.js", "app.js"]


@unittest.skipUnless(shutil.which("node"), "Node.js requis pour charger la page")
class TestChargementInterface(unittest.TestCase):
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

    def test_la_page_charge_les_trois_fichiers(self):
        self.assertEqual(self.runs["scripts"], FICHIERS)

    def test_chaque_fichier_se_charge_sans_erreur(self):
        self.assertEqual(self.runs["erreurs"], [])
        self.assertEqual(self.runs["charges"], FICHIERS)

    def test_les_fonctions_et_les_donnees_sont_la(self):
        self.assertEqual(self.runs["manquants"], [])
        self.assertEqual(self.runs["donneesAbsentes"], [])

    def test_la_coquille_precache_les_trois_fichiers(self):
        coquille = version_sw.shell(RACINE)
        for nom in FICHIERS:
            self.assertIn(nom, coquille)


if __name__ == "__main__":
    unittest.main(verbosity=2)
