import unittest
from unittest import mock

from promo import canari_ia


def essai(nom, ok=True, detail="—", duree=0.4, contrat=None, code=None):
    return {"nom": nom, "modele": "m", "ok": ok, "detail": detail, "duree": duree,
            "code": code, "contrat": contrat}


LISTE = [{"nom": "Z.ai", "modele": "glm", "cle": "z"},
         {"nom": "Gemini", "modele": "g", "cle": "x"}]


class TestCanariFournisseursIa(unittest.TestCase):
    """Le canari ne doit être vert que si quelqu'un répond vraiment."""

    def lancer(self, essais, cle=True, ancien=None, fournisseurs=None):
        with mock.patch.object(canari_ia.c, "a_une_cle", return_value=cle), \
                mock.patch.object(canari_ia.c, "fournisseurs",
                                  return_value=fournisseurs or LISTE), \
                mock.patch.object(canari_ia.c, "diagnostic_fournisseurs",
                                  return_value=essais) as diag, \
                mock.patch.object(canari_ia.c, "resumer") as resume, \
                mock.patch.object(canari_ia.c, "log") as journal, \
                mock.patch.object(canari_ia.c, "annotation") as annot, \
                mock.patch.object(canari_ia.c, "lire_json",
                                  return_value=dict(ancien or {})), \
                mock.patch.object(canari_ia.c, "ecrire_json") as ecrire:
            code = canari_ia.main()
        return {"code": code, "resume": resume.call_args[0][0], "journal": journal,
                "diag": diag, "annot": annot,
                "verdict": ecrire.call_args[0][1] if ecrire.called else {}}

    def test_un_fournisseur_qui_repond_suffit(self):
        res = self.lancer([essai("Z.ai", False, "HTTP 429"),
                           essai("Gemini")])
        self.assertEqual(res["code"], 0)
        self.assertIn("Gemini", res["resume"])
        self.assertIn("assure le passage", res["resume"])
        res["diag"].assert_called_once_with(contrat=True)

    def test_personne_ne_repond_sort_en_echec(self):
        # C'est ce code 1 qui déclenche l'issue d'incident.
        res = self.lancer([essai("Z.ai", False, "HTTP 429", code=429),
                           essai("Gemini", False, "timed out")])
        self.assertEqual(res["code"], 1)
        self.assertIn("Aucun fournisseur ne répond", res["resume"])
        self.assertIn("05:20", res["resume"])
        self.assertIn("06:10", res["resume"])
        self.assertIn("Aucun fournisseur ne répond", res["journal"].call_args[0][0])
        self.assertEqual(res["annot"].call_args[0][0], "error")

    def test_la_panne_qui_dure_reste_verte_et_ne_reposte_plus(self):
        """Une panne déjà signalée ne commente plus l'issue chaque matin."""
        ancien = {"panne": True, "suites_panne": 1,
                  "panne_depuis": "2026-11-27T05:00:00+00:00"}
        res = self.lancer([essai("Z.ai", False, "HTTP 429", code=429),
                           essai("Gemini", False, "HTTP 503", code=503)],
                          ancien=ancien)
        self.assertEqual(res["code"], 0, "une panne connue ne doit plus être rouge")
        self.assertIn("Panne connue depuis le 2026-11-27", res["resume"])
        self.assertIn("2ᵉ passage", res["resume"])
        self.assertEqual(res["annot"].call_args[0][0], "warning")
        verdict = res["verdict"]
        self.assertTrue(verdict["panne"])
        self.assertTrue(verdict["connue"])
        self.assertEqual(verdict["suites_panne"], 2)
        self.assertEqual(verdict["panne_depuis"], "2026-11-27T05:00:00+00:00")

    def test_un_verdict_ancien_sans_compteur_ne_rougit_pas(self):
        """Le premier passage après ce changement ne recommentera pas l'issue."""
        res = self.lancer([essai("Z.ai", False, "HTTP 429", code=429),
                           essai("Gemini", False, "HTTP 503", code=503)],
                          ancien={"panne": True, "quand": "2026-12-05T05:00:00+00:00"})
        self.assertEqual(res["code"], 0)
        self.assertEqual(res["verdict"]["suites_panne"], 2)
        self.assertTrue(res["verdict"]["connue"])

    def test_une_panne_qui_revient_redevient_rouge(self):
        """Après un retour au vert, la panne suivante est une nouvelle."""
        res = self.lancer([essai("Z.ai", False, "HTTP 429", code=429),
                           essai("Gemini", False, "HTTP 503", code=503)],
                          ancien={"panne": False, "suites_panne": 0,
                                  "panne_depuis": None})
        self.assertEqual(res["code"], 1)
        self.assertEqual(res["verdict"]["suites_panne"], 1)
        self.assertFalse(res["verdict"]["connue"])
        self.assertTrue(res["verdict"]["panne_depuis"])

    def test_un_fournisseur_sans_cle_est_muet_dans_le_tableau(self):
        res = self.lancer([essai("Z.ai", False, "aucune clé configurée"),
                           essai("Gemini", False, "aucune clé configurée")])
        self.assertEqual(res["code"], 1)
        self.assertIn("aucune clé configurée", res["resume"])

    def test_sans_aucune_cle_le_canari_n_appelle_personne(self):
        # Un canari sans clé ne prouve rien : il le dit, reste vert et n'ouvre
        # pas d'issue. C'est l'absence de clé, pas une panne de fournisseur.
        res = self.lancer([], cle=False)
        self.assertEqual(res["code"], 0)
        self.assertIn("Aucune clé configurée", res["resume"])
        self.assertIn("ce n'est pas une panne", res["resume"])
        res["diag"].assert_not_called()
        res["annot"].assert_not_called()

    def test_le_detail_est_echappe_pour_le_tableau(self):
        res = self.lancer([essai("Z.ai", False, "HTTP 500 | bizarre"),
                           essai("Gemini")])
        self.assertEqual(res["code"], 0)
        self.assertIn("\\|", res["resume"])

    def test_un_muet_au_premier_passage_reste_vert_mais_prevenu(self):
        res = self.lancer([essai("Z.ai"), essai("Gemini", False, "HTTP 503", code=503)])
        self.assertEqual(res["code"], 0, "un muet isolé n'ouvre pas d'issue")
        self.assertIn("Dégradé", res["resume"])
        self.assertIn("Pas d'issue au premier passage", res["resume"])
        self.assertEqual(res["annot"].call_args[0][0], "warning")
        self.assertEqual(res["verdict"]["suites_degrade"], 1)
        self.assertTrue(res["verdict"]["degrade"])

    def test_deux_passages_degrades_ouvrent_l_issue(self):
        res = self.lancer([essai("Z.ai"), essai("Gemini", False, "HTTP 503", code=503)],
                          ancien={"suites_degrade": 1})
        self.assertEqual(res["code"], 1, "un muet qui dure n'est plus une surprise")
        self.assertIn("2ᵉ passage", res["resume"])
        verdict = res["verdict"]
        self.assertEqual(verdict["suites_degrade"], 2)
        self.assertEqual(verdict["code"], 503)
        self.assertEqual(verdict["fournisseur"], "Gemini")

    def test_un_vert_complet_remet_le_compteur_a_zero(self):
        res = self.lancer([essai("Z.ai"), essai("Gemini")],
                          ancien={"suites_degrade": 3})
        self.assertEqual(res["code"], 0)
        self.assertEqual(res["verdict"]["suites_degrade"], 0)
        self.assertFalse(res["verdict"]["degrade"])

    def test_le_contrat_json_est_signale(self):
        res = self.lancer([essai("Z.ai", contrat=True), essai("Gemini", contrat=False)])
        self.assertIn("Contrat JSON", res["resume"])
        self.assertIn("Gemini", res["resume"])
        self.assertFalse(res["verdict"]["contrat"]["Gemini"])

    def test_sans_repli_le_canari_le_dit(self):
        res = self.lancer([essai("Z.ai")],
                          fournisseurs=[{"nom": "Z.ai", "modele": "glm", "cle": "z"}])
        self.assertIn("Aucun repli configuré", res["resume"])
        niveaux = [a[0][0] for a in res["annot"].call_args_list]
        self.assertIn("notice", niveaux)
        self.assertFalse(res["verdict"]["repli"])

    def test_l_historique_des_durees_est_borne(self):
        ancien = {"durees": {"Z.ai": [1.0] * (canari_ia.HISTORIQUE - 1)}}
        res = self.lancer([essai("Z.ai", duree=2.0)], ancien=ancien)
        suite = res["verdict"]["durees"]["Z.ai"]
        self.assertEqual(len(suite), canari_ia.HISTORIQUE)
        self.assertEqual(suite[-1], 2.0)

    def test_la_mediane_ignore_le_nombre_pair_de_valeurs(self):
        self.assertIsNone(canari_ia.mediane([]))
        self.assertEqual(canari_ia.mediane([3.0]), 3.0)
        self.assertEqual(canari_ia.mediane([1.0, 3.0]), 2.0)
        self.assertEqual(canari_ia.mediane([5.0, 1.0, 3.0]), 3.0)


if __name__ == "__main__":
    unittest.main()
