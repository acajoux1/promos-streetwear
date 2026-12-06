#!/usr/bin/env python3
"""Génère une image Open Graph 1200×630 pour une fiche produit.

L'image porte la photo du produit, le prix, l'ancien prix et la remise, pour
que les aperçus sociaux (Twitter, Discord, iMessage) soient parlants. Le
fichier est écrit dans `p/` à côté de la fiche HTML correspondante.

Dépendance : Pillow (`pip install Pillow`). En son absence, la fonction renvoie
None et l'appelant retombe sur l'image OG générique.
"""
import io
import os
import urllib.error
import urllib.request

try:
    from PIL import Image, ImageDraw, ImageFont
    PIL_OK = True
except ImportError:  # pragma: no cover - environnement sans Pillow
    PIL_OK = False

LARGEUR = 1200
HAUTEUR = 630
FOND = (18, 18, 18)
ACCENT = (245, 197, 24)
TEXTE = (245, 245, 245)
MUTED = (160, 160, 160)
ROUGE = (220, 60, 60)

POLICE = os.path.join("fonts", "DejaVuSans-Bold.ttf")


def _police(taille):
    if not PIL_OK:
        return None
    try:
        return ImageFont.truetype(POLICE, taille)
    except (OSError, IOError):
        try:
            return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", taille)
        except (OSError, IOError):
            return ImageFont.load_default()


def _charger_image(url, timeout=15):
    if not url:
        return None
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "promos-og/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read()
        img = Image.open(io.BytesIO(data))
        img.load()
        return img.convert("RGBA")
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def _redimensionner_cover(img, largeur, hauteur):
    ratio = max(largeur / img.width, hauteur / img.height)
    nw, nh = int(img.width * ratio), int(img.height * ratio)
    img = img.resize((nw, nh), Image.LANCZOS)
    x = (nw - largeur) // 2
    y = (nh - hauteur) // 2
    return img.crop((x, y, x + largeur, y + hauteur))


def generer(x, chemin_sortie):
    """Génère l'image et écrit `chemin_sortie` (PNG). Renvoie le chemin ou None."""
    if not PIL_OK:
        return None
    try:
        img = Image.new("RGB", (LARGEUR, HAUTEUR), FOND)
        draw = ImageDraw.Draw(img)

        # Zone photo à gauche.
        zone_photo = (60, 60, 620, HAUTEUR - 60)
        lp, tp, rp, bp = zone_photo
        photo = _charger_image(x.get("image"))
        if photo is not None:
            photo = _redimensionner_cover(photo, rp - lp, bp - tp)
            img.paste(photo.convert("RGB"), (lp, tp))
        else:
            draw.rectangle(zone_photo, fill=(40, 40, 40))

        # Cadre fin autour de la photo.
        draw.rectangle(zone_photo, outline=(60, 60, 60), width=2)

        # Colonne de droite : texte.
        x0 = 660
        y = 70
        marque = str(x.get("marque") or "").strip()
        if marque:
            draw.text((x0, y), marque.upper(), fill=MUTED, font=_police(26))
            y += 40

        nom = str(x.get("nom") or "").strip()
        # Enveloppement simple du titre.
        lignes = []
        mots = nom.split()
        ligne = ""
        for mot in mots:
            test = (ligne + " " + mot).strip()
            if _police(40).getlength(test) <= (LARGEUR - x0 - 40):
                ligne = test
            else:
                if ligne:
                    lignes.append(ligne)
                ligne = mot
        if ligne:
            lignes.append(ligne)
        for l in lignes[:3]:
            draw.text((x0, y), l, fill=TEXTE, font=_police(40))
            y += 50
        y += 10

        prix = x.get("prix")
        try:
            prix_txt = f"{float(prix):.2f} €".replace(".", ",")
        except (TypeError, ValueError):
            prix_txt = "prix ?"
        draw.text((x0, y), prix_txt, fill=ACCENT, font=_police(72))
        y += 90

        ancien = x.get("ancien_prix")
        if ancien:
            try:
                ancien_txt = f"{float(ancien):.2f} €".replace(".", ",")
                w = _police(30).getlength(ancien_txt)
                draw.text((x0, y), ancien_txt, fill=MUTED, font=_police(30))
                draw.line((x0, y + 18, x0 + w, y + 18), fill=MUTED, width=2)
                y += 50
            except (TypeError, ValueError):
                pass

        remise = x.get("remise")
        if isinstance(remise, (int, float)) and not isinstance(remise, bool):
            badge = f"-{int(remise)} %"
            bw = _police(34).getlength(badge) + 30
            bh = 46
            bx, by = x0, y
            draw.rounded_rectangle((bx, by, bx + bw, by + bh), radius=8, fill=ROUGE)
            draw.text((bx + 15, by + 6), badge, fill=TEXTE, font=_police(34))
            y += bh + 20

        boutique = str(x.get("boutique") or "").strip()
        if boutique:
            draw.text((x0, y), boutique, fill=MUTED, font=_police(24))
            y += 40

        # Pied de page.
        draw.text((60, HAUTEUR - 50), "PROMOS.", fill=ACCENT, font=_police(30))
        draw.text((200, HAUTEUR - 46), "radar des promos streetwear", fill=MUTED, font=_police(20))

        os.makedirs(os.path.dirname(chemin_sortie) or ".", exist_ok=True)
        img.save(chemin_sortie, format="PNG", optimize=True)
        return chemin_sortie
    except Exception:
        return None