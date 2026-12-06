import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

from promo import incident


def faux(reponses):
    """Faux client d'API : répond selon (fragment de chemin, méthode)."""
    appels = []

    def appel(chemin, methode="GET", charge=None, jeton="", base=None):
        appels.append((methode, chemin, charge))
        for prefixe, meth, code, data in reponses:
            if prefixe in chemin and meth == methode:
                return code, data
        return 404, None

    appel.appels = appels
    return appel


VIDE = ("/search/issues", "GET", 200, {"items": []})
EXISTE = ("/search/issues", "GET", 200, {
    "items": [{"number": 7, "title": "Incident · Tests"}]})
EXISTE_IA = ("/search/issues", "GET", 200, {
    "items": [{"number": 12, "title": "Incident · Fournisseurs IA"}]})


class TestConstatCollecte(unittest.TestCase):
    """L'issue distingue un relevé partiel d'une collecte à l'arrêt."""

    MAINTENANT = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)

    def _promo(self, maj_h, collecte_h, muettes=()):
        def quand(h):
            return (self.MAINTENANT - timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ")
        statut = {"A": {"ok": True, "n": 600}}
        for nom in muettes:
            statut[nom] = {"ok": False, "n": 0}
        return {"maj": quand(maj_h), "collecte": quand(collecte_h),
                "statut": statut, "items": [{}] * 600}

    def test_releve_partiel_nomme_la_boutique_et_ne_relance_pas(self):
        texte = "\n".join(incident.constat_collecte(
            self._promo(5, 0.2, ("Footshop",)), self.MAINTENANT))
        self.assertIn("relevé partiel", texte)
        self.assertIn("Footshop", texte)
        self.assertIn("rien à relancer", texte)
        self.assertNotIn("ne tourne plus", texte)

    def test_collecte_a_l_arret_demande_une_relance(self):
        texte = "\n".join(incident.constat_collecte(
            self._promo(5, 5, ("Footshop",)), self.MAINTENANT))
        self.assertIn("la collecte ne tourne plus", texte)
        self.assertIn("relancer le workflow", texte)
        self.assertNotIn("relevé partiel", texte)

    def test_releve_complet_renvoie_au_journal(self):
        texte = "\n".join(incident.constat_collecte(self._promo(0.2, 0.2), self.MAINTENANT))
        self.assertIn("relevé complet", texte)
        self.assertIn("journal du run", texte)

    def test_fichier_illisible(self):
        self.assertIn("illisible", "\n".join(
            incident.constat_collecte({}, self.MAINTENANT)))

    def test_issue_de_collecte_porte_le_constat(self):
        with mock.patch.object(incident, "constat_collecte",
                               return_value=["- **relevé partiel** : Footshop muette", ""]):
            texte = incident.corps("Mise à jour des promos", "https://run/1", "main")
        self.assertIn("relevé partiel", texte)
        self.assertIn("https://run/1", texte)


class TestIncident(unittest.TestCase):
    def test_ouverture_avec_label(self):
        api = faux([VIDE, ("/repos/x/y/labels", "POST", 201, {}),
                    ("/repos/x/y/issues", "POST", 201, {"number": 9})])
        resultat = incident.signaler("Tests", "https://run/1", "failure", "main",
                                     "jeton", "x/y", api)
        self.assertEqual(resultat, "ouvert")
        creation = [a for a in api.appels if a[0] == "POST" and a[1].endswith("/issues")]
        self.assertEqual(len(creation), 1)
        self.assertEqual(creation[0][2]["title"], "Incident · Tests")
        self.assertEqual(creation[0][2]["labels"], ["incident"])
        self.assertIn("https://run/1", creation[0][2]["body"])

    def test_pas_de_doublon_pour_le_meme_run(self):
        api = faux([EXISTE, ("/comments?per_page=100", "GET", 200, [
            {"body": "déjà vu https://run/1"}]),
            ("/repos/x/y/issues/7/comments", "POST", 201, {})])
        resultat = incident.signaler("Tests", "https://run/1", "failure", "main",
                                     "jeton", "x/y", api)
        self.assertEqual(resultat, "déjà signalé")
        commentaires = [a for a in api.appels if a[0] == "POST"]
        self.assertEqual(commentaires, [])

    def test_commentaire_sur_une_issue_existante(self):
        api = faux([EXISTE, ("/comments?per_page=100", "GET", 200, [{"body": "autre"}]),
                    ("/repos/x/y/issues/7/comments", "POST", 201, {})])
        self.assertEqual(incident.signaler("Tests", "https://run/2", "failure",
                                           jeton="jeton", depot="x/y", requete=api),
                         "commenté")

    def test_fermeture_au_retour_au_vert(self):
        api = faux([EXISTE, ("/repos/x/y/issues/7/comments", "POST", 201, {}),
                    ("/repos/x/y/issues/7", "PATCH", 200, {})])
        self.assertEqual(incident.signaler("Tests", "https://run/1", "success",
                                           jeton="jeton", depot="x/y", requete=api),
                         "fermé")
        patch = [a for a in api.appels if a[0] == "PATCH"]
        self.assertEqual(patch[0][2], {"state": "closed"})

    def test_une_panne_ia_n_ouvre_qu_une_issue(self):
        """Canari, histoire, notes : une seule cause, donc une seule issue."""
        ouverture = faux([VIDE, ("/repos/x/y/labels", "POST", 201, {}),
                          ("/repos/x/y/issues", "POST", 201, {"number": 12})])
        self.assertEqual(
            incident.signaler("Canari des fournisseurs IA", "https://run/1", "failure",
                              "main", "jeton", "x/y", ouverture), "ouvert")
        creation = [a for a in ouverture.appels
                    if a[0] == "POST" and a[1].endswith("/issues")]
        self.assertEqual(len(creation), 1)
        self.assertEqual(creation[0][2]["title"], "Incident · Fournisseurs IA")
        self.assertIn("Canari des fournisseurs IA", creation[0][2]["body"])

        for workflow, url in (("Agent histoire", "https://run/2"),
                              ("Notes de style", "https://run/3"),
                              ("Agent structure", "https://run/4")):
            api = faux([EXISTE_IA,
                        ("/comments?per_page=100", "GET", 200, [{"body": "autre"}]),
                        ("/repos/x/y/issues/12/comments", "POST", 201, {})])
            self.assertEqual(incident.signaler(workflow, url, "failure", "main",
                                               "jeton", "x/y", api), "commenté")
            posts = [a for a in api.appels if a[0] == "POST"]
            self.assertEqual(len(posts), 1)  # commentaire, pas de nouvelle issue
            self.assertTrue(posts[0][1].endswith("/issues/12/comments"))
            self.assertIn(workflow, posts[0][2]["body"])
            self.assertIn(url, posts[0][2]["body"])

    def test_un_workflow_sans_cause_garde_sa_propre_issue(self):
        self.assertNotEqual(incident.cause("Surveillance du site publié"),
                            incident.cause("Notes de style"))
        self.assertEqual(incident.cause("Tests"), "Tests")
        self.assertEqual(incident.cause("Agent histoire"),
                         incident.cause("Notes de style"))

    def test_rien_sans_jeton(self):
        self.assertIn("rien à signaler",
                      incident.signaler("Tests", "", "failure"))

    def test_le_corps_traduit_le_statut_en_action(self):
        """Un code seul ne dit pas s'il faut changer une clé ou attendre."""
        texte = incident.corps(
            "Canari des fournisseurs IA", "https://run/1", "main",
            verdict={"quand": "2026-12-01T05:00:00+00:00", "panne": True,
                     "muets": ["Gemini", "Z.ai"], "repondants": [],
                     "detail": "Z.ai (HTTP 429 : quota) ; Gemini (HTTP 503)",
                     "code": 429, "repli": False})
        self.assertIn("quota épuisé", texte)
        self.assertIn("aucun repli configuré", texte)
        self.assertIn("Gemini, Z.ai", texte)

    def test_un_verdict_sans_panne_n_ajoute_rien(self):
        texte = incident.corps("Notes de style", "https://run/1", "main",
                               verdict={"panne": False, "degrade": False})
        self.assertNotIn("action :", texte)
        self.assertIn("Notes de style", texte)

    def test_l_action_par_defaut_ne_devine_pas(self):
        self.assertIn("statut 418 inattendu", incident.action(418))
        self.assertIn("aucun statut HTTP", incident.action(None))
        self.assertIn("clé refusée", incident.action(401))


WORKFLOWS = ("/repos/x/y/actions/workflows", "GET", 200, {"workflows": [
    {"id": 1, "name": "Canari des fournisseurs IA"},
    {"id": 2, "name": "Agent histoire"},
    {"id": 3, "name": "Notes de style"},
    {"id": 4, "name": "Agent structure"},
]})


def run(numero, conclusion, quand=None):
    r = {"conclusion": conclusion}
    if quand:
        r["created_at"] = quand
    return ("/actions/workflows/%d/runs" % numero, "GET", 200,
            {"workflow_runs": [r]})


def quand(jours):
    return (datetime.now(timezone.utc) - timedelta(days=jours)).isoformat()


def commentaires(date):
    return ("/repos/x/y/issues/12/comments?per_page=100", "GET", 200,
            [{"body": "autre", "created_at": date}])


def page_de_commentaires(page, nombre, date):
    """Une page de commentaires, tous à la même date."""
    return ("/repos/x/y/issues/12/comments?per_page=100&page=%d" % page, "GET", 200,
            [{"body": "run %d" % i, "created_at": date} for i in range(nombre)])


class TestFermetureDeLaCause(unittest.TestCase):
    """Une cause n'est réparée que quand tous ses workflows sont verts."""

    def lancer(self, reponses, verdict=None):
        api = faux(list(reponses) + [WORKFLOWS,
                    ("/repos/x/y/issues/12/comments", "POST", 201, {}),
                    ("/repos/x/y/issues/12", "PATCH", 200, {})])
        with mock.patch.object(incident, "verdict_fichier",
                               return_value=dict(verdict or {})):
            resultat = incident.signaler("Canari des fournisseurs IA", "https://run/1",
                                         "success", "main", "jeton", "x/y", api)
        return resultat, [a for a in api.appels if a[0] == "PATCH"]

    def test_une_panne_ia_encore_ouverte_garde_l_issue(self):
        """Un passage vert pendant une panne connue ne referme pas l'issue."""
        resultat, patchs = self.lancer(
            [EXISTE_IA], verdict={"panne": True, "suites_panne": 3})
        self.assertIn("gardée ouverte", resultat)
        self.assertIn("aucun fournisseur", resultat)
        self.assertEqual(patchs, [], "la panne n'est pas réparée par un passage sauté")

    def test_un_membre_encore_rouge_garde_l_issue_ouverte(self):
        resultat, patchs = self.lancer([EXISTE_IA, run(2, "success"),
                                        run(3, "failure"), run(4, "success")])
        self.assertIn("gardée ouverte", resultat)
        self.assertIn("Notes de style", resultat)
        self.assertEqual(patchs, [], "pas de fermeture tant que la cause est rouge")

    def test_toute_la_cause_verte_ferme_l_issue(self):
        resultat, patchs = self.lancer([EXISTE_IA, run(2, "success"),
                                        run(3, "success"), run(4, "success")])
        self.assertEqual(resultat, "fermé")
        self.assertEqual(len(patchs), 1)

    def test_un_api_illisible_ne_ferme_pas_a_l_aveugle(self):
        resultat, patchs = self.lancer([EXISTE_IA])
        self.assertIn("gardée ouverte", resultat)
        self.assertEqual(patchs, [])

    def test_un_membre_qui_n_a_pas_retente_depuis_ne_retient_pas_l_issue(self):
        """Un hebdomadaire tombé lundi ne doit pas fermer l'issue jusqu'au lundi."""
        resultat, patchs = self.lancer([
            EXISTE_IA, commentaires(quand(1)),
            run(2, "success", quand(0)), run(3, "success", quand(0)),
            run(4, "failure", quand(8))])
        self.assertEqual(resultat, "fermé")
        self.assertEqual(len(patchs), 1)

    def test_une_issue_longue_utilise_son_vrai_dernier_commentaire(self):
        """Cent commentaires ne sont qu'une page : la suite porte la bonne date."""
        resultat, patchs = self.lancer([
            EXISTE_IA, page_de_commentaires(1, 100, quand(8)),
            page_de_commentaires(2, 3, quand(1)),
            run(2, "success", quand(0)), run(3, "success", quand(0)),
            run(4, "failure", quand(5))])
        self.assertEqual(resultat, "fermé")
        self.assertEqual(len(patchs), 1)

    def test_un_membre_retente_depuis_le_commentaire_retient_l_issue(self):
        resultat, patchs = self.lancer([
            EXISTE_IA, commentaires(quand(2)),
            run(2, "success", quand(0)), run(3, "success", quand(0)),
            run(4, "failure", quand(1))])
        self.assertIn("gardée ouverte", resultat)
        self.assertIn("Agent structure", resultat)
        self.assertEqual(patchs, [])


class TestDernierCommentaire(unittest.TestCase):
    """La pagination de l'API ne doit pas faire passer un vieux commentaire
    pour le dernier."""

    ANCIEN, MILIEU, RECENT = ("2026-11-01T05:00:00+00:00",
                              "2026-11-15T05:00:00+00:00",
                              "2026-11-30T05:00:00+00:00")

    def test_la_derniere_page_donne_la_date(self):
        api = faux([page_de_commentaires(1, 100, self.ANCIEN),
                    page_de_commentaires(2, 100, self.MILIEU),
                    page_de_commentaires(3, 2, self.RECENT)])
        self.assertEqual(incident.dernier_commentaire("x/y", 12, "jeton", api),
                         incident.date_iso(self.RECENT))
        lues = [a[1] for a in api.appels if "comments?" in a[1]]
        self.assertEqual(len(lues), 3, "une page pleine doit être suivie")

    def test_une_page_incomplete_arrete_la_lecture(self):
        api = faux([page_de_commentaires(1, 1, self.MILIEU),
                    page_de_commentaires(2, 1, self.RECENT)])
        self.assertEqual(incident.dernier_commentaire("x/y", 12, "jeton", api),
                         incident.date_iso(self.MILIEU))
        self.assertEqual(len([a for a in api.appels if "comments?" in a[1]]), 1)

    def test_une_page_illisible_ne_donne_aucune_date(self):
        api = faux([page_de_commentaires(1, 100, self.ANCIEN)])
        self.assertIsNone(incident.dernier_commentaire("x/y", 12, "jeton", api))

    def test_le_compte_de_l_issue_donne_directement_la_derniere_page(self):
        """Deux cent cinquante commentaires : une page lue, pas trois."""
        api = faux([page_de_commentaires(3, 50, self.RECENT),
                    ("/repos/x/y/issues/12", "GET", 200, {"comments": 250})])
        self.assertEqual(incident.dernier_commentaire("x/y", 12, "jeton", api),
                         incident.date_iso(self.RECENT))
        lues = [a[1] for a in api.appels if "comments?" in a[1]]
        self.assertEqual(len(lues), 1)
        self.assertIn("&page=3", lues[0])

    def test_un_compte_illisible_repagine(self):
        """Sans compte lisible (404), la pagination reste le repli."""
        api = faux([page_de_commentaires(1, 100, self.ANCIEN),
                    page_de_commentaires(2, 2, self.RECENT)])
        self.assertEqual(incident.dernier_commentaire("x/y", 12, "jeton", api),
                         incident.date_iso(self.RECENT))
        self.assertEqual(len([a for a in api.appels if "comments?" in a[1]]), 2)


class TestVerdictLuParLIssue(unittest.TestCase):
    """Un verdict trop vieux ne doit pas se recopier dans l'issue."""

    def ecrire(self, contenu):
        d = tempfile.mkdtemp()
        chemin = Path(d) / "verdict.json"
        chemin.write_text(json.dumps(contenu), encoding="utf-8")
        return chemin

    def test_un_verdict_recent_est_lu(self):
        chemin = self.ecrire({"quand": quand(0), "panne": True, "code": 429})
        with mock.patch.object(incident, "VERDICT", chemin):
            self.assertEqual(incident.verdict_fichier().get("code"), 429)

    def test_un_verdict_ancien_est_ignore(self):
        chemin = self.ecrire({"quand": quand(1), "panne": True, "code": 429})
        with mock.patch.object(incident, "VERDICT", chemin):
            self.assertEqual(incident.verdict_fichier(), {})

    def test_un_verdict_sans_date_est_ignore(self):
        chemin = self.ecrire({"panne": True, "code": 429})
        with mock.patch.object(incident, "VERDICT", chemin):
            self.assertEqual(incident.verdict_fichier(), {})

    def test_un_fichier_absent_ne_dit_rien(self):
        with mock.patch.object(incident, "VERDICT", Path(tempfile.mkdtemp()) / "absent.json"):
            self.assertEqual(incident.verdict_fichier(), {})


if __name__ == "__main__":
    unittest.main(verbosity=2)
