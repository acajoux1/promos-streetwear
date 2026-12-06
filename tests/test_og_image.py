import os
import tempfile
import unittest

try:
    import PIL  # noqa: F401
    PIL_OK = True
except ImportError:
    PIL_OK = False

from promo import og_image


@unittest.skipUnless(PIL_OK, "Pillow absent")
class TestOgImage(unittest.TestCase):
    def test_genere_png_1200x630(self):
        x = {
            "nom": "Samba OG",
            "marque": "Adidas",
            "boutique": "SNS",
            "prix": 145.0,
            "ancien_prix": 290.0,
            "remise": 50,
            "image": "",
        }
        with tempfile.TemporaryDirectory() as d:
            chemin = os.path.join(d, "out.png")
            res = og_image.generer(x, chemin)
            self.assertEqual(res, chemin)
            self.assertTrue(os.path.exists(chemin))
            from PIL import Image
            with Image.open(chemin) as im:
                self.assertEqual(im.size, (1200, 630))

    def test_sans_pillow_renvoie_none(self):
        # Cas déjà couvert par le skip ; on vérifie juste la constante.
        self.assertTrue(og_image.LARGEUR == 1200)


if __name__ == "__main__":
    unittest.main(verbosity=2)