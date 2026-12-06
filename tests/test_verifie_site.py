import io
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

from promo import verifie_site

MAINTENANT = datetime(2026, 11, 26, 12, 0, tzinfo=timezone.utc)
ACCUEIL = "<title>PROMOS. — radar des promos streetwear</title>"


def iso(delta):
    return (MAINTENANT - delta).strftime("%Y-%m-%dT%H:%M:%SZ")


def promo(maj=None, articles=600, collecte=None, statut=None):
    maj = maj or iso(timedelta(minutes=30))
    return {"maj": maj, "collecte": collecte or maj,
            "statut": statut or {"A": {"ok": True}},
            "items": [{} for _ in range(articles)]}


class TestDiagnosticSite(unittest.TestCase):
    def test_site_sain(self):
        self.assertEqual(verifie_site.diagnostic(promo(), ACCUEIL, MAINTENANT), [])

    def test_accueil_sans_le_mot_promos(self):
        problemes = verifie_site.diagnostic(promo(), "<h1>404</h1>", MAINTENANT)
        self.assertTrue(any("accueil" in p for p in problemes))

    def test_accueil_non_verifie_quand_il_n_a_pas_repondu(self):
        self.assertEqual(verifie_site.diagnostic(promo(), None, MAINTENANT), [])

    def test_releve_fige(self):
        vieux = (MAINTENANT - timedelta(hours=8)).strftime("%Y-%m-%dT%H:%M:%SZ")
        problemes = verifie_site.diagnostic(promo(maj=vieux), ACCUEIL, MAINTENANT)
        self.assertTrue(any("vieux" in p for p in problemes))

    def test_catalogue_incomplet(self):
        problemes = verifie_site.diagnostic(promo(articles=12), ACCUEIL, MAINTENANT)
        self.assertTrue(any("articles seulement" in p for p in problemes))

    def test_releve_partiel_n_est_pas_un_releve_vieux(self):
        p = promo(maj=iso(timedelta(hours=5)), collecte=iso(timedelta(minutes=5)),
                  statut={"A": {"ok": True}, "B": {"ok": False}})
        problemes = verifie_site.diagnostic(p, ACCUEIL, MAINTENANT)
        self.assertTrue(any("relevé partiel" in x and "B" in x for x in problemes))
        self.assertFalse(any("vieux" in x for x in problemes))

    def test_collecte_a_l_arret(self):
        p = promo(maj=iso(timedelta(hours=5)), collecte=iso(timedelta(hours=5)))
        problemes = verifie_site.diagnostic(p, ACCUEIL, MAINTENANT)
        self.assertTrue(any("aucune tentative de collecte" in x for x in problemes))

    def test_json_illisible_et_index_absent(self):
        with mock.patch.object(verifie_site, "charger",
                               side_effect=[(200, ACCUEIL), (200, "{"), (404, "")]):
            _, problemes = verifie_site.verifier("https://exemple.test/")
        self.assertTrue(any("illisible" in p for p in problemes))
        self.assertTrue(any("tailles_index" in p for p in problemes))

    def test_relance_sans_jeton_refusee(self):
        self.assertFalse(verifie_site.relancer("depot/test", ""))


class TestMainRelance(unittest.TestCase):
    """La relance est réservée à la collecte à l’arrêt, pas au relevé partiel."""

    def _promo(self, heures_maj, heures_tentative, muettes=()):
        """Dates relatives à maintenant : `main()` lit l’horloge réelle."""
        def quand(h):
            return (datetime.now(timezone.utc) - timedelta(hours=h)).strftime(
                "%Y-%m-%dT%H:%M:%SZ")
        statut = {"A": {"ok": True}}
        for nom in muettes:
            statut[nom] = {"ok": False}
        return {"maj": quand(heures_maj), "collecte": quand(heures_tentative),
                "statut": statut, "items": [{} for _ in range(600)]}

    def test_releve_partiel_ne_relance_pas(self):
        p = self._promo(5, 0.1, ("B",))
        sortie = io.StringIO()
        with mock.patch.object(verifie_site, "verifier", return_value=(p, ["relevé partiel depuis 5 h : B n’a pas répondu, les autres boutiques sont fraîches"])), \
             mock.patch.object(verifie_site, "relancer") as relancer, \
             mock.patch.object(verifie_site, "relance_utile") as utile, \
             mock.patch("sys.stdout", sortie):
            code = verifie_site.main()
        self.assertEqual(code, 1)
        relancer.assert_not_called()
        utile.assert_not_called()
        self.assertIn("Pas de relance", sortie.getvalue())

    def test_collecte_a_l_arret_relance(self):
        p = self._promo(5, 5, ("B",))
        sortie = io.StringIO()
        with mock.patch.object(verifie_site, "verifier", return_value=(p, ["aucune tentative de collecte depuis 5 h (seuil 3 h) : le passage horaire ne tourne plus"])), \
             mock.patch.object(verifie_site, "relance_utile", return_value=(True, "aucun passage récent")), \
             mock.patch.object(verifie_site, "relancer", return_value=True) as relancer, \
             mock.patch("sys.stdout", sortie):
            code = verifie_site.main()
        self.assertEqual(code, 1)
        relancer.assert_called_once()
        self.assertIn("Collecte relancée", sortie.getvalue())


class TestRelanceUtile(unittest.TestCase):
    def _api(self, runs):
        return lambda url, jeton: {"workflow_runs": runs}

    def test_passage_deja_en_cours(self):
        utile, raison = verifie_site.relance_utile(
            "jeton", api=self._api([{"status": "in_progress"}]), maintenant=MAINTENANT)
        self.assertFalse(utile)
        self.assertIn("en cours", raison)

    def test_passage_recent_ne_relance_pas(self):
        fin = (MAINTENANT - timedelta(minutes=5)).isoformat()
        utile, raison = verifie_site.relance_utile(
            "jeton", api=self._api([{"status": "completed", "updated_at": fin}]),
            maintenant=MAINTENANT)
        self.assertFalse(utile)
        self.assertIn("5 min", raison)

    def test_collecte_figee_depuis_longtemps(self):
        fin = (MAINTENANT - timedelta(hours=1)).isoformat()
        utile, _ = verifie_site.relance_utile(
            "jeton", api=self._api([{"status": "completed", "updated_at": fin}]),
            maintenant=MAINTENANT)
        self.assertTrue(utile)

    def test_api_illisible_laisse_relancer(self):
        self.assertTrue(verifie_site.relance_utile("jeton", api=lambda u, j: None)[0])

    def test_sans_jeton(self):
        self.assertFalse(verifie_site.relance_utile("")[0])


if __name__ == "__main__":
    unittest.main(verbosity=2)
