import unittest
from datetime import datetime, timedelta, timezone

from promo.verifie_sante import collecte_morte, diagnostic

MAINTENANT = datetime(2026, 11, 21, 12, 0, tzinfo=timezone.utc)


def iso(delta):
    return (MAINTENANT - delta).strftime("%Y-%m-%dT%H:%M:%SZ")


def promo(maj=None, articles=600, statut=None, collecte=None):
    maj = maj or (MAINTENANT - timedelta(minutes=20)).strftime("%Y-%m-%dT%H:%M:%SZ")
    if collecte is None:
        collecte = maj
    return {"maj": maj, "collecte": collecte,
            "statut": statut or {"A": {"ok": True, "n": articles}},
            "items": [{} for _ in range(articles)]}


class TestDiagnosticSante(unittest.TestCase):
    def test_collecte_saine(self):
        self.assertEqual(diagnostic(promo(), {"boutiques": {"A": {"n": 600, "avant": 600, "alerte": False}}},
                                    MAINTENANT), [])

    def test_releve_fige(self):
        vieux = (MAINTENANT - timedelta(hours=8)).strftime("%Y-%m-%dT%H:%M:%SZ")
        problemes = diagnostic(promo(maj=vieux), {}, MAINTENANT)
        self.assertTrue(any("vieux" in p for p in problemes))

    def test_releve_partiel_et_collecte_qui_tourne(self):
        # Une boutique muette fige `maj` (5 h) mais `collecte` avance : ce n’est
        # pas une collecte à l’arrêt, et il n’y a rien à relancer.
        p = promo(maj=iso(timedelta(hours=5)), collecte=iso(timedelta(minutes=10)),
                  statut={"A": {"ok": True, "n": 600}, "B": {"ok": False, "n": 0}})
        problemes = diagnostic(p, {}, MAINTENANT)
        self.assertTrue(any("relevé partiel" in x and "B" in x for x in problemes))
        self.assertFalse(any("vieux" in x for x in problemes))
        self.assertFalse(any("aucune tentative" in x for x in problemes))
        self.assertFalse(collecte_morte(p, MAINTENANT))

    def test_collecte_a_l_arret(self):
        p = promo(maj=iso(timedelta(hours=5)), collecte=iso(timedelta(hours=5)))
        problemes = diagnostic(p, {}, MAINTENANT)
        self.assertTrue(any("aucune tentative de collecte" in x for x in problemes))
        self.assertTrue(any("vieux" in x for x in problemes))
        self.assertTrue(collecte_morte(p, MAINTENANT))

    def test_releve_sans_date_de_tentative(self):
        p = promo()
        p.pop("collecte")
        self.assertTrue(any("date de collecte absente" in x
                            for x in diagnostic(p, {}, MAINTENANT)))

    def test_toutes_repondent_mais_rien_ne_remonte(self):
        p = promo(maj=iso(timedelta(hours=5)), collecte=iso(timedelta(minutes=5)))
        problemes = diagnostic(p, {}, MAINTENANT)
        self.assertTrue(any("alors que la collecte tourne" in x for x in problemes))
        self.assertFalse(collecte_morte(p, MAINTENANT))

    def test_fichier_absent_laisse_relancer(self):
        self.assertTrue(collecte_morte({}, MAINTENANT))

    def test_boutique_muette_et_effondrement(self):
        problemes = diagnostic(
            promo(articles=600, statut={"A": {"ok": False, "n": 0}}),
            {"boutiques": {"A": {"n": 12, "avant": 700, "alerte": True}}},
            MAINTENANT,
        )
        self.assertTrue(any("n’a pas répondu" in p for p in problemes))
        self.assertTrue(any("12 articles" in p for p in problemes))

    def test_catalogue_trop_petit(self):
        problemes = diagnostic(promo(articles=12), {}, MAINTENANT)
        self.assertTrue(any("articles seulement" in p for p in problemes))

    def test_depot_trop_gros(self):
        problemes = diagnostic(promo(), {}, MAINTENANT, taille_mo=350)
        self.assertTrue(any("Mo publiés" in p for p in problemes))
        self.assertEqual(diagnostic(promo(), {}, MAINTENANT, taille_mo=12), [])


if __name__ == "__main__":
    unittest.main()
