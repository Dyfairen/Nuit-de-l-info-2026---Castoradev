"""Audit « aucun traceur avant choix » : charge le site dans un navigateur neuf, sans cliquer sur rien,
et relève les cookies, le stockage local, les requêtes vers des tiers ; puis vérifie que la mesure
d'audience compte vraiment, que le refus fonctionne et que Global Privacy Control est respecté.

Usage (depuis nuit_info/) :
    pip install playwright && python -m playwright install chromium
    python scripts/audit-traceurs.py --url http://localhost:5173 --out audit/
Avec l'émulateur Firestore lancé, ajouter --emulator 127.0.0.1:8080 pour lire les compteurs.
Le résultat (audit.json + captures d'écran) alimente le dossier PDF (scripts/generate-conformite-pdf.py).
"""

import argparse
import datetime as dt
import json
import pathlib
import urllib.request
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--out", default="audit")
parser.add_argument("--emulator", default=None, help="hôte:port de l'émulateur Firestore (lecture des compteurs)")
parser.add_argument("--project", default="demo-nuit-info")
args = parser.parse_args()

out = pathlib.Path(args.out)
out.mkdir(parents=True, exist_ok=True)
site_host = urlparse(args.url).hostname
day = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")


def counters():
    """Lit le document audience/{jour} (émulateur ou API REST publique de production)."""
    if args.emulator:
        base = f"http://{args.emulator}"
    else:
        base = "https://firestore.googleapis.com"
    url = f"{base}/v1/projects/{args.project}/databases/(default)/documents/audience/{day}"
    try:
        with urllib.request.urlopen(url, timeout=10) as r:
            fields = json.load(r).get("fields", {})
        return {k: int(v.get("integerValue", 0)) for k, v in fields.items() if "integerValue" in v}
    except Exception as exc:  # noqa: BLE001
        return {"erreur": str(exc)}


def snapshot_storage(page):
    return page.evaluate(
        """async () => ({
            localStorage: Object.keys(localStorage),
            sessionStorage: Object.keys(sessionStorage),
            indexedDB: (await (indexedDB.databases ? indexedDB.databases() : Promise.resolve([]))).map(d => d.name),
            documentCookie: document.cookie,
        })"""
    )


def classify(host):
    if host in (site_host, "localhost", "127.0.0.1"):
        return "site / émulateur local"
    if host.endswith("googleapis.com") or host.endswith("firebaseapp.com"):
        return "Firebase (sous-traitant)"
    if host.endswith("wikimedia.org"):
        return "Wikimedia (images, sans cookie)"
    return "TIERS"


report = {"url": args.url, "date": dt.datetime.now().isoformat(timespec="seconds"), "jour": day, "etapes": []}

with sync_playwright() as p:
    browser = p.chromium.launch()

    # ——— 1. Arrivée sur le site, aucune interaction ———
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, locale="fr-FR")
    requests = []
    set_cookie_headers = []
    ctx.on("request", lambda r: requests.append({"url": r.url, "type": r.resource_type}))

    def on_response(resp):
        sc = resp.headers.get("set-cookie")
        if sc:
            set_cookie_headers.append({"host": urlparse(resp.url).hostname, "set-cookie": sc.split(";")[0][:60]})

    ctx.on("response", on_response)
    before = counters()
    page = ctx.new_page()
    for path in ["/", "/mentions-legales", "/confidentialite", "/statistiques"]:
        page.goto(args.url + path, wait_until="load")
        page.wait_for_timeout(1500)
        if path == "/":
            page.screenshot(path=str(out / "01-accueil-premiere-visite.png"))
            # descendre pour charger les images des cartes (Wikimedia)
            page.mouse.wheel(0, 1500)
            page.wait_for_timeout(2500)
    page.goto(args.url + "/confidentialite#audience", wait_until="load")
    page.wait_for_timeout(2000)
    # Henri (la mascotte) est masqué sur les captures pour ne pas cacher les boutons
    hide_henri = "[data-henri]{display:none!important}"
    page.add_style_tag(content=hide_henri)
    page.locator("#audience").screenshot(path=str(out / "02-choix-audience.png"))
    page.goto(args.url + "/statistiques", wait_until="load")
    page.wait_for_timeout(2500)
    page.add_style_tag(content=hide_henri)
    page.screenshot(path=str(out / "03-statistiques.png"), full_page=True)
    footer = page.locator("footer")
    footer.screenshot(path=str(out / "04-boutons-partage.png"))
    share_links = footer.locator("a[target=_blank]").evaluate_all(
        "els => els.map(a => ({label: a.getAttribute('aria-label'), href: a.href, rel: a.rel}))"
    )
    cookies = ctx.cookies()
    storage = snapshot_storage(page)
    frames = [f.url for f in page.frames if f.url and not f.url.startswith(args.url) and f.url != "about:blank"]
    third_party_scripts = [
        r["url"] for r in requests if r["type"] == "script" and urlparse(r["url"]).hostname not in (site_host, "localhost")
    ]
    after = counters()

    hosts = {}
    for r in requests:
        h = urlparse(r["url"]).hostname or "?"
        hosts.setdefault(h, {"categorie": classify(h), "requetes": 0, "types": set()})
        hosts[h]["requetes"] += 1
        hosts[h]["types"].add(r["type"])
    for h in hosts.values():
        h["types"] = sorted(h["types"])

    report["etapes"].append(
        {
            "nom": "Première visite sans aucun clic (accueil, mentions, confidentialité, statistiques)",
            "cookies_navigateur": cookies,
            "stockage": storage,
            "iframes_tierces": frames,
            "scripts_tiers": third_party_scripts,
            "hotes_contactes": hosts,
            "set_cookie_recus_et_ignores": set_cookie_headers,
            "liens_de_partage": share_links,
            "compteurs_avant": before,
            "compteurs_apres": after,
        }
    )
    ctx.close()

    # ——— 2. Refus de la mesure d'audience : un clic, puis navigation ———
    ctx = browser.new_context(locale="fr-FR")
    page = ctx.new_page()
    page.goto(args.url + "/confidentialite#audience", wait_until="load")
    page.wait_for_timeout(1000)
    page.add_style_tag(content="[data-henri]{display:none!important}")
    page.get_by_role("button", name="Ne pas compter mes visites").click()
    page.wait_for_timeout(300)
    page.locator("#audience").screenshot(path=str(out / "05-refus-enregistre.png"))
    refus_before = counters()
    for path in ["/", "/mentions-legales", "/statistiques", "/"]:
        page.goto(args.url + path, wait_until="load")
        page.wait_for_timeout(2000)
    page.wait_for_timeout(1500)
    refus_after = counters()
    report["etapes"].append(
        {
            "nom": "Refus en un clic puis 4 pages visitées",
            "stockage": snapshot_storage(page),
            "cookies_navigateur": ctx.cookies(),
            "compteurs_avant": refus_before,
            "compteurs_apres": refus_after,
        }
    )
    ctx.close()

    # ——— 3. Navigateur avec Global Privacy Control ———
    ctx = browser.new_context(locale="fr-FR")
    ctx.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });")
    page = ctx.new_page()
    gpc_before = counters()
    for path in ["/", "/statistiques", "/"]:
        page.goto(args.url + path, wait_until="load")
        page.wait_for_timeout(2000)
    page.wait_for_timeout(1500)
    gpc_after = counters()
    report["etapes"].append(
        {"nom": "Navigateur envoyant Global Privacy Control", "compteurs_avant": gpc_before, "compteurs_apres": gpc_after}
    )
    ctx.close()
    browser.close()

(out / "audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=2, default=list))

e1, e2, e3 = report["etapes"]
print("Cookies à la première visite :", e1["cookies_navigateur"] or "aucun")
print("Stockage à la première visite :", e1["stockage"])
print("Scripts tiers :", e1["scripts_tiers"] or "aucun", "| iframes tierces :", e1["iframes_tierces"] or "aucune")
for h, info in e1["hotes_contactes"].items():
    print(f"  {h:40} {info['categorie']:32} {info['requetes']:4} {info['types']}")
print("Set-Cookie reçus (ignorés) :", e1["set_cookie_recus_et_ignores"])
print("Compteurs : avant", e1["compteurs_avant"], "après", e1["compteurs_apres"])
print("Refus : avant", e2["compteurs_avant"], "après", e2["compteurs_apres"], "| stockage", e2["stockage"]["localStorage"])
print("GPC : avant", e3["compteurs_avant"], "après", e3["compteurs_apres"])
