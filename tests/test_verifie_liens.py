import unittest

from promo import verifie_liens


class TestVerifier(unittest.TestCase):
    def test_tous_vivants(self):
        def ouvrir(url, t):
            return 200
        self.assertEqual(verifie_liens.verifier(["https://a", "https://b"],
                                               ouvrir=ouvrir), [])

    def test_lien_404_est_mort(self):
        def ouvrir(url, t):
            return 404 if url == "https://mort" else 200
        morts = verifie_liens.verifier(["https://mort", "https://vivant"],
                                       ouvrir=ouvrir)
        self.assertEqual(morts, [("https://mort", 404)])

    def test_reseau_mort(self):
        def ouvrir(url, t):
            return 0
        morts = verifie_liens.verifier(["https://x"], ouvrir=ouvrir)
        self.assertEqual(morts[0][0], "https://x")

    def test_dedup(self):
        appels = []

        def ouvrir(url, t):
            appels.append(url)
            return 200
        verifie_liens.verifier(["https://a", "https://a"], ouvrir=ouvrir)
        self.assertEqual(appels, ["https://a"])

    def test_redirection_3xx_vivante(self):
        def ouvrir(url, t):
            return 301
        self.assertEqual(verifie_liens.verifier(["https://a"], ouvrir=ouvrir), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)