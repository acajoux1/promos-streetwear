import json
import os
import re
import unittest

from promo import feed


class TestLienSuivi(unittest.TestCase):
    def test_ajoute_utm(self):
        url = feed.lien_suivi("https://shop.example.com/p/123?color=red")
        self.assertIn("utm_source=promos", url)
        self.assertIn("utm_medium=fiche", url)
        self.assertIn("utm_campaign=deal", url)
        self.assertIn("color=red", url)

    def test_conserve_utm_existant(self):
        url = feed.lien_suivi("https://shop.example.com/p/123?utm_source=news")
        self.assertIn("utm_source=news", url)

    def test_vide(self):
        self.assertEqual(feed.lien_suivi(""), "")
        self.assertEqual(feed.lien_suivi(None), "")


class TestFicheJsonLd(unittest.TestCase):
    def _x(self):
        return {
            "nom": "Samba OG Cow Print",
            "marque": "Adidas",
            "boutique": "SNS",
            "prix": 145.0,
            "ancien_prix": 290.0,
            "remise": 50,
            "image": "https://img.example.com/samba.jpg",
            "lien": "https://sns.example.com/samba",
            "tailles": ["42", "43"],
            "chg": "2026-12-06",
        }

    def _extraire(self, html_text):
        m = re.search(r'<script type="application/ld\+json">(.*?)</script>',
                      html_text, re.S)
        self.assertIsNotNone(m)
        return json.loads(m.group(1))

    def test_fiche_contient_product_valide(self):
        h = feed.fiche_html(self._x(), None, "2026-12-06")
        ld = self._extraire(h)
        self.assertEqual(ld["@type"], "Product")
        self.assertEqual(ld["name"], "Adidas Samba OG Cow Print")
        self.assertEqual(ld["image"], "https://img.example.com/samba.jpg")
        self.assertIn("Samba OG Cow Print", ld["description"])
        self.assertTrue(ld["url"].endswith(".html"))
        self.assertEqual(ld["brand"]["name"], "Adidas")
        offre = ld["offers"]
        self.assertEqual(offre["@type"], "Offer")
        self.assertEqual(offre["price"], 145.0)
        self.assertEqual(offre["priceCurrency"], "EUR")
        self.assertEqual(offre["availability"], "https://schema.org/InStock")
        self.assertEqual(offre["seller"]["name"], "SNS")
        self.assertEqual(ld["additionalProperty"][0]["name"], "Remise")
        self.assertEqual(ld["additionalProperty"][0]["value"], "50 %")

    def test_fiches_existantes_parse(self):
        dossier = os.path.join(os.path.dirname(os.path.dirname(__file__)), "p")
        if not os.path.isdir(dossier):
            self.skipTest("pas de fiches p/")
        fichiers = [f for f in os.listdir(dossier) if f.endswith(".html")]
        self.assertTrue(fichiers)
        for nom in fichiers:
            with open(os.path.join(dossier, nom), encoding="utf-8") as f:
                texte = f.read()
            ld = self._extraire(texte)
            self.assertEqual(ld["@type"], "Product", nom)
            self.assertIn("offers", ld)
            self.assertEqual(ld["offers"]["priceCurrency"], "EUR")


if __name__ == "__main__":
    unittest.main(verbosity=2)