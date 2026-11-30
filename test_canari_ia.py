import unittest
from unittest import mock

import canari_ia


def essai(nom, ok=True, detail="—"):
    return {"nom": nom, "modele": "m", "ok": ok, "detail": detail, "duree": 0.4}


class TestCanariFournisseursIa(unittest.TestCase):
    """Le canari ne doit être vert que si quelqu'un répond vraiment."""

    def lancer(self, essais, cle=True):
        with mock.patch.object(canari_ia.c, "a_une_cle", return_value=cle), \
                mock.patch.object(canari_ia.c, "diagnostic_fournisseurs",
                                  return_value=essais) as diag, \
                mock.patch.object(canari_ia.c, "resumer") as resume, \
                mock.patch.object(canari_ia.c, "log") as journal:
            code = canari_ia.main()
        return code, resume.call_args[0][0], journal, diag

    def test_un_fournisseur_qui_repond_suffit(self):
        code, resume, _, diag = self.lancer([essai("Z.ai", False, "HTTP 429"),
                                             essai("Gemini")])
        self.assertEqual(code, 0)
        self.assertIn("Gemini", resume)
        self.assertIn("peuvent travailler", resume)
        diag.assert_called_once_with()

    def test_personne_ne_repond_sort_en_echec(self):
        # C'est ce code 1 qui déclenche l'issue d'incident.
        code, resume, journal, _ = self.lancer([essai("Z.ai", False, "HTTP 429"),
                                                essai("Gemini", False, "timed out")])
        self.assertEqual(code, 1)
        self.assertIn("Aucun fournisseur ne répond", resume)
        self.assertIn("05:20", resume)
        self.assertIn("06:10", resume)
        self.assertIn("Aucun fournisseur ne répond", journal.call_args[0][0])

    def test_un_fournisseur_sans_cle_est_muet_dans_le_tableau(self):
        code, resume, _, _ = self.lancer([essai("Z.ai", False, "aucune clé configurée"),
                                          essai("Gemini", False, "aucune clé configurée")])
        self.assertEqual(code, 1)
        self.assertIn("aucune clé configurée", resume)

    def test_sans_aucune_cle_le_canari_n_appelle_personne(self):
        # Un canari sans clé ne prouve rien : il le dit, mais il n'invente pas
        # une panne de fournisseur en interrogeant des adresses sans jeton.
        code, resume, _, diag = self.lancer([], cle=False)
        self.assertEqual(code, 1)
        self.assertIn("Aucune clé configurée", resume)
        diag.assert_not_called()

    def test_le_detail_est_echappe_pour_le_tableau(self):
        code, resume, _, _ = self.lancer([essai("Z.ai", False, "HTTP 500 | bizarre"),
                                          essai("Gemini")])
        self.assertEqual(code, 0)
        self.assertIn("\\|", resume)


if __name__ == "__main__":
    unittest.main()
