#!/usr/bin/env python3
"""Rassegna automatica AIAIG.

Legge _data/rassegna_config.yml, scarica i feed RSS/Atom delle fonti, tiene gli articoli
che contengono almeno una parola chiave dei temi e scrive _data/rassegna.json.
Pubblica solo titolo, fonte, data, link e un breve riassunto preso dal feed della fonte.

Uso: python scripts/rassegna.py            (dalla cartella del sito)
     python scripts/rassegna.py --prova DIR (legge i feed da file locali in DIR, per le prove)
Richiede: pip install feedparser pyyaml
"""
import datetime as dt
import html
import json
import os
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from html.parser import HTMLParser

import feedparser
import yaml

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(RADICE, "_data", "rassegna_config.yml")
USCITA = os.path.join(RADICE, "_data", "rassegna.json")
AGENTE = "Mozilla/5.0 (compatible; AIAIG-rassegna/1.0; +https://aiaig.it)"
ADESSO = dt.datetime.now(dt.timezone.utc)


def scarica(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.geturl()


class CercaFeed(HTMLParser):
    """Trova <link rel="alternate" type="application/rss+xml"> in una pagina HTML."""
    def __init__(self):
        super().__init__()
        self.trovati = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and "alternate" in (a.get("rel") or "").lower() and (a.get("type") or "").lower() in ("application/rss+xml", "application/atom+xml") and a.get("href"):
            self.trovati.append(a["href"])


def leggi_fonte(fonte, cartella_prova=None):
    """Restituisce (voci del feed, indirizzo del feed usato)."""
    if cartella_prova:
        nome_file = re.sub(r"[^a-z0-9]+", "-", fonte["nome"].lower()).strip("-") + ".xml"
        percorso = os.path.join(cartella_prova, nome_file)
        if not os.path.exists(percorso):
            raise RuntimeError("feed di prova mancante: " + nome_file)
        return feedparser.parse(open(percorso, "rb").read()).entries, percorso
    url = fonte.get("feed") or fonte["sito"]
    dati, finale = scarica(url)
    feed = feedparser.parse(dati)
    if feed.entries:
        return feed.entries, finale
    # Non è un feed: cerca l'indirizzo del feed nella pagina (autodiscovery)
    p = CercaFeed()
    p.feed(dati.decode("utf-8", "replace"))
    for href in p.trovati:
        indirizzo = urllib.parse.urljoin(finale, href)
        dati, finale2 = scarica(indirizzo)
        feed = feedparser.parse(dati)
        if feed.entries:
            return feed.entries, finale2
    raise RuntimeError("nessun feed trovato a " + url)


def testo_semplice(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def accorcia(s, n=280):
    if len(s) <= n:
        return s
    taglio = s[:n].rsplit(" ", 1)[0].rstrip(",;:.")
    return taglio + "…"


def normalizza(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def compila_temi(temi):
    out = []
    for t in temi:
        pezzi = []
        for p in t.get("parole", []):
            p = normalizza(str(p).strip())
            if not p:
                continue
            if p == "intelligence":
                # «artificial intelligence» appartiene al tema cyber, non all'intelligence
                pezzi.append(r"(?<!artificial )\bintelligence\b")
            elif p.endswith("*"):
                pezzi.append(r"\b" + re.escape(p[:-1]) + r"\w*")
            else:
                pezzi.append(r"\b" + re.escape(p) + r"\b")
        if pezzi:
            out.append((t["nome"], re.compile("|".join(pezzi))))
    return out


def data_voce(v):
    for k in ("published_parsed", "updated_parsed", "created_parsed"):
        t = v.get(k)
        if t:
            return dt.datetime(*t[:6], tzinfo=dt.timezone.utc)
    return None


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", normalizza(s)).strip("-")


def main():
    prova = None
    if "--prova" in sys.argv:
        prova = sys.argv[sys.argv.index("--prova") + 1]
    cfg = yaml.safe_load(open(CONFIG, encoding="utf-8"))
    giorni = int(cfg.get("giorni", 30))
    massimo = int(cfg.get("massimo", 150))
    temi = compila_temi(cfg.get("temi", []))
    escludi = set(cfg.get("escludi") or [])
    limite = ADESSO - dt.timedelta(days=giorni)

    vecchio = {}
    if os.path.exists(USCITA):
        try:
            vecchio = json.load(open(USCITA, encoding="utf-8"))
        except Exception:
            vecchio = {}

    articoli = {}
    # Gli articoli già raccolti restano finché non diventano troppo vecchi
    nomi_attivi = {f["nome"] for f in cfg.get("fonti", []) if f.get("attiva", True)}
    for a in vecchio.get("articoli", []):
        if a.get("fonte") in nomi_attivi and a["link"] not in escludi and a.get("data") and dt.datetime.fromisoformat(a["data"].replace("Z", "+00:00")) >= limite:
            articoli[a["link"]] = a

    stato = []
    for f in cfg.get("fonti", []):
        if not f.get("attiva", True):
            continue
        try:
            voci, usato = leggi_fonte(f, prova)
        except Exception as e:  # una fonte che non risponde non blocca le altre
            stato.append({"nome": f["nome"], "sito": f.get("sito", ""), "esito": "errore", "dettaglio": str(e)[:160]})
            print("ERRORE", f["nome"], e, file=sys.stderr)
            continue
        presi = 0
        for v in voci:
            link = (v.get("link") or "").strip()
            titolo = testo_semplice(v.get("title"))
            if not link or not titolo or link in escludi:
                continue
            quando = data_voce(v)
            if not quando or quando < limite or quando > ADESSO + dt.timedelta(days=1):
                continue
            riassunto = testo_semplice(v.get("summary") or v.get("description") or "")
            if riassunto.startswith(titolo):
                riassunto = riassunto[len(titolo):].strip(" .:-–")
            chiaro = normalizza(titolo + " " + riassunto)
            trovati = [nome for nome, rx in temi if rx.search(chiaro)]
            if not trovati:
                continue
            articoli[link] = {
                "titolo": titolo,
                "link": link,
                "fonte": f["nome"],
                "data": quando.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "temi": trovati,
                "sommario": accorcia(riassunto),
            }
            presi += 1
        stato.append({"nome": f["nome"], "sito": f.get("sito", ""), "esito": "ok", "voci": len(voci), "selezionate": presi, "feed": usato if not prova else ""})
        print(f"{f['nome']}: {len(voci)} voci, {presi} selezionate")

    elenco = sorted(articoli.values(), key=lambda a: a["data"], reverse=True)[:massimo]
    for a in elenco:
        a["temi_slug"] = " ".join(slug(t) for t in a["temi"])
    nuovo = {
        "aggiornato": ADESSO.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "temi": [{"nome": n, "slug": slug(n)} for n, _ in temi],
        "fonti": stato,
        "articoli": elenco,
    }
    # Se non è cambiato niente non riscrive il file, così su GitHub non nasce un salvataggio inutile
    confronta = lambda d: {k: d.get(k) for k in ("temi", "fonti", "articoli")}
    if vecchio and confronta(vecchio) == confronta(nuovo):
        print("Nessuna novità")
        return
    with open(USCITA, "w", encoding="utf-8") as out:
        json.dump(nuovo, out, ensure_ascii=False, indent=1)
        out.write("\n")
    print(f"Scritti {len(elenco)} articoli in _data/rassegna.json")


if __name__ == "__main__":
    main()
