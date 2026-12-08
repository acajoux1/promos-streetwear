"""Bornes de rétention des fichiers publiés.

`history.json` et `prix_tailles.json` sont dans le dépôt et republiés à chaque
passage : sans borne, ce qui y entre une fois y reste, et le dépôt grossit avec
le nombre de relevés au lieu de suivre le catalogue. Ces tests tiennent les
deux fenêtres, à l'unité et dans le vrai passage de collecte.
"""
import contextlib
import io
import json
import os
import tempfile
import unittest
from datetime import date, timedelta
from unittest import mock

from promo import retention
from promo import scraper
from promo.retention import (
    HISTORIQUE_JOURS,
    HISTORIQUE_POINTS,
    PRIX_TAILLES_TAILLES,
    borner_prix_tailles,
    elaguer_historique,
)
from promo.size_prices import run_size_prices

JOUR = "2026-12-08"
LIMITE = (date.fromisoformat(JOUR) - timedelta(days=HISTORIQUE_JOURS)).isoformat()
LIEN = "https://a.test/products/piece"


def entree(vu, serie=None):
    return {"h": serie if serie is not None else [[vu, 90.0, 120.0]], "v": vu,
            "d": "2026-01-01"}


def fiche(nb_tailles, base=100.0):
    return {
        "lien": LIEN,
        "prix_min": base,
        "prix_max": base + nb_tailles - 1,
        "variantes": [{"taille": "T%d" % i, "prix": base + i}
                      for i in range(nb_tailles)],
        "epuisees": [],
    }


class TestFenetreHistorique(unittest.TestCase):
    def test_article_encore_en_promo_et_recent_est_garde(self):
        garde = elaguer_historique({LIEN: entree(JOUR)}, {LIEN}, JOUR)
        self.assertIn(LIEN, garde)
        # La date de première observation survit à l'élagage : les badges en ont
        # besoin pour annoncer l'ancienneté réelle du suivi.
        self.assertEqual(garde[LIEN]["d"], "2026-01-01")

    def test_article_sorti_du_catalogue_est_oublie(self):
        history = {LIEN: entree(JOUR), "https://a.test/products/parti": entree(JOUR)}
        garde = elaguer_historique(history, {LIEN}, JOUR)
        self.assertEqual(list(garde), [LIEN])

    def test_article_pas_revu_depuis_la_fenetre_est_oublie(self):
        vieux = (date.fromisoformat(LIMITE) - timedelta(days=1)).isoformat()
        garde = elaguer_historique({LIEN: entree(vieux)}, {LIEN}, JOUR)
        self.assertEqual(garde, {})

    def test_article_vu_a_la_limite_reste(self):
        garde = elaguer_historique({LIEN: entree(LIMITE)}, {LIEN}, JOUR)
        self.assertIn(LIEN, garde)

    def test_serie_bornee_aux_derniers_points(self):
        serie = [["2026-11-%02d" % (i + 1), 90.0 + i, 120.0]
                 for i in range(HISTORIQUE_POINTS + 5)]
        garde = elaguer_historique({LIEN: entree(JOUR, serie)}, {LIEN}, JOUR)
        points = garde[LIEN]["h"]
        self.assertEqual(len(points), HISTORIQUE_POINTS)
        self.assertEqual(points[-1], serie[-1])
        self.assertEqual(points[0], serie[-HISTORIQUE_POINTS])

    def test_serie_courte_intacte(self):
        history = {LIEN: entree(JOUR)}
        self.assertEqual(elaguer_historique(history, {LIEN}, JOUR), history)


class TestPrixTaillesBorne(unittest.TestCase):
    def test_bloc_de_tailles_borne(self):
        payload = {"maj": JOUR, "total": 2,
                   "by_link": {LIEN: fiche(PRIX_TAILLES_TAILLES + 20),
                               "https://a.test/products/court": fiche(4, 50.0)}}
        borne = borner_prix_tailles(payload)
        self.assertEqual(len(borne["by_link"][LIEN]["variantes"]),
                         PRIX_TAILLES_TAILLES)
        self.assertEqual(len(borne["by_link"]["https://a.test/products/court"]["variantes"]), 4)
        self.assertEqual(borne["total"], 2)
        self.assertEqual(borne["maj"], JOUR)

    def test_bornes_recalculees_sur_les_tailles_gardees(self):
        # Le prix le plus haut tombe dans les tailles coupées : la borne publiée
        # doit suivre ce qui reste, sans garder un maximum venu d'une variante
        # écartée.
        borne = borner_prix_tailles({"maj": JOUR, "total": 1,
                                     "by_link": {LIEN: fiche(PRIX_TAILLES_TAILLES + 10)}})
        record = borne["by_link"][LIEN]
        self.assertEqual(record["prix_max"], 100.0 + PRIX_TAILLES_TAILLES - 1)
        self.assertEqual(record["prix_min"], 100.0)

    def test_payload_sans_fiches_rendu_tel_quel(self):
        self.assertEqual(borner_prix_tailles({"total": 0}), {"total": 0})


@contextlib.contextmanager
def dans(chemin):
    ancien = os.getcwd()
    os.chdir(chemin)
    try:
        yield
    finally:
        os.chdir(ancien)


class TestPassageBorneLesFichiers(unittest.TestCase):
    def test_main_elague_l_historique_hors_catalogue(self):
        aujourdhui = date.today().isoformat()
        article = {"lien": LIEN, "prix": 90.0, "ancien_prix": 120.0,
                   "boutique": "BoutiqueTest", "nom": "Pièce",
                   "tailles": ["M"]}
        with tempfile.TemporaryDirectory() as d, dans(d):
            os.makedirs("data")
            with open("data/promos.json", "w", encoding="utf-8") as f:
                json.dump({"maj": aujourdhui, "items": [], "statut": {}}, f)
            with open("data/history.json", "w", encoding="utf-8") as f:
                json.dump({LIEN: entree(aujourdhui),
                           "https://a.test/products/parti": entree(aujourdhui)}, f)

            with mock.patch.object(scraper, "sources",
                                   return_value=[("BoutiqueTest", lambda: [dict(article)])]):
                self.assertEqual(scraper.main(), 0)

            with open("data/history.json", encoding="utf-8") as f:
                history = json.load(f)
            self.assertIn(LIEN, history)
            self.assertNotIn("https://a.test/products/parti", history)

    def test_run_size_prices_borne_les_tailles(self):
        with tempfile.TemporaryDirectory() as d:
            entree_promos = os.path.join(d, "promos.json")
            sortie = os.path.join(d, "prix_tailles.json")
            tailles = {"%d" % i: 100.0 + i for i in range(PRIX_TAILLES_TAILLES + 15)}
            with open(entree_promos, "w", encoding="utf-8") as f:
                json.dump({"maj": JOUR, "items": [{"lien": LIEN, "prix": 100.0,
                                                   "prix_par_taille": tailles}]}, f)

            run_size_prices(input_path=entree_promos, output_path=sortie,
                            fetch_remote_shopify=False, delay=0,
                            variants_path=None)

            with open(sortie, encoding="utf-8") as f:
                payload = json.load(f)
            record = payload["by_link"][LIEN]
            self.assertEqual(len(record["variantes"]), PRIX_TAILLES_TAILLES)
            self.assertEqual(payload["total"], 1)


class TestSimulation(unittest.TestCase):
    """`--simulation` annonce l'effet de la rétention sans rien écrire."""

    VIEUX = "https://a.test/products/vieux"

    def preparer(self, dossier, history, tailles, liens=None):
        os.makedirs(os.path.join(dossier, "data"))
        liens = (LIEN, self.VIEUX) if liens is None else liens
        with open(os.path.join(dossier, "data/promos.json"), "w", encoding="utf-8") as f:
            json.dump({"maj": JOUR, "items": [{"lien": lien} for lien in liens]}, f)
        with open(os.path.join(dossier, "data/history.json"), "w", encoding="utf-8") as f:
            json.dump(history, f)
        with open(os.path.join(dossier, "data/prix_tailles.json"), "w", encoding="utf-8") as f:
            json.dump(tailles, f)

    def test_compte_les_exclusions_sans_toucher_aux_fichiers(self):
        vieux = (date.fromisoformat(LIMITE) - timedelta(days=3)).isoformat()
        history = {
            LIEN: entree(JOUR),
            self.VIEUX: entree(vieux),
            "https://a.test/products/parti-1": entree(JOUR),
            "https://a.test/products/parti-2": entree(JOUR),
        }
        tailles = {"maj": JOUR, "total": 1,
                   "by_link": {LIEN: fiche(PRIX_TAILLES_TAILLES + 5)}}
        with tempfile.TemporaryDirectory() as d:
            self.preparer(d, history, tailles)
            avant = {}
            for nom in ("promos.json", "history.json", "prix_tailles.json"):
                with open(os.path.join(d, "data", nom), "rb") as f:
                    avant[nom] = f.read()
            sortie = io.StringIO()
            with dans(d), contextlib.redirect_stdout(sortie):
                code = retention.main(["--simulation"])
            texte = sortie.getvalue()
            for nom, contenu in avant.items():
                with open(os.path.join(d, "data", nom), "rb") as f:
                    self.assertEqual(f.read(), contenu, nom + " modifié")
        self.assertEqual(code, 0)
        self.assertIn("4 entrée(s) → 1", texte)
        self.assertIn("hors catalogue : 2", texte)
        self.assertIn("trop vieilles : 1", texte)
        self.assertIn("5 taille(s) au-delà du plafond de %d" % PRIX_TAILLES_TAILLES,
                      texte)
        self.assertIn("aucun fichier n'a été modifié", texte)

    def test_sans_option_rappelle_l_usage(self):
        sortie = io.StringIO()
        with contextlib.redirect_stdout(sortie):
            self.assertEqual(retention.main([]), 2)
        self.assertIn("--simulation", sortie.getvalue())

    def test_fichiers_absents_signales(self):
        with tempfile.TemporaryDirectory() as d, dans(d), \
                contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(retention.main(["--simulation"]), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
