import json
import os
import tempfile
import unittest
from unittest import mock
from urllib import error as urlerror

from promo import scraper


class TestDatePubliee(unittest.TestCase):
    """`maj` ne doit dater que les relevés réellement complets.

    Quand une boutique ne répond pas, ses anciens prix sont republiés : les
    dater de l'heure du passage ferait passer du vieux pour du frais.
    """

    ANCIEN = "2026-12-01T09:32:31Z"
    TENTATIVE = "2026-12-06T06:17:52Z"

    def test_releve_complet_avance_la_date(self):
        statut = {"A": {"ok": True}, "B": {"ok": True}}
        self.assertTrue(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, True), self.TENTATIVE)

    def test_une_boutique_muette_garde_la_date_du_dernier_releve_complet(self):
        statut = {"A": {"ok": True}, "B": {"ok": False}}
        self.assertFalse(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, False), self.ANCIEN)

    def test_toutes_les_boutiques_muettes_gardent_la_date(self):
        statut = {"A": {"ok": False}, "B": {"ok": False}}
        self.assertFalse(scraper.releve_complet(statut, ["A", "B"]))
        self.assertEqual(
            scraper.date_publiee(self.ANCIEN, self.TENTATIVE, False), self.ANCIEN)

    def test_premier_passage_en_echec_publie_la_tentative(self):
        self.assertEqual(scraper.date_publiee(None, self.TENTATIVE, False),
                         self.TENTATIVE)

    def test_boutique_absente_du_statut_compte_comme_muette(self):
        self.assertFalse(scraper.releve_complet({"A": {"ok": True}}, ["A", "B"]))
        self.assertFalse(scraper.releve_complet({}, []))


class TestChoixOffre(unittest.TestCase):
    def test_prix_barre_vient_de_la_meme_variante(self):
        variantes = [
            {"price": "99.00", "compare_at_price": "150.00", "available": True},
            {"price": "79.00", "compare_at_price": None, "available": True},
            {"price": "59.00", "compare_at_price": "199.00", "available": False},
        ]
        prix, ancien = scraper.choisir_offre(variantes)
        self.assertEqual(prix, 99.0)
        self.assertEqual(ancien, 150.0)

    def test_aucune_variante_soldee(self):
        variantes = [
            {"price": "120.00", "compare_at_price": "120.00", "available": True},
            {"price": "110.00", "compare_at_price": None, "available": True},
        ]
        self.assertEqual(scraper.choisir_offre(variantes), (None, None))

    def test_variante_la_moins_chere_parmi_les_soldees(self):
        variantes = [
            {"price": "80.00", "compare_at_price": "100.00", "available": True},
            {"price": "70.00", "compare_at_price": "140.00", "available": True},
        ]
        self.assertEqual(scraper.choisir_offre(variantes), (70.0, 140.0))

    def test_variantes_shopify_prix_par_taille(self):
        produit = {
            "variants": [
                {"id": 11, "option1": "43 / RECONDITIONNÉ / RD172", "price": "799.00", "compare_at_price": "1189.00", "available": True},
                {"id": 12, "option1": "42 / RECONDITIONNÉ / 61065", "price": "999.00", "compare_at_price": "1989.00", "available": True},
                {"id": 13, "option1": "42 / RECONDITIONNÉ / 78686", "price": "499.00", "compare_at_price": "400.00", "available": False},
            ]
        }
        variantes = scraper.variantes_shopify(produit)
        self.assertEqual([v["taille"] for v in variantes],
                         ["43 / RECONDITIONNÉ / RD172", "42 / RECONDITIONNÉ / 61065", "42 / RECONDITIONNÉ / 78686"])
        self.assertEqual([v["prix"] for v in variantes], [799.0, 999.0, 499.0])
        self.assertIsNone(variantes[2]["ancien_prix"])
        self.assertFalse(variantes[2]["disponible"])

    def test_taille_variante_ignore_le_coloris(self):
        self.assertEqual(scraper.taille_variante({"option1": "Noir", "option2": "42.5"}), "42.5")
        self.assertEqual(scraper.taille_variante({"option1": "M", "option2": "Noir"}), "M")

    def test_marque_deduite_du_nom(self):
        self.assertEqual(scraper.marque_de("Air Jordan 1 Low"), "Air Jordan")
        self.assertEqual(scraper.marque_de("New Balance 550"), "New Balance")
        self.assertEqual(scraper.marque_de("Veste inconnue"), "Veste")


class TestFetchResilience(unittest.TestCase):
    def test_timeout_reessaie_puis_leve(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise TimeoutError("delai depasse")

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(TimeoutError):
                scraper.fetch("http://exemple.test", essais=3, ouvrir=ouvrir, delai=0)
        self.assertEqual(appels["n"], 3)

    def test_http_5xx_reessaie_puis_leve(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise urlerror.HTTPError(url, 503, "indisponible", {}, None)

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(urlerror.HTTPError) as ctx:
                scraper.fetch("http://exemple.test", essais=4, ouvrir=ouvrir, delai=0)
        self.assertEqual(ctx.exception.code, 503)
        self.assertEqual(appels["n"], 4)

    def test_http_4xx_ne_reessaie_pas(self):
        appels = {"n": 0}

        def ouvrir(url, timeout):
            appels["n"] += 1
            raise urlerror.HTTPError(url, 404, "introuvable", {}, None)

        with mock.patch.object(scraper.time, "sleep"):
            with self.assertRaises(urlerror.HTTPError):
                scraper.fetch("http://exemple.test", essais=4, ouvrir=ouvrir, delai=0)
        self.assertEqual(appels["n"], 1)

    def test_fetch_json_invalide_leve_valueerror(self):
        with mock.patch.object(scraper, "fetch", return_value="{pas du json"):
            with self.assertRaises(ValueError):
                scraper.fetch_json("http://exemple.test")


class TestCollecterBoutique(unittest.TestCase):
    def test_journalise_timeout_et_reprend_les_anciens(self):
        anciens = [{"boutique": "B", "lien": "http://x/1"}]

        def fn():
            raise TimeoutError("delai depasse")

        r, statut = scraper.collecter_boutique(
            "B", fn, ancien_items=anciens, tentative="2026-12-08T00:00:00Z",
            dernier_reussi="2026-12-07T00:00:00Z")
        self.assertEqual(r, anciens)
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "TimeoutError")
        self.assertEqual(statut["erreur"]["boutique"], "B")
        self.assertEqual(statut["dernier_releve_reussi"], "2026-12-07T00:00:00Z")

    def test_journalise_http_5xx(self):
        def fn():
            raise urlerror.HTTPError("http://x", 500, "boom", {}, None)

        r, statut = scraper.collecter_boutique("B", fn, tentative="T")
        self.assertEqual(r, [])
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "HTTPError")
        self.assertEqual(statut["erreur"]["http_status"], 500)

    def test_journalise_json_invalide(self):
        def fn():
            raise ValueError("JSON invalide")

        r, statut = scraper.collecter_boutique("B", fn, tentative="T")
        self.assertEqual(r, [])
        self.assertFalse(statut["ok"])
        self.assertEqual(statut["erreur"]["type"], "ValueError")


class TestMainCollecte(unittest.TestCase):
    def test_main_utilise_collecter_boutique_pour_chaque_source(self):
        with tempfile.TemporaryDirectory() as d:
            os.chdir(d)
            os.makedirs("data", exist_ok=True)
            source = mock.Mock(side_effect=TimeoutError("delai depasse"))

            def faux_charger(chemin, defaut):
                return defaut

            with mock.patch.object(scraper, "sources", return_value=[("BoutiqueTest", source)]), \
                 mock.patch.object(scraper, "charger", side_effect=faux_charger):
                code = scraper.main()
            self.assertEqual(code, 0)
            source.assert_called_once()
            with open("data/promos.json", encoding="utf-8") as f:
                statut = json.load(f)["statut"]["BoutiqueTest"]
            self.assertFalse(statut["ok"])
            self.assertEqual(statut["erreur"]["type"], "TimeoutError")


if __name__ == "__main__":
    unittest.main(verbosity=2)
