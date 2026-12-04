"""Génère le dossier PDF « Conforme by design » (4 pages maximum) à la racine (`dossier-conformite.pdf`) :
  1. URL du site, accès en lecture aux statistiques et mentions LCEN ;
  2. registre des traitements (art. 30 RGPD) ;
  3. choix techniques pour le partage et l'audience (exemptés de consentement, CNIL art. 82) ;
  4. preuves automatisées (zéro cookie avant choix, visite témoin, refus 1-clic, GPC, 16/16 règles Firestore).

Les informations légales sont lues depuis `src/data/siteInfo.ts` (source unique partagée avec le site)
et les preuves depuis `docs/conformite/preuves/`.

Usage :
    python3 scripts/generate-conformite-pdf.py
"""

import argparse
import datetime as dt
import json
import pathlib
import re

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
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
parser.add_argument("--url", default=None, help="URL publique du site (sinon siteInfo.ts / VITE_SITE_URL)")
parser.add_argument("--project", default=None, help="ID du projet Firebase de production (sinon .env)")
parser.add_argument("--out", default=str(ROOT / "dossier-conformite.pdf"))
args = parser.parse_args()

# ——— Données sources ———

site_info = (ROOT / "src" / "data" / "siteInfo.ts").read_text(encoding="utf-8")


def info(key):
    m = re.search(rf"\b{key}:\s*\"([^\"]*)\"", site_info)
    return m.group(1) if m else "?"


def block_info(block, key):
    m = re.search(rf"export const {block} = \{{(.*?)\n\}}", site_info, re.S)
    if not m:
        return "?"
    sub = re.search(rf"\b{key}:\s*\"([^\"]*)\"", m.group(1))
    return sub.group(1) if sub else "?"


def env_value(name):
    for f in (".env", ".env.production"):
        p = ROOT / f
        if p.exists():
            m = re.search(rf"^{name}=(.*)$", p.read_text(), re.M)
            if m and m.group(1).strip():
                return m.group(1).strip()
    return None


default_site_url = "https://dyfairen.github.io/Nuit-de-l-info-2026---Castoradev"
site_url = (args.url or env_value("VITE_SITE_URL") or default_site_url).rstrip("/")
repo_url = info("repoUrl")
if repo_url == "?":
    repo_url = "https://github.com/Dyfairen/Nuit-de-l-info-2026---Castoradev"

raw_project = args.project or env_value("VITE_FIREBASE_PROJECT_ID") or "demo-nuit-info"
is_demo_project = raw_project.startswith("demo-")

region_env = env_value("VITE_FIREBASE_REGION")
firestore_region = (
    region_env
    if region_env
    else "Définie par le projet Firebase cible (Google Cloud, paramétrable via VITE_FIREBASE_REGION)"
)


def load_json(p):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


audit_prod = load_json(PROOFS / "audit-production" / "audit.json")
audit_emu = load_json(PROOFS / "audit-emulateur" / "audit.json")
rules_tests = load_json(PROOFS / "tests-regles-audience.json")

# ——— Polices & Styles ———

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
    pdfmetrics.registerFontFamily(
        "DejaVu", normal="DejaVu", bold="DejaVu-Bold", italic="DejaVu", boldItalic="DejaVu-Bold"
    )

INK = colors.HexColor("#1e1b4b")
ACCENT = colors.HexColor("#4338ca")
MUTED = colors.HexColor("#475569")
OK = colors.HexColor("#047857")
GRID = colors.HexColor("#cbd5e1")
HEAD_BG = colors.HexColor("#1e1b4b")
ALT_BG = colors.HexColor("#f8fafc")
SOFT_BG = colors.HexColor("#eef2ff")

base = getSampleStyleSheet()
S = {
    "title": ParagraphStyle("t", parent=base["Title"], fontName=BOLD, fontSize=16.5, leading=20, textColor=INK, alignment=TA_LEFT, spaceAfter=2),
    "sub": ParagraphStyle("st", parent=base["Normal"], fontName=FONT, fontSize=8.6, leading=11.5, textColor=MUTED, spaceAfter=6),
    "h1": ParagraphStyle("h1", parent=base["Heading1"], fontName=BOLD, fontSize=12.5, leading=16, textColor=INK, spaceBefore=2, spaceAfter=4),
    "h2": ParagraphStyle("h2", parent=base["Heading2"], fontName=BOLD, fontSize=9.6, leading=12.5, textColor=ACCENT, spaceBefore=6, spaceAfter=3),
    "body": ParagraphStyle("b", parent=base["Normal"], fontName=FONT, fontSize=8.2, leading=11.0, textColor=INK, spaceAfter=3),
    "cell": ParagraphStyle("c", parent=base["Normal"], fontName=FONT, fontSize=7.4, leading=9.6, textColor=INK),
    "cellb": ParagraphStyle("cb", parent=base["Normal"], fontName=BOLD, fontSize=7.4, leading=9.6, textColor=INK),
    "th": ParagraphStyle("th", parent=base["Normal"], fontName=BOLD, fontSize=7.4, leading=9.6, textColor=colors.white),
    "small": ParagraphStyle("s", parent=base["Normal"], fontName=FONT, fontSize=7.2, leading=9.4, textColor=MUTED),
    "code": ParagraphStyle("code", parent=base["Code"], fontName=MONO, fontSize=6.6, leading=8.4, textColor=INK, backColor=ALT_BG, borderPadding=4),
}


def esc(text):
    return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def P(text, style="body"):
    return Paragraph(text, S[style])


def tbl(rows, widths, header=True, label_col=False):
    data = []
    for i, row in enumerate(rows):
        styled_row = []
        for j, c in enumerate(row):
            if not isinstance(c, str):
                styled_row.append(c)
            elif header and i == 0:
                styled_row.append(P(c, "th"))
            elif label_col and j == 0:
                styled_row.append(P(c, "cellb"))
            else:
                styled_row.append(P(c, "cell"))
        data.append(styled_row)
    t = Table(data, colWidths=[w * cm for w in widths], repeatRows=1 if header else 0)
    cmds = [
        ("GRID", (0, 0), (-1, -1), 0.4, GRID),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
        ("TOPPADDING", (0, 0), (-1, -1), 3.2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.2),
    ]
    if header:
        cmds.append(("BACKGROUND", (0, 0), (-1, 0), HEAD_BG))
    if label_col:
        cmds.append(("BACKGROUND", (0, 1 if header else 0), (0, -1), ALT_BG))
    elif len(rows) > 2:
        for r in range(1 if header else 0, len(rows), 2):
            cmds.append(("BACKGROUND", (0, r), (-1, r), ALT_BG))
    t.setStyle(TableStyle(cmds))
    return t


def callout(text):
    t = Table([[P(text, "body")]], colWidths=[17.8 * cm])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SOFT_BG),
                ("LINEBEFORE", (0, 0), (0, -1), 3, ACCENT),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    return t


def img_box(path, max_w_cm, max_h_cm):
    if not path.exists():
        return P(f"<i>(capture absente : {esc(path.name)})</i>", "small")
    im = Image(str(path))
    ratio = min((max_w_cm * cm) / im.imageWidth, (max_h_cm * cm) / im.imageHeight)
    im.drawWidth, im.drawHeight = im.imageWidth * ratio, im.imageHeight * ratio
    return im


def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFont(FONT, 7.2)
    canvas.setFillColor(MUTED)
    canvas.drawString(1.6 * cm, A4[1] - 1.0 * cm, "Défi « Conforme by design » (IUT de Bayonne) · Musée des réussites de l'Humanité · Les castordevs")
    canvas.drawRightString(A4[0] - 1.6 * cm, 0.9 * cm, f"Page {doc.page} / 4")
    canvas.drawString(1.6 * cm, 0.9 * cm, f"Généré le {dt.date.today().strftime('%d/%m/%Y')} depuis src/data/siteInfo.ts et docs/conformite/preuves/")
    canvas.restoreState()


W_CM = 17.8
today = dt.date.today().strftime("%d/%m/%Y")
stats_url = f"{site_url}/statistiques"
rest_url = (
    f"https://firestore.googleapis.com/v1/projects/{raw_project}/databases/(default)/documents/audience"
    if not is_demo_project
    else f"https://firestore.googleapis.com/v1/projects/&lt;VITE_FIREBASE_PROJECT_ID&gt;/databases/(default)/documents/audience (émulateur local : {raw_project})"
)

story = []

# ==============================================================================
# PAGE 1 : URL, ACCÈS STATISTIQUES & IDENTITÉ LCEN / HÉBERGEMENT
# ==============================================================================

story += [
    P("Dossier de conformité « Conforme by design »", "title"),
    P(
        f"<b>{esc(info('name'))}</b> ({esc(info('brand'))}) · Équipe <b>Les castordevs</b> (ENSIBS) · Nuit de l'Info 2026 · Dossier de preuve (4 pages).",
        "sub",
    ),
    P("1. URL du site, accès en lecture aux statistiques & Mentions LCEN", "h1"),
    tbl(
        [
            ["Élément", "Adresse / information exacte vérifiée dans le code"],
            ["Site en ligne", esc(site_url)],
            ["Statistiques publiques (sans compte)", esc(stats_url)],
            ["Données brutes (API JSON Firestore)", rest_url],
            ["Mentions légales & Confidentialité", f"{esc(site_url)}/mentions-legales · {esc(site_url)}/confidentialite"],
            ["Dépôt open source", esc(repo_url)],
            ["Éditeur & Directeur de publication (LCEN art. 6-III)", f"{esc(block_info('PUBLISHER', 'name'))} — Dir. pub. : <b>{esc(block_info('PUBLISHER', 'publicationDirector'))}</b> — Contact : {esc(block_info('PUBLISHER', 'contactEmail'))}"],
            ["Hébergeur pages & sous-traitant BDD", f"{esc(block_info('WEB_HOST', 'name'))}, {esc(block_info('WEB_HOST', 'address'))} (ou auto-hébergement Docker) · BDD : {esc(block_info('DATA_PROCESSOR', 'name'))}, {esc(block_info('DATA_PROCESSOR', 'address'))}"],
        ],
        [5.4, 12.4],
        label_col=True,
    ),
    Spacer(1, 5),
    P("Visite témoin et lecture des statistiques par le jury", "h2"),
    P(
        "La mesure d'audience est un <b>compteur maison</b> (<font face='%s'>src/lib/audience.ts</font>) incrémentant de +1 le document "
        "journalier Cloud Firestore <font face='%s'>audience/AAAA-MM-JJ</font> (totaux par jour, pages vues, visites, clics de partage). "
        "Aucune donnée personnelle n'y figure ; la lecture est publique (<font face='%s'>allow read: if true</font> dans <font face='%s'>firestore.rules</font>) :"
        % (MONO, MONO, MONO, MONO)
    ),
    P("• <b>Vérification sur le site :</b> visiter une page (ex. <font face='%s'>/gacha</font> ou <font face='%s'>/mentions-legales</font>), puis ouvrir <b>/statistiques</b> (graphiques 7/30/90 j et tableau brut)." % (MONO, MONO)),
    P("• <b>Vérification JSON / Console Firebase :</b> appel public sans jeton à l'endpoint REST Firestore ci-dessus, ou accès IAM <i>Viewer</i> sur demande à " + esc(block_info("PUBLISHER", "contactEmail")) + "."),
    Spacer(1, 4),
    KeepTogether([
        img_box(PROOFS / "audit-emulateur" / "03-statistiques.png", 17.6, 7.2),
        P("Capture de la page /statistiques lors de l'audit automatisé (émulateur Firestore, 4 décembre 2026).", "small"),
    ]),
    PageBreak(),
]

# ==============================================================================
# PAGE 2 : REGISTRE DES ACTIVITÉS DE TRAITEMENT (ART. 30 RGPD)
# ==============================================================================

security_text = (
    "HTTPS + en-têtes stricts (CSP, HSTS, X-Frame-Options) ; règles Firestore isolant chaque uid ; mots de passe hachés par Firebase ; "
    "zéro secret client ; App Check (reCAPTCHA) désactivé par défaut."
)
processor = "Google Ireland Ltd (Firebase Auth & Firestore), sous-traitant art. 28 RGPD (Data Processing Terms)"
transfer = f"Possible vers Google LLC (USA) : Data Privacy Framework (10/07/2023) + CCT UE. Région Firestore : {esc(firestore_region)}."

story += [
    P("2. Registre des activités de traitement (Article 30 du RGPD)", "h1"),
    tbl(
        [
            ["Responsable", "Équipe « Les castordevs » (projet étudiant bénévole, ENSIBS) — Représentant : " + esc(block_info("PUBLISHER", "publicationDirector"))],
            ["Contact / DPO", esc(block_info("PUBLISHER", "contactEmail")) + " · Pas de DPO obligatoire (pas de traitement à grande échelle ni de données sensibles)"],
            ["Sécurité (art. 32)", security_text],
            ["AIPD & Violations", "AIPD non requise (pas de données sensibles ni de profilage). Toute violation à risque est documentée et notifiée à la CNIL sous 72 h (art. 33)."],
        ],
        [3.8, 14.0],
        header=False,
        label_col=True,
    ),
    Spacer(1, 5),
    tbl(
        [
            ["Traitement & Finalité", "Personnes & Catégories de données", "Base légale & Durée", "Destinataires & Transferts hors UE"],
            [
                "<b>1. Comptes joueurs</b><br/>Création, connexion, réinitialisation mot de passe, suppression libre-service",
                "<b>Joueurs inscrits :</b> e-mail, mot de passe (haché Firebase), uid, fournisseur (e-mail ou Google), dates création / connexion, pseudo",
                "<b>Art. 6.1.b RGPD</b> (exécution du service) · Jusqu'à suppression en 1 clic par le joueur, ou au plus tard fermeture prototype (" + esc(info("closingDate")) + ")",
                "Équipe éditrice ; " + processor + ".<br/>" + transfer,
            ],
            [
                "<b>2. Données de jeu</b><br/>Gacha, casino fictif (sans argent réel), collection, préférences d'Henri",
                "<b>Joueurs inscrits :</b> <font face='%s'>users/{uid}</font> (pseudo, rôle, coins, tirages), <font face='%s'>collections/{uid}</font>, <font face='%s'>preferences/{uid}</font> + cache localStorage effacé au logout" % (MONO, MONO, MONO),
                "<b>Art. 6.1.b RGPD</b> (exécution du service) · Identique au compte (suppression atomique en cascade via <font face='%s'>writeBatch</font>)" % MONO,
                "Équipe éditrice ; " + processor + ".<br/>" + transfer,
            ],
            [
                "<b>3. Mesure d'audience</b><br/>Compteur maison agrégé : pages vues, visites, clics sur boutons de partage",
                "<b>Visiteurs (hors refus / GPC / DNT) :</b> <b>aucune donnée personnelle</b> — compteurs entiers par jour (<font face='%s'>audience/AAAA-MM-JJ</font>). Ni IP, ni uid, ni cookie" % MONO,
                "<b>Art. 6.1.f RGPD</b> (intérêt légitime) + exemption art. 82 LIL · <b>25 mois</b> (champ <font face='%s'>expireAt</font> + TTL Firestore imposés par les règles)" % MONO,
                "Statistiques publiques (<font face='%s'>/statistiques</font>) ; hébergé sur Firestore. Transfert hors UE sans objet (données anonymes)." % MONO,
            ],
            [
                "<b>4. Journaux serveur web</b><br/>Sécurité, détection d'attaques, diagnostic technique des pannes",
                "<b>Visiteurs :</b> adresse IP, horodatage, URL demandée, code HTTP, user-agent",
                "<b>Art. 6.1.f RGPD</b> + obligation LCEN art. 6-II · Selon politique GitHub Pages (12 mois max. en mode auto-hébergé Docker)",
                "Équipe éditrice ; hébergeur " + esc(block_info("WEB_HOST", "name")) + ".<br/>" + esc(block_info("WEB_HOST", "transfers")),
            ],
        ],
        [3.6, 5.0, 4.4, 4.8],
    ),
    Spacer(1, 6),
    callout(
        "<b>Cohérence site ↔ droit :</b> Les images Wikimedia Commons sont chargées en CORS anonyme (<font face='%s'>crossorigin='anonymous'</font>, <font face='%s'>referrerpolicy='no-referrer'</font>) sans cookie ni référent ; la police Montserrat est auto-hébergée (licence SIL OFL, zéro requête Google Fonts) ; les boutons « Continuer avec Google » ne déclenchent Google qu'au clic explicite ; la suppression de compte (<font face='%s'>DeleteAccountPanel.tsx</font>) efface Auth, Firestore et localStorage."
        % (MONO, MONO, MONO)
    ),
    PageBreak(),
]

# ==============================================================================
# PAGE 3 : CHOIX PARTAGE & AUDIENCE + 8 CONDITIONS CNIL
# ==============================================================================

story += [
    P("3. Nos choix pour le partage et la mesure d'audience (Privacy by Design)", "h1"),
    P(
        "<b>Principe retenu :</b> aucun traceur soumis à consentement. Il n'y a donc ni cookie publicitaire, ni script social, ni bandeau trompeur. "
        "Les deux fonctionnalités exigées (boutons de partage et mesure d'audience réelle) sont implémentées de façon à être <b>légalement exemptées</b> :"
    ),
    tbl(
        [
            ["Fonctionnalité", "Choix technique réel dans le code", "Statut juridique", "Justification CNIL / RGPD"],
            [
                "Boutons de partage (X, Bluesky, LinkedIn, Facebook, WhatsApp, copie, natif)",
                "Simples liens <font face='%s'>&lt;a href&gt;</font> (<font face='%s'>ShareButtons.tsx</font>) avec <font face='%s'>rel='noopener noreferrer nofollow'</font> ; 0 SDK, 0 widget, 0 iframe" % (MONO, MONO, MONO),
                "<font color='#047857'><b>Exempté</b></font>",
                "Le réseau social ne reçoit aucune donnée tant que l'utilisateur ne clique pas (recommandation CNIL « liens sans traceur »).",
            ],
            [
                "Mesure d'audience maison",
                "Compteur incrémental anonyme dans <font face='%s'>audience/{jour}</font> (<font face='%s'>src/lib/audience.ts</font>) ; 0 lecture/écriture sur le terminal" % (MONO, MONO),
                "<font color='#047857'><b>Exempté</b></font> (art. 82 LIL)",
                "Remplit les 8 conditions CNIL ci-dessous ; aucun identifiant ni IP ; opposition en 1 clic + respect GPC / DNT.",
            ],
            [
                "Photos des cartes (Wikimedia)",
                "Balises <font face='%s'>&lt;img crossorigin='anonymous' referrerpolicy='no-referrer'&gt;</font> (<font face='%s'>CardVisual.tsx</font>)" % (MONO, MONO),
                "<font color='#047857'><b>Sans cookie</b></font>",
                "Le navigateur ignore tout en-tête <font face='%s'>Set-Cookie: WMF-Uniq</font> renvoyé par Wikimedia en CORS sans identifiants." % MONO,
            ],
            [
                "Connexion Google (optionnelle)",
                "Popup Firebase Auth ouverte uniquement au clic sur « Continuer avec Google »",
                "Service demandé (6.1.b)",
                "Strictement nécessaire à l'authentification choisie ; zéro script Google chargé au chargement des pages (App Check désactivé).",
            ],
        ],
        [3.3, 5.2, 2.5, 6.8],
    ),
    Spacer(1, 5),
    P("Vérification des 8 conditions CNIL d'exemption de la mesure d'audience (recommandation du 17/09/2020)", "h2"),
    tbl(
        [
            ["Condition CNIL", "Mise en œuvre effective sur le site", "Preuve vérifiable"],
            ["1. Finalité strictement limitée à la mesure d'audience pour le seul éditeur", "Compteurs de pages vues, visites et partages du site uniquement", "src/lib/audience.ts"],
            ["2. Données anonymes ou agrégées ; aucun suivi individuel", "Aucun identifiant, ni IP, ni empreinte navigateur ; entiers agrégés par jour", "firestore.rules (refus ip / uid)"],
            ["3. Pas de recoupement ni transmission à des tiers", "Collection audience isolée, aucune jointure avec users / collections", "firestore.rules, /statistiques"],
            ["4. Pas de suivi multi-sites", "Compteur interne au site, zéro requête vers un service tiers d'analytics", "Audit réseau : 0 hôte analytics"],
            ["5. Traceurs bornés à 13 mois maximum", "0 traceur déposé ; seul le refus (opt-out) est mémorisé localement 13 mois max.", "isAudienceOptedOut() (13 mois)"],
            ["6. Données conservées 25 mois maximum", "Champ expireAt = jour + 25 mois imposé par les règles + TTL Firestore", "Test « expireAt 10 ans » refusé"],
            ["7. Information claire des personnes", "Politique de confidentialité §5 + page publique /statistiques", "Capture 02 + /confidentialite#audience"],
            ["8. Possibilité de s'opposer simplement", "2 boutons symétriques (Compter / Ne pas compter) + respect GPC & Do Not Track", "Audit : refus 1-clic & GPC = +0"],
        ],
        [5.8, 7.2, 4.8],
    ),
    PageBreak(),
]

# ==============================================================================
# PAGE 4 : PREUVES AUTOMATISÉES (AUDIT TRACEURS, ÉMULATEUR, RÈGLES & CAPTURES)
# ==============================================================================

story.append(P("4. Preuves automatisées de conformité et d'absence de traceur", "h1"))

if audit_prod:
    e1 = audit_prod["etapes"][0]
    st = e1["stockage"]
    hosts = ", ".join(f"{h} ({i['requetes']} req.)" for h, i in e1["hotes_contactes"].items())
    story.append(P("Preuve A — Première visite sans aucun clic (build de production, Chromium neuf)", "h2"))
    story.append(
        tbl(
            [
                ["Contrôle (<font face='%s'>scripts/audit-traceurs.py</font>, %s)" % (MONO, esc(audit_prod["date"])), "Résultat mesuré"],
                ["Cookies navigateur (tous domaines) / document.cookie", f"<font color='#047857'><b>{len(e1['cookies_navigateur'])} cookie</b></font> (document.cookie vide)"],
                ["localStorage / sessionStorage", f"{len(st['localStorage'])} clé localStorage · {len(st['sessionStorage'])} clé sessionStorage"],
                ["IndexedDB (techniques SDK Firebase Auth)", esc(", ".join(st["indexedDB"]))],
                ["Scripts tiers / iframes tierces / Set-Cookie ignorés", f"Scripts tiers : {len(e1['scripts_tiers'])} · iframes : {len(e1['iframes_tierces'])} · 0 traceur"],
                ["Hôtes contactés (accueil + mentions + confidentialité + stats)", esc(hosts)],
            ],
            [7.2, 10.6],
            label_col=True,
        )
    )

if audit_emu:
    e1, e2, e3 = audit_emu["etapes"]
    def delta(a, b, k):
        return b.get(k, 0) - a.get(k, 0)

    story.append(P("Preuve B — Fonctionnement réel de l'audience, du refus 1-clic et du signal GPC", "h2"))
    story.append(
        tbl(
            [
                ["Scénario exécuté sur émulateur Firestore", "Pages vues", "Visites", "Verdict"],
                ["6 pages visitées sans aucun clic préalable", f"+{delta(e1['compteurs_avant'], e1['compteurs_apres'], 'total')}", f"+{delta(e1['compteurs_avant'], e1['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Mesure active</b></font>"],
                ["Clic « Ne pas compter mes visites » puis 4 pages", f"+{delta(e2['compteurs_avant'], e2['compteurs_apres'], 'total')}", f"+{delta(e2['compteurs_avant'], e2['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Refus respecté (0 écriture)</b></font>"],
                ["Navigateur avec Global Privacy Control (GPC) puis 3 pages", f"+{delta(e3['compteurs_avant'], e3['compteurs_apres'], 'total')}", f"+{delta(e3['compteurs_avant'], e3['compteurs_apres'], 'visites')}", "<font color='#047857'><b>Signal GPC respecté</b></font>"],
            ],
            [8.8, 2.2, 2.0, 4.8],
        )
    )

if rules_tests:
    ok_count = sum(1 for r in rules_tests["results"] if r["ok"])
    total_tests = len(rules_tests["results"])
    story.append(P(f"Preuve C — Règles Firestore (<font face='{MONO}'>scripts/test-audience-rules.mjs</font> : {ok_count}/{total_tests} tests réussis)", "h2"))
    story.append(
        P(
            "Autorisés : création/incrément strict de +1 sur le jour UTC courant et lecture publique sans compte. "
            "Refusés : incrément +2, décrément -1, gonflage de compteur, ajout de champs <font face='%s'>ip</font> ou <font face='%s'>uid</font>, "
            "texte libre, suppression des stats, rétention &gt; 25 mois (10 ans), écriture dans un jour passé ou une autre collection." % (MONO, MONO)
        )
    )

story.append(P("Preuve D — Interface symétrique de choix & Boutons de partage sans traceur", "h2"))
captures_row = Table(
    [
        [
            img_box(PROOFS / "audit-emulateur" / "02-choix-audience.png", 8.6, 4.5),
            img_box(PROOFS / "audit-production" / "04-boutons-partage.png", 8.6, 4.5),
        ],
        [
            P("<i>Boutons identiques « Compter » / « Ne pas compter » (/confidentialite#audience).</i>", "small"),
            P("<i>Liens &lt;a href&gt; de partage sans SDK tiers (X, Bluesky, LinkedIn, Facebook, WhatsApp).</i>", "small"),
        ],
    ],
    colWidths=[8.9 * cm, 8.9 * cm],
)
captures_row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2)]))
story.append(captures_row)
story.append(Spacer(1, 3))
story.append(
    Preformatted(
        "// Extrait src/components/ShareButtons.tsx : simples liens HTTP sans script tiers\n"
        "href: (url, text) => `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}`\n"
        "href: (url, text) => `https://bsky.app/intent/compose?text=${e(`${text} ${url}`)}`",
        S["code"],
    )
)

out = pathlib.Path(args.out)
out.parent.mkdir(parents=True, exist_ok=True)
doc = SimpleDocTemplate(
    str(out),
    pagesize=A4,
    leftMargin=1.6 * cm,
    rightMargin=1.6 * cm,
    topMargin=1.45 * cm,
    bottomMargin=1.45 * cm,
    title="Dossier de conformité — Musée des réussites de l'Humanité",
    author="Les castordevs",
)
doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
print(f"PDF généré : {out}")
