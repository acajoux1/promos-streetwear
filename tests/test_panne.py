"""Panne totale, de bout en bout, contre un vrai serveur local.

Les autres tests remplacent `_appeler` : ils vérifient la logique, pas le
transport. Ici un vrai serveur HTTP sur la boucle locale répond ce qu'on lui
demande — 503 en boucle, une réponse valide, ou rien du tout — pour que la
chaîne complète (`appeler` → `_passe` → `_appeler` → urllib) soit exercée sans
réseau et sans dépendance.
"""
import http.server
import socket
import sys
import threading
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "agents"))
import commun  # noqa: E402

REPONSE_OK = b'{"choices":[{"message":{"content":"ok"},"finish_reason":"stop"}]}'
REPONSE_503 = b'{"error":{"code":"1305","message":"surcharge"}}'


class Tete(http.server.BaseHTTPRequestHandler):
    """Le faux fournisseur : il répond toujours la même chose."""

    statut = 503
    corps = REPONSE_503
    recus = []
    chemins = []

    def do_POST(self):
        taille = int(self.headers.get("Content-Length") or 0)
        type(self).chemins.append(self.path)
        type(self).recus.append(self.rfile.read(taille))
        self.send_response(self.statut)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(self.corps)))
        self.end_headers()
        self.wfile.write(self.corps)

    def log_message(self, *args):  # pas de bruit dans la sortie des tests
        pass


class Fournisseur:
    """Un serveur sur un port libre, arrêté à la sortie du bloc."""

    def __init__(self, statut=503, corps=None):
        Tete.statut = statut
        Tete.corps = corps if corps is not None else REPONSE_503
        Tete.recus = []
        Tete.chemins = []
        self.serveur = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Tete)
        self.url = "http://127.0.0.1:%d" % self.serveur.server_address[1]
        self.requetes = Tete.recus
        self.chemins = Tete.chemins

    def __enter__(self):
        self.thread = threading.Thread(target=self.serveur.serve_forever, daemon=True)
        self.thread.start()
        return self

    def __exit__(self, *exc):
        self.serveur.shutdown()
        self.serveur.server_close()
        self.thread.join(5)


def port_ferme():
    """Un port sur lequel personne n'écoute : connexion refusée, sans réseau."""
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


class TestPanneTotale(unittest.TestCase):
    def tearDown(self):
        commun.oublier_dernier_appel()

    def appeler(self, url, nom="local"):
        liste = [{"nom": nom, "base": url, "modele": "m", "cle": "k"}]
        with mock.patch.object(commun, "fournisseurs", return_value=liste), \
                mock.patch.object(commun.time, "sleep"):
            return commun.appeler("systeme", "utilisateur")

    def test_un_503_partout_finit_en_panne_apres_deux_tours(self):
        with Fournisseur(503) as f:
            with self.assertRaises(commun.Echec) as ctx:
                self.appeler(f.url)
            self.assertTrue(ctx.exception.panne)
            self.assertEqual(ctx.exception.code, 503)
            self.assertEqual(len(f.requetes), 4,
                             "deux tours complets de deux essais, pas plus")
            self.assertIn("503", str(ctx.exception))
            self.assertEqual([nom for nom, _ in ctx.exception.echecs], ["local"])

    def test_un_serveur_absent_est_une_panne_de_transport(self):
        with self.assertRaises(commun.Echec) as ctx:
            self.appeler("http://127.0.0.1:%d" % port_ferme(), nom="absent")
        self.assertIsNone(ctx.exception.code)
        self.assertTrue(ctx.exception.reseau)
        self.assertTrue(ctx.exception.panne)

    def test_un_fournisseur_qui_repond_livre_son_texte(self):
        with Fournisseur(200, REPONSE_OK) as f:
            self.assertEqual(self.appeler(f.url), "ok")
            self.assertEqual(len(f.requetes), 1)
            self.assertTrue(f.chemins[0].endswith("/chat/completions"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
