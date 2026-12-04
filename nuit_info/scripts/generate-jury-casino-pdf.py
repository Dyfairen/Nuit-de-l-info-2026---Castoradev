"""Génère le guide PDF pour le jury du défi CGI Casino × IA à la racine (`guide-jury-casino.pdf`).

Usage :
    python3 scripts/generate-jury-casino-pdf.py
"""

import argparse
import datetime as dt
import pathlib

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent

parser = argparse.ArgumentParser()
parser.add_argument("--out", default=str(ROOT / "guide-jury-casino.pdf"))
args = parser.parse_args()

# ——— Polices ———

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

# ——— Palette Casino & Musée ———

INK = colors.HexColor("#0f172a")
NAVY_DARK = colors.HexColor("#111827")
EMERALD_DARK = colors.HexColor("#064e3b")
EMERALD_PRIMARY = colors.HexColor("#059669")
EMERALD_SOFT = colors.HexColor("#ecfdf5")
AMBER_DARK = colors.HexColor("#92400e")
AMBER_PRIMARY = colors.HexColor("#d97706")
AMBER_SOFT = colors.HexColor("#fffbeb")
SLATE_BG = colors.HexColor("#f8fafc")
MUTED = colors.HexColor("#475569")
BORDER = colors.HexColor("#cbd5e1")

styles = getSampleStyleSheet()
S_BODY = ParagraphStyle(
    "JuryBody", parent=styles["Normal"], fontName=FONT, fontSize=8.7, leading=12.0, textColor=INK
)
S_MUTED = ParagraphStyle("JuryMuted", parent=S_BODY, fontSize=8.0, leading=10.8, textColor=MUTED)
S_CELL = ParagraphStyle("JuryCell", parent=S_BODY, fontSize=7.7, leading=10.2)
S_CELL_B = ParagraphStyle("JuryCellB", parent=S_CELL, fontName=BOLD, textColor=NAVY_DARK)
S_TH = ParagraphStyle("JuryTh", parent=S_CELL, fontName=BOLD, textColor=colors.white)
S_H1 = ParagraphStyle(
    "JuryH1", parent=styles["Heading1"], fontName=BOLD, fontSize=15.5, leading=19.0, textColor=NAVY_DARK, spaceAfter=3
)
S_H2 = ParagraphStyle(
    "JuryH2",
    parent=styles["Heading2"],
    fontName=BOLD,
    fontSize=11.0,
    leading=14.0,
    textColor=EMERALD_DARK,
    spaceBefore=7,
    spaceAfter=3,
)
S_H3 = ParagraphStyle(
    "JuryH3",
    parent=styles["Heading3"],
    fontName=BOLD,
    fontSize=9.8,
    leading=13,
    textColor=AMBER_DARK,
    spaceBefore=5,
    spaceAfter=2,
)
S_KPI_VAL = ParagraphStyle(
    "JuryKpiVal", parent=S_BODY, fontName=BOLD, fontSize=12.5, leading=15.5, textColor=EMERALD_DARK, alignment=TA_CENTER
)
S_KPI_LBL = ParagraphStyle(
    "JuryKpiLbl", parent=S_BODY, fontSize=7.4, leading=9.8, textColor=MUTED, alignment=TA_CENTER
)


def p(text, style=S_BODY):
    return Paragraph(text, style)


def tbl(rows, widths, header=True, bg_alt=True, header_bg=NAVY_DARK):
    t = Table(rows, colWidths=[w * cm for w in widths], repeatRows=1 if header else 0)
    cmds = [
        ("FONTNAME", (0, 0), (-1, -1), FONT),
        ("FONTSIZE", (0, 0), (-1, -1), 7.7),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 3.8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.8),
        ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
    ]
    if header:
        cmds += [
            ("BACKGROUND", (0, 0), (-1, 0), header_bg),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), BOLD),
        ]
    if bg_alt and len(rows) > 2:
        for r in range(1 if header else 0, len(rows), 2):
            cmds.append(("BACKGROUND", (0, r), (-1, r), SLATE_BG))
    t.setStyle(TableStyle(cmds))
    return t


def callout(text, bg=EMERALD_SOFT, border=EMERALD_PRIMARY):
    t = Table([[p(text)]], colWidths=[17.4 * cm])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), bg),
                ("LINEBEFORE", (0, 0), (0, -1), 3.5, border),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    return t


now_str = dt.datetime.now().strftime("%d/%m/%Y %H:%M")
out_path = pathlib.Path(args.out)

doc = SimpleDocTemplate(
    str(out_path),
    pagesize=A4,
    leftMargin=1.8 * cm,
    rightMargin=1.8 * cm,
    topMargin=1.55 * cm,
    bottomMargin=1.45 * cm,
    title="Guide Jury — Défi CGI Casino & IA (Musée des réussites de l'Humanité)",
    author="Équipe Les castordevs (ENSIBS) — Nuit de l'Info 2026",
)


def on_page(canvas, doc_obj):
    canvas.saveState()
    canvas.setFont(FONT, 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(
        1.8 * cm,
        A4[1] - 1.0 * cm,
        "Défi CGI — Casino & IA · Musée des réussites de l'Humanité (Les castordevs, Nuit de l'Info 2026)",
    )
    canvas.drawRightString(A4[0] - 1.8 * cm, 0.9 * cm, f"Page {doc_obj.page}")
    canvas.drawString(1.8 * cm, 0.9 * cm, f"Guide jury généré le {now_str} · Aucun argent réel impliqué")
    canvas.restoreState()


story = []

# ===== EN-TÊTE =====
story.append(p("Guide pour le Jury — Défi CGI : Univers Casino &amp; IA", S_H1))
story.append(
    p(
        "Projet principal : <b>Musée des réussites de l'Humanité</b> (<i>Owl Ways Thinking</i>) · Équipe <b>Les castordevs</b> (ENSIBS — Grimaud Charles, Mercat Gautier, Dubois Ryann, Nguyen Anh Quan).",
        S_MUTED,
    )
)
story.append(Spacer(1, 8))

# Bandeau synthétique
kpi_rows = [
    [
        [p("Salle 3D", S_KPI_VAL), p("Three.js 1re personne<br/>Route /casino", S_KPI_LBL)],
        [p("3 Jeux", S_KPI_VAL), p("Blackjack, Roulette 00,<br/>Machine à sous", S_KPI_LBL)],
        [p("IA Locale", S_KPI_VAL), p("Conseiller mise &amp; sabot<br/>0 latence / 0 API externe", S_KPI_LBL)],
        [p("0 € réel", S_KPI_VAL), p("Coins virtuels &amp; cartes<br/>du Musée uniquement", S_KPI_LBL)],
    ]
]
kpi_table = Table(kpi_rows, colWidths=[4.35 * cm] * 4)
kpi_table.setStyle(
    TableStyle(
        [
            ("BACKGROUND", (0, 0), (-1, -1), AMBER_SOFT),
            ("BOX", (0, 0), (-1, -1), 0.7, AMBER_PRIMARY),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#fde68a")),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]
    )
)
story.append(kpi_table)
story.append(Spacer(1, 8))

# ===== 1. OÙ SE TROUVE LA FONCTIONNALITÉ ET COMMENT L'UTILISER =====
story.append(p("1. Où se trouve la fonctionnalité et comment l'utiliser", S_H2))
story.append(
    p(
        "La fonctionnalité est directement intégrée à l'application via la route <b><font name='DejaVu-Mono'>/casino</font></b> (<font name='DejaVu-Mono'>src/pages/Casino.tsx</font>), accessible depuis l'onglet <b>Casino</b> de la barre de navigation principale (<font name='DejaVu-Mono'>src/components/Header.tsx</font>).",
        S_BODY,
    )
)
story.append(Spacer(1, 4))

usage_rows = [
    [p("Étape", S_TH), p("Action utilisateur", S_TH), p("Détail technique / contrôles", S_TH)],
    [
        p("<b>1. Accès &amp; Compte</b>", S_CELL_B),
        p("Se connecter (ou créer un compte) pour sauvegarder sa progression.", S_CELL),
        p("Route protégée (<font name='DejaVu-Mono'>ProtectedRoute.tsx</font>). En local (<font name='DejaVu-Mono'>npm run dev</font>), utilisez <font name='DejaVu-Mono'>test</font> / <font name='DejaVu-Mono'>test</font> ou <font name='DejaVu-Mono'>admin</font> / <font name='DejaVu-Mono'>admin</font>.", S_CELL),
    ],
    [
        p("<b>2. Déplacement 3D</b>", S_CELL_B),
        p("Explorer la salle de Casino à la 1re personne ou se téléporter.", S_CELL),
        p("Touches <font name='DejaVu-Mono'>ZQSD</font> / flèches pour marcher, glisser la souris pour regarder, touche <font name='DejaVu-Mono'>E</font> ou clic devant un stand, ou barre de téléportation rapide en haut (<font name='DejaVu-Mono'>CasinoScene3D.tsx</font>).", S_CELL),
    ],
    [
        p("<b>3. Deck &amp; Secours</b>", S_CELL_B),
        p("Consulter son deck en bas d'écran et réclamer un pack si besoin.", S_CELL),
        p("<font name='DejaVu-Mono'>DeckHud.tsx</font> affiche cartes possédées et paliers uniques. Si le deck est vide, bouton gratuit <b>Deck de départ (12 cartes)</b> ou <b>Pack de secours (6 cartes)</b>.", S_CELL),
    ],
    [
        p("<b>4. Jouer &amp; IA</b>", S_CELL_B),
        p("Ouvrir le Blackjack, la Roulette 00 ou la Machine à sous.", S_CELL),
        p("Au Blackjack, le toggle <b>Cartes recommandées uniquement (IA)</b> filtre vos cartes sûres à miser et un bouton applique la mise optimisée en 1 clic. Touche <font name='DejaVu-Mono'>Échap</font> pour revenir en salle.", S_CELL),
    ],
]
story.append(tbl(usage_rows, [3.3, 6.1, 8.0]))
story.append(Spacer(1, 6))

# ===== 2. MÉCANIQUE CASINO RETENUE ET VALEUR AJOUTÉE =====
story.append(p("2. Mécanique casino retenue et valeur ajoutée pour l'utilisateur", S_H2))
story.append(
    p(
        "Le Musée des réussites de l'Humanité repose sur un catalogue de <b>15 000 cartes</b> collectionnables obtenues via des boosters Gacha (<font name='DejaVu-Mono'>/gacha</font>) et consultables dans l'album (<font name='DejaVu-Mono'>/collection</font>). Le Casino détourne les codes des jeux de hasard pour résoudre deux besoins concrets du joueur, <b>sans aucun argent réel</b> :",
        S_BODY,
    )
)
story.append(Spacer(1, 4))

value_rows = [
    [p("Mécanique casino", S_TH), p("Fonctionnement dans l'application", S_TH), p("Valeur ajoutée pour l'utilisateur", S_TH)],
    [
        p("<b>Blackjack 21 à mise de cartes</b><br/><font name='DejaVu-Mono'>BlackjackGame.tsx</font>", S_CELL_B),
        p("Le joueur mise directement des cartes de son deck (puissance en ★ selon la rareté) face au croupier (tire à 16, reste à 17, actions Tirer / Rester / Doubler).", S_CELL),
        p("<b>Valorisation des doublons :</b> transforme les cartes en trop en levier pour obtenir de nouvelles cartes, avec un bonus sur Blackjack naturel (21) ou Doubler.", S_CELL),
    ],
    [
        p("<b>Roulette Américaine (00) &amp; Machine à sous</b><br/><font name='DejaVu-Mono' size='7'>AmericanRouletteGame.tsx<br/>SlotMachineGame.tsx</font>", S_CELL_B),
        p("Mises en <b>coins virtuels</b> (issus de la défausse de doublons dans la Collection) sur des paris multiples (Rouge/Noir, douzaines, numéro plein 0/00) ou 3 rouleaux pondérés.", S_CELL),
        p("<b>Boucle économique unifiée :</b> relie Gacha → Collection → Défausse → Coins → Casino → Cartes rares, tout en restant 100 % gratuit.", S_CELL),
    ],
    [
        p("<b>Multiplicateurs &amp; Paliers transparents</b><br/><font name='DejaVu-Mono' size='7'>casinoRewards.ts</font>", S_CELL_B),
        p("La mise multiplie les taux de drop du Gacha jusqu'à <b>×25</b> (100 coins/★ = ×10) et débloque 4 paliers par jeu (1+, 25+, 50+, 100+).", S_CELL),
        p("<b>Pédagogie des probabilités :</b> une table dépliable montre en direct les chances exactes de chaque rareté par rapport au Gacha de base.", S_CELL),
    ],
]
story.append(tbl(value_rows, [4.6, 6.4, 6.4], header_bg=EMERALD_DARK))
story.append(Spacer(1, 4))

# ===== 3. COMPOSANTE IA =====
story.append(p("3. Comment l'IA intervient (algorithme et utilité concrète)", S_H2))
story.append(
    p(
        "Nous avons conçu une <b>IA algorithmique embarquée</b> (<font name='DejaVu-Mono'>src/utils/casinoAdvisorAI.ts</font>), sans appel réseau ni clé API externe, afin de garantir un fonctionnement instantané en démonstration et une sobriété énergétique conforme à notre démarche GreenSkill. Elle intervient à <b>deux niveaux complémentaires</b> au Blackjack :",
        S_BODY,
    )
)
story.append(Spacer(1, 4))

ia_rows = [
    [p("Composant IA", S_TH), p("Algorithme &amp; critères de décision", S_TH), p("Interface &amp; utilité joueur", S_TH)],
    [
        p("<b>1. Conseiller de mise en cartes</b><br/><font name='DejaVu-Mono' size='6.8'>computeBlackjackWagerAdvice</font>", S_CELL_B),
        p(
            "• <b>Scoring multi-critères</b> de chaque carte possédée : fort bonus sur les doublons (<font name='DejaVu-Mono' size='7'>owned &gt; 1</font>), forte pénalité de protection sur les exemplaires uniques (-45) et les cartes exclusives casino (-130).<br/>"
            "• <b>Priorité aux faibles coûts d'opportunité</b> (<font name='DejaVu-Mono' size='7'>futur</font> 5★ &gt; <font name='DejaVu-Mono' size='7'>commune</font> 10★ &gt; <font name='DejaVu-Mono' size='7'>rare</font> 15★).<br/>"
            "• <b>Optimisation de palier</b> : calcule le plus haut palier atteignable (100★, 50★, 25★ ou 1★) en 100 % doublons, tout en gardant au moins <b>1 carte libre en réserve</b> pour autoriser l'action <i>Doubler</i>.",
            S_CELL,
        ),
        p(
            "• Toggle <b>« Cartes recommandées uniquement (IA) »</b> activé par défaut dans <font name='DejaVu-Mono' size='7'>CardBetSelector.tsx</font> (même ergonomie que « Cartes obtenues uniquement »).<br/>"
            "• Badges explicatifs sur chaque carte et bouton <b>« Miser la sélection IA »</b> en 1 clic.",
            S_CELL,
        ),
    ],
    [
        p("<b>2. Conseiller tactique en manche</b><br/><font name='DejaVu-Mono' size='6.8'>computeBlackjackMoveAdvice</font>", S_CELL_B),
        p(
            "• Analyse exacte des cartes réellement restantes dans le sabot (<font name='DejaVu-Mono' size='7'>shoe</font> de 2 jeux) : calcule la <b>probabilité exacte de dépassement (&gt; 21)</b> si le joueur tire une carte.<br/>"
            "• Croise ce risque avec la nature de la main (dure / souple avec As) et la carte visible du croupier.",
            S_CELL,
        ),
        p(
            "• Affiche en direct pendant le tour joueur (<font name='DejaVu-Mono' size='7'>BlackjackGame.tsx</font>) l'action optimale (<i>Tirer</i>, <i>Rester</i> ou <i>Doubler</i>) et le pourcentage de risque calculé sur le sabot.",
            S_CELL,
        ),
    ],
    [
        p("<b>3. Détection de blocage contextuelle</b><br/><font name='DejaVu-Mono' size='6.8'>Henri.tsx &amp;<br/>useStuckDetector.ts</font>", S_CELL_B),
        p(
            "• Observe les signaux d'inactivité, erreurs, clics répétés et clics sur boutons désactivés (ex. <i>Distribuer</i> sans mise).",
            S_CELL,
        ),
        p(
            "• La mascotte <b>Henri le protogen</b> propose une aide ciblée et met en surbrillance la zone utile via le bouton <i>« Montre-moi »</i>.",
            S_CELL,
        ),
    ],
]
story.append(tbl(ia_rows, [4.3, 7.8, 5.3], header_bg=NAVY_DARK))
story.append(Spacer(1, 4))

# ===== 4. LISTE DES RÉFÉRENCES CASINO SUPPLÉMENTAIRES =====
story.append(p("4. Liste des références Casino supplémentaires", S_H2))
refs_rows = [
    [p("Référence / Easter egg", S_TH), p("Localisation dans le code", S_TH), p("Description pour le jury", S_TH)],
    [
        p("<b>Synthétiseur audio Web Audio API</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>src/utils/casinoAudio.ts</font>", S_CELL),
        p("7 effets sonores générés localement (clics, jetons, rouleaux, distribution de cartes, bille de roulette, fanfare jackpot, défaite) + bouton Muet/Son dans le HUD.", S_CELL),
    ],
    [
        p("<b>Salle 3D thématisée Art Déco</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>src/components/casino/CasinoScene3D.tsx</font>", S_CELL),
        p("Tapis velours bordeaux à losanges dorés généré sur Canvas, enseignes néon par jeu, animations des rouleaux et de la roulette en 3D pendant les tirages.", S_CELL),
    ],
    [
        p("<b>12 Cartes Uniques Légendaires</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>src/data/catalogMeta.ts<br/>src/components/casino/DeckHud.tsx</font>", S_CELL),
        p("4 cartes exclusives par mini-jeu (ex. <i>As de l'Ombre / AlphaGo</i>, <i>Double Zéro</i>, <i>Jackpot Doré</i>) avec badge ★ Unique Casino et suivi dans le HUD.", S_CELL),
    ],
    [
        p("<b>Répliques casino &amp; probabilités de Henri</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>src/henri/henriFacts.ts</font>", S_CELL),
        p("Lignes de dialogue dédiées à l'entrée dans <font name='DejaVu-Mono' size='7'>/casino</font>, commentaires sur les défaites à la machine à sous et vrais calculs d'espérance sur les raretés.", S_CELL),
    ],
    [
        p("<b>Bouton « Max » &amp; Packs anti-banqueroute</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>CoinBetSelector.tsx, Casino.tsx</font>", S_CELL),
        p("Mise maximale rapide (<i>Max</i>), deck de départ gratuit (12 cartes) et pack de secours (6 cartes) si le joueur tombe à 0 carte.", S_CELL),
    ],
    [
        p("<b>Accessibilité &amp; Clavier complet</b>", S_CELL_B),
        p("<font name='DejaVu-Mono' size='6.8'>useModalFocus.ts, Casino.tsx</font>", S_CELL),
        p("Piège de focus sur les tables/modales, fermeture via <font name='DejaVu-Mono' size='7'>Échap</font>, annonces <font name='DejaVu-Mono' size='7'>aria-live</font> de proximité et respect de <font name='DejaVu-Mono' size='7'>prefers-reduced-motion</font>.", S_CELL),
    ],
]
story.append(tbl(refs_rows, [4.2, 5.4, 7.8], header_bg=AMBER_DARK))
story.append(Spacer(1, 4))

# ===== 5. COMMENT LANCER LE PROJET / LIEN DU SITE =====
story.append(p("5. Comment lancer le projet et lien du site", S_H2))

launch_rows = [
    [p("Mode d'accès", S_TH), p("Lien / Commandes", S_TH)],
    [
        p("<b>Site en ligne (GitHub Pages)</b>", S_CELL_B),
        p("URL : <font name='DejaVu-Mono' size='7'>https://dyfairen.github.io/Nuit-de-l-info-2026---Castoradev</font> (inscription rapide en 1 clic ou via Google pour accéder à <font name='DejaVu-Mono' size='7'>/casino</font>)<br/>Dépôt : <font name='DejaVu-Mono' size='7'>https://github.com/Dyfairen/Nuit-de-l-info-2026---Castoradev</font>", S_CELL),
    ],
    [
        p("<b>Lancement local rapide (Mode Dev)</b>", S_CELL_B),
        p(
            "1. <font name='DejaVu-Mono' size='7'>npm install</font> · 2. Copier <font name='DejaVu-Mono' size='7'>.env.example</font> vers <font name='DejaVu-Mono' size='7'>.env</font> (facultatif avec les comptes dev locaux)<br/>"
            "3. <font name='DejaVu-Mono' size='7'>npm run dev</font> puis ouvrir <font name='DejaVu-Mono' size='7'>http://localhost:5173/casino</font> · 4. Connexion dev : <font name='DejaVu-Mono' size='7'>test</font> / <font name='DejaVu-Mono' size='7'>test</font> (ou <font name='DejaVu-Mono' size='7'>admin</font> / <font name='DejaVu-Mono' size='7'>admin</font>).",
            S_CELL,
        ),
    ],
    [
        p("<b>Build production &amp; Docker</b>", S_CELL_B),
        p(
            "Vite : <font name='DejaVu-Mono' size='7'>npm run lint &amp;&amp; npm run build &amp;&amp; npm run preview</font> · Docker : <font name='DejaVu-Mono' size='7'>docker compose up --build -d</font> (<font name='DejaVu-Mono' size='7'>http://localhost:8080</font>).",
            S_CELL,
        ),
    ],
]
story.append(tbl(launch_rows, [4.3, 13.1], header_bg=EMERALD_DARK))
story.append(Spacer(1, 5))

story.append(
    callout(
        "<b>Note pour le jury :</b> Le code de la fonctionnalité Casino &amp; IA est concentré dans <font name='DejaVu-Mono'>src/pages/Casino.tsx</font>, <font name='DejaVu-Mono'>src/utils/casinoAdvisorAI.ts</font>, <font name='DejaVu-Mono'>src/utils/casinoRewards.ts</font> et <font name='DejaVu-Mono'>src/components/casino/*</font>. Ce PDF peut être régénéré à tout moment via <font name='DejaVu-Mono'>python3 scripts/generate-jury-casino-pdf.py</font>.",
        bg=AMBER_SOFT,
        border=AMBER_PRIMARY,
    )
)

doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
print(f"PDF guide jury généré : {out_path}")
