# Sito AIAIG

Sito web dell'Associazione Italiana Analisti di Intelligence e Geopolitica, costruito con **Jekyll**: GitHub Pages lo pubblica da solo, senza passaggi intermedi.

## Vederlo in locale

Con Ruby e Bundler già installati:

```bash
cd sito-jekyll
bundle install          # solo la prima volta
bundle exec jekyll serve
```

Poi apri http://localhost:4000. Il sito si aggiorna a ogni modifica dei file (per `_config.yml` serve riavviare).

## Come è organizzato

```
_config.yml        nome, indirizzi email, sede, quota, menu, baseurl
_soci/             un file per ogni profilo pubblicato (vedi «Profili dei soci»)
_data/             i contenuti che cambiano più spesso (JSON)
  organi.json        Consiglio Direttivo, Comitato Scientifico, Organo di Controllo
  registro.json      registro pubblico dei soci: [n. tessera, nome, cognome, livello]; si genera dal Libro soci (foglio Google, menu AIAIG › Pubblica il registro sul sito)
  pubblicazioni.json elenco delle pubblicazioni (tipo: report, paper, partnership; codice, aree, luoghi, temi per la Sala situazione)
  tipi.json          nomi, sigle e colori dei tipi di pubblicazione
  eventi.json        prossimi appuntamenti ed eventi passati
  crediti.json       tabella dei crediti di formazione (Allegato 2 del regolamento)
  formazione.json    istruttori e corsi di Campo ISTAR, corsi e docenti accreditati
  esame.json         documenti per l'esame di verifica
  partner.json       partner
  vocabolari.json    elenchi di competenze, aree, lingue e disponibilità per i profili
  mappa.json         mappa del mondo della home (generata, non modificare)
  citta.json         città verso cui partono le linee della mappa in home (quante mostrarne, nomi e coordinate)
_layouts/          base.html (struttura comune), page.html (pagine interne), socio.html (profilo)
_includes/         header.html e footer.html
assets/            CSS, script, caratteri, loghi, documenti PDF
index.html         home
associazione.html, analisti.html, pubblicazioni.html, sala-situazione.html, formazione.html,
nextgen.html, diventa-socio.html, il-tuo-profilo.html (modulo profilo), sportello.html, contatti.html,
privacy.html, area-soci.html, 404.html
```

Per aggiungere una pubblicazione, un evento o un nuovo socio basta modificare il file JSON corrispondente. Nei JSON, un campo che non serve si toglie del tutto invece di lasciarlo vuoto: per esempio una pubblicazione senza link non ha la riga `"url"`.

## Impostazione editoriale (dicembre 2026)

Dal 2 dicembre 2026 il sito ha un'impostazione da rivista (direzione «B» scelta dal presidente). La versione precedente è in `SITO/backup/sito-jekyll-2026-12-02-prima-del-restyling`.

- **Caratteri:** IBM Plex Serif per titoli e testi lunghi, IBM Plex Sans per il resto, ospitati nel sito (`assets/fonts`, licenza OFL). La Sala situazione mantiene Barlow.
- **Testata:** riga di servizio (Area soci, Sportello, Contatti), logo e nome, menu con filetto blu. Il menu sta in `_config.yml` → `nav`.
- **Home** (`index.html`): quasi fissa. In apertura la foto, il titolo e il testo di `_data/home.json` → `apertura` (cambiano solo se li cambi tu); accanto l'agenda (prime tre voci di `_data/eventi.json` → `prossimi`) e la ricerca nel registro. Poi lettera del presidente, l'associazione in breve (senza il numero dei soci), i titoli delle ultime tre notizie e NextGen.
- **Avviso in home:** `_data/home.json` → `avviso` (`etichetta`, `testo`, `link`, `link_testo`). Con il testo vuoto non compare: si accende solo per le cose importanti, per esempio «Candidature NextGen aperte fino al …».
- **Notizie:** un file per notizia in `_notizie/`, pubblicato in `/notizie/nome-del-file/` e nell'elenco `/notizie/`. Campi: `title`, `data` (AAAA-MM-GG, serve anche per l'ordine), `quando` (facoltativo: testo al posto della data, per esempio «2025»), `categoria`, `sommario`, `immagine` e `immagine_alt` (facoltativi), `link` (facoltativo: pulsante verso una pagina esterna), `firma`. Il testo va sotto il front matter, in Markdown.
- **Lettera del presidente:** in `_data/home.json` → `lettera` (`testo` in Markdown, `firma`, `ruolo`, `foto`). Con il testo vuoto la sezione non compare.
- **Foto:** con `anteprima: true` i riquadri grigi «Foto da inserire» indicano dove va una foto (`foto_suggerita` nelle notizie). Con `anteprima: false` i riquadri spariscono e le notizie senza immagine compaiono solo con il testo.

## Rassegna automatica (dicembre 2026)

Pagina `/rassegna/`: articoli dalle fonti scelte, filtrati per parole chiave, aggiornati ogni 6 ore.

- **Fonti, temi e parole chiave:** `_data/rassegna_config.yml` (istruzioni dentro il file). Per sospendere una fonte: `attiva: false`. Per togliere un singolo articolo: il suo indirizzo in `escludi`.
- **Lo script:** `scripts/rassegna.py` scarica i feed, tiene gli articoli che contengono almeno una parola chiave e scrive `_data/rassegna.json` (titolo, fonte, data, link, breve riassunto preso dal feed, temi). Gli articoli restano per `giorni` (30) e al massimo `massimo` (150). Se una fonte non risponde, le altre vanno avanti; l'esito di ogni fonte è in `_data/rassegna.json` → `fonti`.
- **L'automatismo:** `.github/workflows/rassegna.yml` fa girare lo script su GitHub alle 6:17, 12:17, 18:17 e 0:17 (ora italiana d'inverno), salva il file se è cambiato e fa ripubblicare il sito. Si può avviare a mano dalla scheda **Actions** del repository → «Aggiorna la rassegna» → **Run workflow**.
- **Attenzione:** l'automatismo salva su GitHub da solo. Prima di caricare modifiche dal Mac esegui sempre `git pull --rebase`, poi `git push`.
- **Prova in locale:** `pip install feedparser pyyaml` e poi `python3 scripts/rassegna.py` dalla cartella del sito.

## Sala situazione (/pubblicazioni/sala-situazione/)

La pagina `sala-situazione.html` (script `assets/js/sala-situazione.js`) mostra le pubblicazioni sulla mappa e le raggruppa per area, tipo, tema o anno. Legge da `_data/pubblicazioni.json` questi campi, tutti facoltativi:

- `codice`: per esempio `AIAIG-RI-2021-01` (sigla del tipo da `tipi.json`, anno, numero progressivo; `ND` se l'anno manca);
- `aree`: aree geografiche, con i nomi di `vocabolari.json` → `aree`; senza aree il prodotto va tra i «Temi trasversali»;
- `luoghi`: i punti sulla mappa, ognuno con `nome`, `lat` e `lon` (gradi decimali); più prodotti con lo stesso nome finiscono sullo stesso punto;
- `temi`: argomenti, con i nomi di `vocabolari.json` → `competenze` quando possibile (in più, per ora: «Intelligenza artificiale», «Etica e professione»);
- `anno`: senza anno il prodotto va in «Senza data».

Aree, luoghi e temi delle pubblicazioni attuali sono una prima proposta, da confermare. Il riquadro «Prodotti dei soci» è pronto per la seconda fase.

## Profili dei soci

Ogni profilo è un file nella cartella `_soci`, per esempio `_soci/mario-rossi.md`, e diventa la pagina `/analisti/mario-rossi/`. Il livello professionale e il bollino «Socio verificato» non si scrivono nel profilo: vengono dal registro (`_data/registro.json`) tramite il numero di tessera, che va scritto tra virgolette (`tessera: "17"`).

**Come arriva un nuovo profilo**

1. Il socio compila la richiesta online su `/analisti/il-tuo-profilo/` (dichiarazioni, responsabilità e consensi compresi) e scarica il PDF compilato (`assets/documenti/AIAIG-richiesta-profilo.pdf` è il modello, utilizzabile anche a mano).
2. Firma il PDF a mano e lo invia a segreteriaassociati@aiaig.it con la copia di un documento d'identità e con la foto, se l'ha scelta. Per tutti i moduli la firma è solo autografa e il documento d'identità è sempre obbligatorio: la firma digitale non è accettata. Il messaggio preparato dal sito contiene già il testo del file del profilo.
3. La segreteria verifica nome e tessera nel Libro soci (nel Foglio Google la colonna «Controllo Libro soci» lo fa in automatico) e il documento d'identità, poi passa il profilo al Consiglio Direttivo: nessun titolo non verificato, contenuti in linea con il codice etico.
4. Se approvato, la segreteria crea il file indicato (per esempio `_soci/giulia-bianchi.md`), incolla il testo (dall'email o dalla colonna «Testo del file» del foglio Profili) e compila `revisione` con la data di approvazione. La foto va salvata in `assets/soci/` con il nome indicato nel file, in formato JPG quadrato. Il PDF firmato va conservato come prova del consenso.
5. Per modifiche o rimozione basta cambiare o cancellare il file. Se il socio revoca il consenso alla foto, si toglie la riga `foto` e il file dell'immagine.

Competenze, aree geografiche, lingue e disponibilità usano gli elenchi in `_data/vocabolari.json`, così la ricerca funziona per tutti. Gli elenchi sono una prima proposta, da validare con il Comitato Scientifico.

I tre profili in `_soci` (Mario Rossi, Anna Verdi, Luca Neri) sono **di esempio**: restano per la revisione del sito da parte del Consiglio Direttivo e vanno cancellati prima della messa online. In alternativa, `mostra_esempi: false` in `_config.yml` li toglie dall'elenco.

L'email dei soci nella pagina profilo è ricomposta da uno script, per ridurre la raccolta automatica da parte degli spammer.

## Moduli online (adesione, NextGen, profilo)

Le pagine `/diventa-socio/richiesta/` e `/analisti/il-tuo-profilo/` contengono i moduli online. Adesione e candidatura NextGen sono un **modulo unico**: all'inizio si sceglie se chiedere l'adesione, candidarsi a NextGen o, senza requisiti né università, si legge cosa fare. Dati personali e privacy si compilano una volta; il sito genera il PDF giusto (adesione o NextGen) e registra la richiesta nella scheda giusta del foglio. Con `?percorso=nextgen` nell'indirizzo il modulo si apre già su NextGen; il vecchio indirizzo `/nextgen/candidatura/` rimanda lì. Per chiudere le candidature NextGen fuori bando: `nextgen_candidature_aperte: false` in `_config.yml`. Quando la persona preme «Scarica il PDF compilato»:

1. il sito invia i dati a un Foglio Google dell'associazione (impostare `moduli_endpoint` in `_config.yml`);
2. compila nel browser il PDF modello (`assets/documenti/AIAIG-richiesta-di-adesione-v5.pdf`, `AIAIG-nextgen-candidatura.pdf` o `AIAIG-richiesta-profilo.pdf`) con la libreria pdf-lib (`assets/js/vendor/`), aggiunge codice richiesta e data, e lo fa scaricare pronto da firmare.

L'installazione del Foglio Google e l'uso quotidiano (iscrizione finalizzata, tessera automatica, libro soci) sono spiegati in `google-apps-script/LEGGIMI.md`. Finché `moduli_endpoint` è vuoto, i moduli generano il PDF ma non registrano i dati.

I nomi dei campi nei moduli online coincidono con quelli dei PDF: se si modifica un PDF, i nomi dei campi devono restare uguali.

## Campo ISTAR

Pagina `/istar/` (`istar.html`), collegata da Formazione, dalla home, dal piè di pagina e da Diventa socio. I contenuti sono in `_data/istar.json`: email (`istar@aiaig.it`), testo sulla prossima edizione, temi, lezioni online, istruttori, requisiti, cosa comprende la quota, quote, edizioni e partner. Per una nuova edizione basta aggiornare quel file: le quote e il calendario pubblicati oggi sono quelli dell'edizione 2024, presi dal vecchio sito e dal regolamento 2024.

## Area soci: crediti formativi

La pagina `/area-soci/crediti/` permette a ogni socio di dichiarare le attività di formazione e di vedere i propri crediti anno per anno (minimo `crediti › minimo_annuo`, 20, dal `crediti › anno_inizio`, 2024).

- **Accesso**: password dell'area, uguale per tutti i soci, poi numero di tessera e codice fiscale, che il foglio confronta con il Libro soci. Nel sito c'è solo l'impronta della password (`crediti › password_sha256` in `_config.yml`); la password vera è nelle proprietà dello script del foglio. La pagina non è indicizzata dai motori di ricerca.
- **Per ogni attività**: tipo (dalla tabella dei crediti, o «altra attività»), anno, titolo, ente, date, quantità, crediti richiesti (scritti dal socio: la pagina mostra il valore della tabella come aiuto), link, note, e un attestato PDF fino a 5 MB oppure l'autocertificazione. Fino a 20 attività per invio, con una dichiarazione finale ai sensi del D.P.R. 445/2000.
- **Nel foglio**: scheda Crediti (una riga per attività, con stato di verifica) e scheda Crediti per anno. Gli attestati vanno nel Drive dell'associazione. Istruzioni in `google-apps-script/LEGGIMI.md`.
- **Senza `moduli_endpoint`** la pagina funziona in anteprima: si può provare tutto, ma niente viene salvato.
- Il regolamento sulla formazione continua prevede 60 crediti nel triennio (art. 2.1): il minimo di 20 crediti l'anno va aggiunto al regolamento.

## Logo AIAIG

In `assets/logo/` ci sono le versioni del logo usate dal sito, alleggerite (circa 70 KB invece di 500):
- `logo-chiaro.svg` e `marchio.svg`: a colori, per fondi chiari;
- `logo-colori-scuro.svg` e `marchio-colori-scuro.svg`: a colori per fondi scuri, con il globo su un disco bianco e la scritta in bianco. Si usano nell'intestazione (globo + nome per esteso), in grande nella home, nell'intestazione della pagina Associazione e nel piè di pagina;
- `logo-scuro.svg` e `marchio-scuro.svg`: tutto bianco;
- `apple-touch-icon.png` (icona sul telefono) e `aiaig-condivisione.png` (immagine 1200 × 630 che compare quando si condivide un link del sito).

Gli originali restano nella cartella `SITO/logo`.

## Logo AIAIG NextGen

I file usati dal sito sono in `assets/logo/nextgen/` (versione per fondi chiari, negativo per fondi scuri, simbolo e simbolo piccolo). Il pacchetto completo con i PNG e le regole d'uso è nella cartella `SITO/logo/nextgen`. Una pagina con `layout: page` mostra un logo al posto del mosaico nell'intestazione se ha `marchio:` nel front matter (lo usa `/nextgen/`).

## Pubblicare su GitHub

1. Crea un repository e carica il contenuto di questa cartella.
2. Vai su **Settings → Pages**, in **Source** scegli **Deploy from a branch**, ramo `main`, cartella `/ (root)`.
3. Se il sito sarà su `https://NOMEUTENTE.github.io/NOMEREPO`, in `_config.yml` imposta `baseurl: "/NOMEREPO"`. Con il dominio `aiaig.it` lascia `baseurl: ""` e imposta il dominio in **Settings → Pages → Custom domain**.

Tutti i link interni usano il filtro `relative_url`, quindi funzionano in entrambi i casi.

## Da verificare prima della pubblicazione

- **Foglio Google delle richieste**: installarlo con l'account dell'associazione e inserire l'indirizzo in `moduli_endpoint` (vedi `google-apps-script/LEGGIMI.md`).

- **Campo ISTAR**: 20 crediti per edizione (decisione del presidente del 28/11/2026, già in `crediti.json`, `istar.json` ed `eventi.json`). L'Allegato 2 del regolamento sulla formazione dice ancora 10 e va aggiornato, insieme al massimo nel triennio (oggi 30).
- **Regolamento NextGen** (`assets/documenti/AIAIG-regolamento-nextgen.pdf`): approvato (v1, novembre 2026). Crediti del mentor: 5 per anno di affiancamento e 5 per ogni elaborato pubblicato, con qualsiasi firma (già in `crediti.json`). Aggiornare anche l'Allegato 2 del regolamento sulla formazione continua.

- **Elenchi dei profili** (`vocabolari.json`): validare con il Comitato Scientifico.

- **Organo di Controllo e Comitato Scientifico**: composizione ripresa dal sito attuale (Assemblea del 23 settembre 2023). Aggiornare se cambiata.
- **Direttivo e staff** (`_data/organi.json`): nomi confermati. Per ogni persona si possono aggiungere `foto` (es. `/assets/img/organi/nome-cognome.jpg`, quadrata, almeno 400 px) e `bio` (2-3 frasi). La sezione Staff compare da sola quando la lista `staff` non è vuota; ogni voce ha `nome`, `ruolo` e, se servono, `foto`, `bio`, `email`.
- **Profili di esempio**: i tre profili in `_soci/` (`esempio: true`) restano per la revisione del Consiglio Direttivo; cancellarli prima della messa online.
- **Registro soci**: ripreso dal sito attuale. Il socio n. 2 non ha un livello indicato.
- **Pubblicazioni**: autori e anni mancano per diverse voci. L'autore di «Implicazioni etiche di un'intelligence compiacente» è stato dedotto dal nome del file. Due documenti non hanno più un link valido («Strategia e indipendenza spaziale europea», «Resilienza e intelligence»): caricare i PDF in `assets/documenti` e aggiungere `url`.
- **Modulo di adesione**: la versione 5 è in `assets/documenti`. L'informativa privacy è stata aggiornata (titolare e contatti, registro soci) e va fatta verificare da un esperto privacy.
- **Documenti esterni**: allegati dell'esame e pubblicazioni puntano ancora al vecchio WordPress o a Google Drive. Prima di spegnere il vecchio sito, copiarli in `assets/documenti`.
- **Prossimi appuntamenti** (`eventi.json`): date da inserire.
- **Privacy**: testo provvisorio, da validare.
- **LinkedIn**: inserire l'indirizzo in `_config.yml`.
