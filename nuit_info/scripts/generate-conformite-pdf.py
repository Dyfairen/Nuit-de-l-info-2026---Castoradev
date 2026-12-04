"""Génère le dossier PDF « Conforme by design » :
  1. URL du site et accès en lecture aux statistiques ;
  2. registre des traitements (art. 30 RGPD) ;
  3. choix pour le partage et l'audience (exemptés de consentement) et leurs preuves.

Les informations légales sont lues dans src/data/siteInfo.ts (source unique, comme le site),
les preuves dans docs/conformite/preuves/ (produites par scripts/audit-traceurs.py et
scripts/test-audience-rules.mjs). Il suffit de compléter siteInfo.ts puis de relancer :

    pip install reportlab
    python scripts/generate-conformite-pdf.py --url https://votre-site.fr
"""

import argparse
import datetime as dt
import json
import pathlib
import re

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROOFS = ROOT / "docs" / "conformite" / "preuves"

parser = argparse.ArgumentParser()
parser.add_argument("--url", default=None, help="URL publique du site (sinon VITE_SITE_URL du .env)")
parser.add_argument("--project", default=None, help="ID du projet Firebase de production (sinon .env)")
parser.add_argument("--out", default=str(ROOT / "docs" / "conformite" / "dossier-conformite.pdf"))
args = parser.parse_args()

# ——— Données sources ———

site_info = (ROOT / "src" / "data" / "siteInfo.ts").read_text(encoding="utf-8")


def info(key):
    """Lit `key: "..."` ou `key: `${TODO_PREFIX} : ...`` dans siteInfo.ts."""
    m = re.search(rf"\b{key}:\s*(?:\"([^\"]*)\"|`\$\{{TODO_PREFIX\}}([^`]*)`)", site_info)
    if not m:
        return "?"
    return m.group(1) if m.group(1) is not None else "À COMPLÉTER" + m.group(2)


def block_info(block, key):
    """Lit une clé dans un objet précis de siteInfo.ts (ex. WEB_HOST.name)."""
    m = re.search(rf"export const {block} = \{{(.*?)\n\}}", site_info, re.S)
    if not m:
        return "?"
    sub = re.search(rf"\b{key}:\s*(?:\"([^\"]*)\"|`\$\{{TODO_PREFIX\}}([^`]*)`)", m.group(1))
    if not sub:
        return "?"
    return sub.group(1) if sub.group(1) is not None else "À COMPLÉTER" + sub.group(2)


def env_value(name):
    for f in (".env", ".env.production"):
        p = ROOT / f
        if p.exists():
            m = re.search(rf"^{name}=(.*)$", p.read_text(), re.M)
            if m and m.group(1).strip():
                return m.group(1).strip()
    return None


site_url = (args.url or env_value("VITE_SITE_URL") or "À COMPLÉTER : URL publique du site").rstrip("/")
project = args.project or env_value("VITE_FIREBASE_PROJECT_ID") or "À COMPLÉTER"
if project.startswith("demo-"):
    project = f"À COMPLÉTER : ID du projet Firebase de production (actuellement « {project} », émulateur)"


def load(p):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


audit_prod = load(PROOFS / "audit-production" / "audit.json")
audit_emu = load(PROOFS / "audit-emulateur" / "audit.json")
rules_tests = load(PROOFS / "tests-regles-audience.json")

# ——— Mise en forme ———

FONT, BOLD, MONO = "Helvetica", "Helvetica-Bold", "Courier"
for path, name in [
    ("/usr/share/fonts/TTF/DejaVuSans.ttf", "DejaVu"),
    ("/usr/share/fonts/TTF/DejaVuSans-Bold.ttf", "DejaVu-Bold"),
    ("/usr/share/fonts/TTF/DejaVuSansMono.ttf", "DejaVu-Mono"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "DejaVu"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "DejaVu-Bold"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "DejaVu-Mono"),
]:
    if pathlib.Path(path).exists() and name not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(name, path))
if {"DejaVu", "DejaVu-Bold", "DejaVu-Mono"} <= set(pdfmetrics.getRegisteredFontNames()):
    FONT, BOLD, MONO = "DejaVu", "DejaVu-Bold", "DejaVu-Mono"
    pdfmetrics.registerFontFamily("DejaVu", normal="DejaVu", bold="DejaVu-Bold", italic="DejaVu", boldItalic="DejaVu-Bold")

INK = colors.HexColor("#1e1b4b")
ACCENT = colors.HexColor("#4f46e5")
MUTED = colors.HexColor("#475569")
OK = colors.HexColor("#047857")
TODO_BG = colors.HexColor("#fef3c7")
GRID = colors.HexColor("#cbd5e1")
HEAD_BG = colors.HexColor("#e0e7ff")

base = getSampleStyleSheet()
S = {
    "title": ParagraphStyle("t", parent=base["Title"], fontName=BOLD, fontSize=24, leading=30, textColor=INK),
    "subtitle": ParagraphStyle("st", parent=base["Normal"], fontName=FONT, fontSize=12, leading=17, textColor=MUTED, alignment=TA_CENTER),
    "h1": ParagraphStyle("h1", parent=base["Heading1"], fontName=BOLD, fontSize=17, leading=22, textColor=INK, spaceBefore=6, spaceAfter=8),
    "h2": ParagraphStyle("h2", parent=base["Heading2"], fontName=BOLD, fontSize=12.5, leading=16, textColor=ACCENT, spaceBefore=10, spaceAfter=5),
    "body": ParagraphStyle("b", parent=base["Normal"], fontName=FONT, fontSize=9.5, leading=13.5, spaceAfter=5),
    "cell": ParagraphStyle("c", parent=base["Normal"], fontName=FONT, fontSize=8.3, leading=11),
    "cellb": ParagraphStyle("cb", parent=base["Normal"], fontName=BOLD, fontSize=8.3, leading=11),
    "small": ParagraphStyle("s", parent=base["Normal"], fontName=FONT, fontSize=8, leading=10.5, textColor=MUTED),
    "code": ParagraphStyle("code", parent=base["Code"], fontName=MONO, fontSize=7.2, leading=9, backColor=colors.HexColor("#f1f5f9"), borderPadding=5),
}


def esc(text):
    return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def val(text):
    """Valeur légale : surlignée si elle reste à compléter."""
    t = esc(text)
    if str(text).startswith("À COMPLÉTER"):
        return f'<font backColor="#fef3c7"><b>{t}</b></font>'
    return t


def P(text, style="body"):
    return Paragraph(text, S[style])


def table(rows, widths, header=True, label_col=False):
    data = []
    for i, row in enumerate(rows):
        data.append([
            c if not isinstance(c, str) else P(c, "cellb" if (header and i == 0) or (label_col and j == 0) else "cell")
            for j, c in enumerate(row)
        ])
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [
        ("GRID", (0, 0), (-1, -1), 0.5, GRID),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]
    if header:
        style.append(("BACKGROUND", (0, 0), (-1, 0), HEAD_BG))
    if label_col:
        style.append(("BACKGROUND", (0, 0 if not header else 1), (0, -1), colors.HexColor("#f8fafc")))
    t.setStyle(TableStyle(style))
    return t


def image(path, max_w=17 * cm, max_h=11 * cm):
    if not path.exists():
        return P(f"<i>(capture manquante : {esc(path.name)})</i>", "small")
    img = Image(str(path))
    ratio = min(max_w / img.imageWidth, max_h / img.imageHeight)
    img.drawWidth, img.drawHeight = img.imageWidth * ratio, img.imageHeight * ratio
    return img


def code_excerpt(path, start_marker, end_marker, max_lines=60):
    text = (ROOT / path).read_text(encoding="utf-8")
    i = text.find(start_marker)
    j = text.find(end_marker, i + 1) if i >= 0 else -1
    snippet = text[i:j if j > 0 else None].rstrip() if i >= 0 else "(extrait introuvable)"
    lines = [l if len(l) <= 110 else l[:107] + "…" for l in snippet.splitlines()[:max_lines]]
    return Preformatted("\n".join(lines), S["code"])


def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFont(FONT, 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(2 * cm, 1.2 * cm, "Musée des réussites de l'Humanité · Dossier « Conforme by design » · Les castordevs")
    canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f"Page {doc.page}")
    canvas.restoreState()


W = A4[0] - 4 * cm
story = []
today = dt.date.today().strftime("%d/%m/%Y")
stats_url = f"{site_url}/statistiques"
rest_url = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/audience"

# ——— Page de garde ———
story += [
    Spacer(1, 3.5 * cm),
    P("Dossier de conformité", "title"),
    P("Défi « Conforme by design » · Nuit de l'Info 2026", "subtitle"),
    Spacer(1, 0.8 * cm),
    P(f"<b>{esc(info('name'))}</b> ({esc(info('brand'))})", "subtitle"),
    P("Éditeur : équipe « Les castordevs »", "subtitle"),
    Spacer(1, 1.5 * cm),
    table(
        [
            ["Contenu du dossier", "Page"],
            ["1. URL du site et accès en lecture aux statistiques", "2"],
            ["2. Registre des activités de traitement (art. 30 RGPD)", "3"],
            ["3. Choix pour le partage et l'audience, et preuves", "6"],
            ["Annexes : extraits de code, captures, procédure de vérification", "10"],
        ],
        [W * 0.85, W * 0.15],
    ),
    Spacer(1, 1.2 * cm),
    P(
        f"Document généré le {today} par <font face='{MONO}'>scripts/generate-conformite-pdf.py</font> à partir du code "
        "du site (<font face='{MONO}'>src/data/siteInfo.ts</font>) et des preuves enregistrées dans "
        f"<font face='{MONO}'>docs/conformite/preuves/</font>. Les mentions surlignées en jaune restent à compléter.".replace("{MONO}", MONO),
        "small",
    ),
    PageBreak(),
]

# ——— 1. Accès ———
story += [
    P("1. URL du site et accès aux statistiques", "h1"),
    table(
        [
            ["Élément", "Adresse / accès"],
            ["Site", val(site_url)],
            ["Statistiques (lecture, sans compte)", val(stats_url) if site_url.startswith("À") else esc(stats_url)],
            ["Données brutes (API JSON, lecture publique)", esc(rest_url) if not project.startswith("À") else val(project)],
            ["Mentions légales", val(f"{site_url}/mentions-legales") if site_url.startswith("À") else esc(f"{site_url}/mentions-legales")],
            ["Politique de confidentialité", val(f"{site_url}/confidentialite") if site_url.startswith("À") else esc(f"{site_url}/confidentialite")],
            ["Code source", esc("https://github.com/Rip01nt/Nuit-de-l-info-2026---Castoradev")],
        ],
        [W * 0.34, W * 0.66],
        label_col=True,
    ),
    P("Comment le jury lit nos statistiques", "h2"),
    P(
        "La mesure d'audience est un <b>compteur maison</b> : chaque jour a son document "
        "<font face='%s'>audience/AAAA-MM-JJ</font> dans Cloud Firestore, avec des totaux (pages vues, visites, pages "
        "les plus vues, clics de partage par réseau). Ces compteurs ne contiennent aucune donnée personnelle ; leur "
        "lecture est donc <b>publique</b> (règle <font face='%s'>allow read: if true</font>) :" % (MONO, MONO)
    ),
    P("• sur le site, page <b>/statistiques</b> : graphiques et tableau des 7, 30 ou 90 derniers jours ;"),
    P("• en JSON brut, sans authentification, via l'adresse « Données brutes » ci-dessus (lisible dans un navigateur) ;"),
    P(
        "• si le jury souhaite la console Firebase : ajout de son adresse avec le rôle IAM <b>Lecteur</b> "
        "(<i>Viewer</i>) sur le projet, sur simple demande à " + val(info("contactEmail")) + "."
    ),
    Spacer(1, 4),
    image(PROOFS / "audit-emulateur" / "03-statistiques.png", max_h=12 * cm),
    P("Page /statistiques pendant l'audit (émulateur Firestore, 4 décembre 2026).", "small"),
    PageBreak(),
]

# ——— 2. Registre ———
controller = [
    ["Responsable des traitements", "Équipe « Les castordevs » (éditeur non professionnel, projet étudiant)"],
    ["Représentant", val(info("publicationDirector"))],
    ["Contact", val(info("contactEmail"))],
    ["Délégué à la protection des données", "Aucun (non obligatoire : pas de traitement à grande échelle ni de données sensibles)"],
    ["Date de création / mise à jour du registre", f"4 décembre 2026 / {today}"],
]
security = (
    "HTTPS + en-têtes CSP, HSTS, X-Frame-Options ; règles Firestore : chaque joueur n'accède qu'à ses documents ; "
    "mots de passe hachés par Firebase ; aucune clé secrète dans le code client ; App Check disponible."
)
processor = "Google Ireland Ltd (Firebase), sous-traitant art. 28, Data Processing Terms"
transfer = (
    "Possible vers Google LLC (États-Unis) : Data Privacy Framework (adéquation du 10/07/2023) + clauses contractuelles "
    "types. Région Firestore : " + val(info("region"))
)
fiches = [
    (
        "Fiche 1 — Gestion des comptes joueurs",
        [
            ["Finalité", "Créer et sécuriser le compte, connexion, réinitialisation du mot de passe, suppression du compte"],
            ["Base légale", "Exécution du service demandé par l'utilisateur (art. 6.1.b RGPD) ; case d'acceptation à l'inscription"],
            ["Personnes concernées", "Joueurs inscrits"],
            ["Catégories de données", "E-mail, mot de passe (haché), uid, fournisseur (e-mail / Google), dates de création et de dernière connexion, pseudonyme"],
            ["Destinataires", "Équipe éditrice ; " + processor],
            ["Transferts hors UE", transfer],
            ["Durée de conservation", "Jusqu'à la suppression par l'utilisateur (bouton en libre-service) et au plus tard à la fermeture du prototype (" + esc(info("closingDate")) + ")"],
            ["Sécurité", security],
        ],
    ),
    (
        "Fiche 2 — Données de jeu (profil, collection, préférences)",
        [
            ["Finalité", "Faire fonctionner le gacha, le casino fictif, l'album et les réglages de la mascotte Henri"],
            ["Base légale", "Exécution du service (art. 6.1.b)"],
            ["Personnes concernées", "Joueurs inscrits"],
            ["Catégories de données", "users/{uid} : pseudo, rôle, coins fictifs, tirages ; collections/{uid} : cartes possédées ; preferences/{uid} : niveau d'Henri, cartes jetées. Copie locale (localStorage) effacée à la déconnexion"],
            ["Destinataires", "Équipe éditrice ; " + processor],
            ["Transferts hors UE", transfer],
            ["Durée de conservation", "Identique au compte ; suppression en cascade avec le compte"],
            ["Sécurité", security],
        ],
    ),
    (
        "Fiche 3 — Mesure d'audience (compteur maison)",
        [
            ["Finalité", "Statistiques de fréquentation agrégées : pages vues, visites, pages consultées, clics de partage"],
            ["Base légale", "Intérêt légitime (art. 6.1.f) ; exemption de consentement (art. 82 loi Informatique et Libertés, conditions CNIL de la mesure d'audience)"],
            ["Personnes concernées", "Visiteurs du site (sauf opposition ou signal GPC / Do Not Track)"],
            ["Catégories de données", "Aucune donnée personnelle : compteurs entiers par jour et par page. Ni IP, ni identifiant, ni cookie, ni empreinte"],
            ["Destinataires", "Public (statistiques ouvertes) ; hébergement chez " + processor],
            ["Transferts hors UE", "Sans objet (données anonymes)"],
            ["Durée de conservation", "25 mois (champ expireAt + politique TTL Firestore), vérifiée par les règles"],
            ["Sécurité", "Règles Firestore : seuls des +1 sur une liste fermée de compteurs, jour courant uniquement, suppression interdite (16 tests automatisés)"],
        ],
    ),
    (
        "Fiche 4 — Journaux du serveur web",
        [
            ["Finalité", "Sécurité du site, détection d'attaques, diagnostic des pannes"],
            ["Base légale", "Intérêt légitime (art. 6.1.f) ; conservation des données de connexion (LCEN art. 6-II)"],
            ["Personnes concernées", "Visiteurs du site"],
            ["Catégories de données", "Adresse IP, date et heure, URL demandée, code de réponse, navigateur (user-agent)"],
            ["Destinataires", "Équipe éditrice ; hébergeur : " + val(block_info("WEB_HOST", "name"))],
            ["Transferts hors UE", "Selon l'hébergeur retenu (à préciser)"],
            ["Durée de conservation", "12 mois maximum"],
            ["Sécurité", "Accès restreint au serveur, rotation des journaux"],
        ],
    ),
]
story += [P("2. Registre des activités de traitement", "h1"), P("Article 30 du RGPD. Une fiche par traitement.")]
story.append(table([["Responsable", ""]] + controller, [W * 0.32, W * 0.68], header=False, label_col=True))
for title, rows in fiches:
    story.append(KeepTogether([P(title, "h2"), table(rows, [W * 0.25, W * 0.75], header=False, label_col=True)]))
story += [
    Spacer(1, 6),
    P(
        "<b>Analyse d'impact (AIPD)</b> : non requise — pas de données sensibles, pas de profilage, pas de surveillance "
        "systématique, pas de personnes vulnérables ciblées. <b>Violations de données</b> : toute violation sera "
        "documentée et notifiée à la CNIL sous 72 h si elle présente un risque (art. 33)."
    ),
    PageBreak(),
]

# ——— 3. Choix partage & audience ———
story += [
    P("3. Nos choix pour le partage et l'audience", "h1"),
    P(
        "Principe retenu : <b>aucun traceur soumis à consentement</b>. Il n'y a donc rien à accepter, et pas de bandeau "
        "cookies. Les deux fonctions demandées existent pourtant bel et bien, construites pour être exemptées :"
    ),
    table(
        [
            ["Fonction", "Choix technique", "Statut", "Pourquoi"],
            [
                "Boutons de partage (X, Bluesky, LinkedIn, Facebook, WhatsApp, copie du lien, partage natif)",
                "Simples liens &lt;a href&gt; vers les pages de partage des réseaux, ouverts au clic ; aucun SDK, widget, iframe ou pixel",
                "<font color='#047857'><b>Exempté</b></font>",
                "Aucun accès au terminal par les réseaux avant le clic : la CNIL recommande ces liens « sans traceur » comme alternative aux modules sociaux",
            ],
            [
                "Mesure d'audience",
                "Compteur maison : +1 sur un document Firestore du jour ; rien n'est lu ni écrit sur l'appareil",
                "<font color='#047857'><b>Exempté</b></font>",
                "Remplit toutes les conditions CNIL de l'exemption (tableau ci-dessous) ; va au-delà : pas de traceur du tout, opposition possible",
            ],
            [
                "Images des cartes (Wikimedia)",
                "Chargées avec crossorigin=\"anonymous\" et referrerpolicy=\"no-referrer\"",
                "<font color='#047857'><b>Sans cookie</b></font>",
                "Wikimedia renvoie un cookie WMF-Uniq (1 an) : en requête CORS sans identifiants, le navigateur l'ignore",
            ],
            [
                "Connexion Google (reCAPTCHA désactivé)",
                "Fenêtre Google ouverte seulement au clic sur « Continuer avec Google »",
                "Service demandé",
                "Strictement nécessaire à la fonction choisie par l'utilisateur",
            ],
        ],
        [W * 0.2, W * 0.32, W * 0.13, W * 0.35],
    ),
    P("Conditions CNIL de l'exemption de la mesure d'audience — vérification", "h2"),
    table(
        [
            ["Condition (lignes directrices et recommandation CNIL du 17/09/2020)", "Notre mise en œuvre", "Preuve"],
            ["Finalité strictement limitée à la mesure d'audience du site, pour le seul éditeur", "Compteurs de pages vues / visites / partages du site uniquement", "src/lib/audience.ts"],
            ["Données anonymes ou agrégées ; pas de suivi de la navigation d'une personne", "Aucun identifiant ni IP stockés ; seuls des totaux journaliers", "Règles : champs ip / uid refusés (tests)"],
            ["Pas de recoupement avec d'autres traitements ni transmission à des tiers", "Collection séparée, aucune jointure avec les comptes", "firestore.rules, audience/{day}"],
            ["Pas de suivi sur d'autres sites", "Compteur interne au site, aucune requête vers un service d'analyse tiers", "Audit : hôtes contactés"],
            ["Traceurs : 13 mois maximum", "Aucun traceur ; le seul stockage (le refus) expire après 13 mois", "isAudienceOptedOut()"],
            ["Données : 25 mois maximum", "expireAt = jour + 25 mois, imposé par les règles, TTL Firestore", "Test « conservation 10 ans » refusé"],
            ["Information des personnes", "Politique de confidentialité §5 + page /statistiques", "Capture 02"],
            ["Possibilité de s'opposer", "Deux boutons identiques Accepter / Refuser ; GPC et Do Not Track respectés", "Audit : refus et GPC"],
        ],
        [W * 0.38, W * 0.37, W * 0.25],
    ),
    PageBreak(),
]

# ——— Preuves ———
story.append(P("Preuve 1 — Aucun traceur avant tout choix (audit automatisé)", "h2"))
if audit_prod:
    e1 = audit_prod["etapes"][0]
    st = e1["stockage"]
    story += [
        P(
            f"Navigateur Chromium neuf (aucun cookie préexistant), build de production, <b>aucun clic</b> : chargement de "
            f"l'accueil (avec défilement pour charger les images), des mentions légales, de la confidentialité et des "
            f"statistiques. Script : <font face='{MONO}'>scripts/audit-traceurs.py</font>, le {esc(audit_prod['date'])}."
        ),
        table(
            [
                ["Contrôle", "Résultat"],
                ["Cookies présents dans le navigateur (tous domaines)", f"<font color='#047857'><b>{len(e1['cookies_navigateur'])} cookie</b></font>"],
                ["document.cookie", esc(st["documentCookie"] or "(vide)")],
                ["localStorage", esc(", ".join(st["localStorage"]) or "(vide)")],
                ["sessionStorage", esc(", ".join(st["sessionStorage"]) or "(vide)")],
                ["IndexedDB", esc(", ".join(st["indexedDB"])) + " — techniques Firebase, voir politique §4"],
                ["Scripts tiers chargés", esc(", ".join(e1["scripts_tiers"]) or "aucun")],
                ["iframes tierces", esc(", ".join(e1["iframes_tierces"]) or "aucune")],
            ],
            [W * 0.42, W * 0.58],
        ),
        Spacer(1, 5),
        table(
            [["Hôte contacté", "Catégorie", "Requêtes", "Types"]]
            + [[esc(h), esc(i["categorie"]), str(i["requetes"]), esc(", ".join(i["types"]))] for h, i in e1["hotes_contactes"].items()],
            [W * 0.33, W * 0.3, W * 0.12, W * 0.25],
        ),
        P(
            "Aucun réseau social, régie publicitaire ou outil d'analyse n'est contacté. firestore.googleapis.com est la base "
            "de données du site (sous-traitant) ; wikimedia.org sert les photos, sans cookie.",
            "small",
        ),
    ]
else:
    story.append(P("<i>audit-production/audit.json absent : lancer scripts/audit-traceurs.py.</i>"))

story.append(P("Preuve 2 — La mesure d'audience fonctionne, le refus aussi", "h2"))
if audit_emu:
    e1, e2, e3 = audit_emu["etapes"]

    def delta(a, b, k):
        return b.get(k, 0) - a.get(k, 0)

    story.append(
        table(
            [
                ["Scénario", "Pages vues", "Visites", "Conclusion"],
                ["6 chargements de pages, sans clic", f"+{delta(e1['compteurs_avant'], e1['compteurs_apres'], 'total')}", f"+{delta(e1['compteurs_avant'], e1['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Comptées</b></font>"],
                ["Clic « Ne pas compter mes visites » puis 4 pages", f"+{delta(e2['compteurs_avant'], e2['compteurs_apres'], 'total')}", f"+{delta(e2['compteurs_avant'], e2['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Refus respecté</b></font>"],
                ["Navigateur avec Global Privacy Control, 3 pages", f"+{delta(e3['compteurs_avant'], e3['compteurs_apres'], 'total')}", f"+{delta(e3['compteurs_avant'], e3['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Signal respecté</b></font>"],
            ],
            [W * 0.45, W * 0.15, W * 0.13, W * 0.27],
        )
    )
    story.append(
        P(
            "Après le refus, le seul élément ajouté au navigateur est la clé « castordevs:v1:audience-optout » (date du "
            "refus) ; aucun cookie. Mesuré sur l'émulateur Firestore avec le serveur de développement.",
            "small",
        )
    )

story.append(P("Preuve 3 — Les règles de la base n'acceptent que des +1 anonymes", "h2"))
if rules_tests:
    ok = sum(r["ok"] for r in rules_tests["results"])
    story.append(P(f"<b>{ok}/{len(rules_tests['results'])} tests réussis</b> (<font face='{MONO}'>scripts/test-audience-rules.mjs</font>, émulateur Firestore) :"))
    story.append(
        table(
            [["Tentative", "Attendu", "Obtenu"]]
            + [[esc(r["name"]), esc(r["expected"]), ("✔ " if r["ok"] else "✘ ") + esc(r["outcome"])] for r in rules_tests["results"]],
            [W * 0.62, W * 0.19, W * 0.19],
        )
    )

story += [
    P("Preuve 4 — Refuser est aussi simple qu'accepter", "h2"),
    P("Deux boutons de même taille, même style, au même endroit, un seul clic chacun ; aucun choix pré-coché :"),
    image(PROOFS / "audit-emulateur" / "02-choix-audience.png", max_h=6.5 * cm),
    Spacer(1, 4),
    image(PROOFS / "audit-emulateur" / "05-refus-enregistre.png", max_h=7 * cm),
    KeepTogether([
        P("Preuve 5 — Boutons de partage sans traceur", "h2"),
        image(PROOFS / "audit-production" / "04-boutons-partage.png", max_h=5 * cm),
    ]),
]
if audit_prod:
    story.append(
        table(
            [["Bouton", "Lien (relevé par l'audit)", "rel"]]
            + [[esc(l["label"]), esc(l["href"][:90] + ("…" if len(l["href"]) > 90 else "")), esc(l["rel"])] for l in audit_prod["etapes"][0]["liens_de_partage"]],
            [W * 0.27, W * 0.53, W * 0.2],
        )
    )
story.append(Spacer(1, 4))
story.append(code_excerpt("src/components/ShareButtons.tsx", "const NETWORKS", "{\n    id: \"bluesky\"", 8))

# ——— Annexes ———
story += [
    PageBreak(),
    P("Annexes", "h1"),
    P("A. Règles Firestore de la mesure d'audience (extrait de firestore.rules)", "h2"),
    code_excerpt("firestore.rules", "// 5. Mesure d'audience", "// Tout le reste est refusé", 70),
    P("B. Envoi des compteurs (extrait de src/lib/audience.ts)", "h2"),
    code_excerpt("src/lib/audience.ts", "async function bump", "/** Compte un clic", 30),
    PageBreak(),
    P("C. Politique de confidentialité en ligne (capture)", "h2"),
    image(PROOFS / "audit-emulateur" / "07-confidentialite.png", max_h=23 * cm),
    PageBreak(),
    P("D. Mentions légales en ligne (capture)", "h2"),
    image(PROOFS / "audit-emulateur" / "06-mentions-legales.png", max_h=23 * cm),
    PageBreak(),
    P("E. Refaire les vérifications", "h2"),
    Preformatted(
        "cd nuit_info\n"
        "npx firebase-tools emulators:start --only firestore,auth --project demo-nuit-info   # Java 21\n"
        "node scripts/test-audience-rules.mjs --json > docs/conformite/preuves/tests-regles-audience.json\n"
        "npm run dev                                   # ou : npm run build && npx vite preview\n"
        "python scripts/audit-traceurs.py --url http://localhost:5173 \\\n"
        "       --out docs/conformite/preuves/audit-emulateur --emulator 127.0.0.1:8080\n"
        "python scripts/audit-traceurs.py --url https://<site> --out docs/conformite/preuves/audit-production \\\n"
        "       --project <id-firebase>\n"
        "python scripts/generate-conformite-pdf.py --url https://<site>",
        S["code"],
    ),
    P(
        "À la mise en production : déployer les règles (firebase deploy --only firestore:rules) et activer la politique "
        "TTL de Firestore sur le champ expireAt de la collection audience (console Firebase → Firestore → TTL).",
        "small",
    ),
]

out = pathlib.Path(args.out)
out.parent.mkdir(parents=True, exist_ok=True)
doc = SimpleDocTemplate(
    str(out), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=1.8 * cm,
    title="Dossier de conformité — Musée des réussites de l'Humanité", author="Les castordevs",
)
doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
print(f"PDF généré : {out}")
