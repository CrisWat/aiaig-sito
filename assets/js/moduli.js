/* AIAIG · moduli online: adesione, candidatura NextGen, profilo del socio
   1. controlla i campi
   2. invia i dati al Foglio Google dell'associazione (se configurato)
   3. compila il PDF modello con pdf-lib e lo fa scaricare, pronto da firmare */
(function () {
  "use strict";
  var form = document.getElementById("modulo-online");
  if (!form || !window.PDFLib) return;

  var endpoint = form.getAttribute("data-endpoint") || "";
  /* Tipo di richiesta, modello PDF e titolo: dal modulo o, nel modulo unico adesione/NextGen,
     dall'opzione scelta all'inizio (radio con data-tipo, data-modello, data-titolo). */
  var tipo, modello, titolo, T, prefisso;
  var TIPI = {
    adesione: { prefisso: "ADS", file: "adesione", firma: "domanda" },
    nextgen: { prefisso: "NGC", file: "nextgen", firma: "candidatura" },
    profilo: { prefisso: "PRF", file: "profilo", firma: "richiesta" }
  };
  var scegliTipo = function () {
    var p = form.querySelector("input[data-tipo]:checked");
    var src = p || form;
    tipo = src.getAttribute("data-tipo");                     // "adesione" | "nextgen" | "profilo"
    modello = src.getAttribute("data-modello");               // URL del PDF compilabile
    titolo = src.getAttribute("data-titolo");
    T = TIPI[tipo]; prefisso = T.prefisso;
  };
  scegliTipo();
  var esito = document.getElementById("esito");
  var bottone = form.querySelector("button[type=submit]");

  var oggi = function () { var d = new Date(); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); };
  var dataIt = function (v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : v; };
  var codice = function () {
    var d = new Date(), r = Math.random().toString(36).slice(2, 6).toUpperCase();
    return prefisso + "-" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + "-" + r;
  };

  /* Il PDF usa i caratteri standard: sostituisce quelli non stampabili */
  var EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
  var stampabile = function (s) {
    return String(s).split("").map(function (ch) {
      var c = ch.charCodeAt(0);
      if (c === 10 || (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || EXTRA.indexOf(ch) >= 0) return ch;
      var base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return base.length === 1 && base.charCodeAt(0) < 256 ? base : "?";
    }).join("");
  };

  /* ---------- controlli ---------- */
  var errore = function (el, msg) {
    var sel = '[data-err="' + (el.getAttribute("data-col") || el.name) + '"]';
    var box = (el.closest("fieldset") && el.closest("fieldset").querySelector(sel)) || form.querySelector(sel);
    if (box) box.textContent = msg || "";
  };
  form.addEventListener("input", function (e) { if (e.target.name) errore(e.target, ""); });
  form.addEventListener("change", function (e) { if (e.target.name && !e.target.closest("[data-gruppo]")) errore(e.target, ""); aggiornaCondizionali(); });

  var aggiornaCondizionali = function () {
    form.querySelectorAll("[data-se]").forEach(function (blocco) {
      var cond = blocco.getAttribute("data-se").split("=");
      var sel = form.querySelector('input[name="' + cond[0] + '"]:checked');
      var on = !!sel && cond[1].split("|").indexOf(sel.value) >= 0;
      if (blocco.parentElement.closest("[data-se][hidden]")) on = false;   // blocco dentro un altro nascosto
      blocco.hidden = !on;
      blocco.querySelectorAll("input,textarea,select").forEach(function (i) { i.disabled = !on; });
    });
  };
  /* Opzione preselezionata dall'indirizzo, per esempio ?percorso=nextgen */
  if (window.URLSearchParams) new URLSearchParams(location.search).forEach(function (v, k) {
    var r = form.querySelector('input[type=radio][name="' + k + '"][value="' + v.replace(/"/g, "") + '"]');
    if (r) r.checked = true;
  });
  aggiornaCondizionali();

  /* Contatori di caratteri: <p class="count" data-conta="nomecampo"> */
  form.querySelectorAll("[data-conta]").forEach(function (c) {
    var el = form.querySelector('[name="' + c.getAttribute("data-conta") + '"]');
    var upd = function () { c.textContent = el.value.length + " / " + el.maxLength; };
    el.addEventListener("input", upd); upd();
  });

  /* Gruppi di caselle con un massimo di scelte: <div data-gruppo="nome" data-max="6" data-min="1"> */
  form.querySelectorAll("[data-gruppo]").forEach(function (g) {
    var max = parseInt(g.getAttribute("data-max") || "0", 10);
    g.addEventListener("change", function (e) {
      if (e.target.type !== "checkbox") return;
      errore(e.target, "");
      if (max && g.querySelectorAll("input:checked").length > max) {
        e.target.checked = false;
        errore(e.target, "Puoi sceglierne al massimo " + max + ".");
      }
    });
  });

  var controlla = function () {
    form.querySelectorAll(".err").forEach(function (box) { box.textContent = ""; });
    var primo = null, segna = function (el, msg) { errore(el, msg); primo = primo || el; };
    form.querySelectorAll("input,textarea,select").forEach(function (el) {
      if (el.disabled || !el.name || el.name === "sito_web" || el.closest("[data-gruppo]")) return;
      var v = (el.value || "").trim();
      if (el.type === "radio") {
        if (el.required && !form.querySelector('input[name="' + el.name + '"]:checked')) segna(el, "Scegli un'opzione.");
        return;
      }
      if (el.type === "checkbox") { if (el.required && !el.checked) segna(el, "Questa conferma è necessaria."); return; }
      if (el.required && !v) return segna(el, "Campo obbligatorio.");
      if (!v) return;
      if (el.name === "codice_fiscale" && !/^[A-Z0-9]{16}$/i.test(v)) segna(el, "Il codice fiscale ha 16 caratteri.");
      else if (el.name === "cap" && !/^\d{5}$/.test(v)) segna(el, "Il CAP ha 5 cifre.");
      else if (el.type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) segna(el, "Indirizzo email non valido.");
      else if (el.type === "url" && !/^https?:\/\/\S+\.\S+/.test(v)) segna(el, "L'indirizzo deve iniziare con https://");
      else if (el.name === "tessera" && !/^\d{1,5}$/.test(v)) segna(el, "Scrivi il numero di tessera, solo cifre.");
      else if (el.minLength > 0 && v.length < el.minLength) segna(el, "Scrivi almeno " + el.minLength + " caratteri (ora sono " + v.length + ").");
    });
    form.querySelectorAll("[data-gruppo][data-min]").forEach(function (g) {
      if (g.querySelectorAll("input:checked").length < parseInt(g.getAttribute("data-min"), 10)) segna(g.querySelector("input"), "Scegline almeno una.");
    });
    /* Opzioni che non permettono di procedere: <input type="radio" data-blocca="messaggio"> */
    form.querySelectorAll("input[data-blocca]:checked").forEach(function (el) { if (!el.disabled) segna(el, el.getAttribute("data-blocca")); });
    /* Opzioni che ne richiedono un'altra: data-richiede="nome=valore" */
    form.querySelectorAll("input[data-richiede]:checked").forEach(function (el) {
      var c = el.getAttribute("data-richiede").split("=");
      var altra = form.querySelector('input[name="' + c[0] + '"]:checked');
      if (!altra || altra.value !== c[1]) segna(form.querySelector('input[name="' + c[0] + '"]'), el.getAttribute("data-richiede-msg"));
    });
    var tratt = form.querySelector('input[name="consenso_trattamento"]:checked');
    if (tratt && tratt.value.slice(-1) === "1") segna(tratt, "Senza il consenso al trattamento dei dati non possiamo valutare la richiesta.");
    if (primo) { primo.focus(); return false; }
    return true;
  };

  /* ---------- raccolta dei dati ---------- */
  var raccogli = function () {
    var dati = {}, pdfTesti = {}, pdfCaselle = [], liste = {};
    form.querySelectorAll("[data-gruppo]").forEach(function (g) {
      var nome = g.getAttribute("data-gruppo");
      liste[nome] = Array.prototype.map.call(g.querySelectorAll("input:checked"), function (i) { return i.value; });
      pdfTesti[nome] = dati[nome] = liste[nome].join("; ");
    });
    var lingue = [];
    form.querySelectorAll(".lrow").forEach(function (r) {
      var l = r.querySelector(".l-lingua").value, lv = r.querySelector(".l-livello").value;
      if (l) lingue.push({ lingua: l, livello: lv });
    });
    if (form.querySelector(".lrow")) {
      liste.lingue = lingue;
      pdfTesti.lingue = dati.lingue = lingue.map(function (x) { return x.lingua + " " + x.livello; }).join("; ");
    }
    form.querySelectorAll("input,textarea,select").forEach(function (el) {
      if (el.disabled || !el.name || el.name === "sito_web" || el.closest("[data-gruppo]")) return;
      var col = el.getAttribute("data-col");
      if (el.type === "radio") {
        if (!el.checked) return;
        pdfCaselle.push(el.value);
        if (col) dati[col] = el.getAttribute("data-label");
        if (el.getAttribute("data-allega")) {
          pdfCaselle.push(el.getAttribute("data-allega"));
          dati.allegati = (dati.allegati ? dati.allegati + "; " : "") + el.getAttribute("data-allega-label");
        }
      } else if (el.type === "checkbox") {
        if (!el.checked) return;
        pdfCaselle.push(el.getAttribute("data-pdf") || el.name);
        if (col) dati[col] = (dati[col] ? dati[col] + "; " : "") + el.getAttribute("data-label");
      } else {
        var v = el.value.trim();
        if (el.type === "date") v = dataIt(v);
        if (el.name === "codice_fiscale") v = v.toUpperCase();
        pdfTesti[el.name] = v;
        if (col) dati[col] = v;
      }
    });
    var sempre = [];
    form.querySelectorAll("[data-sempre]").forEach(function (el) {
      if (el.closest("[hidden]")) return;
      pdfCaselle.push(el.getAttribute("data-pdf"));
      sempre.push(el.getAttribute("data-label"));
    });
    if (sempre.length) dati.allegati = sempre.join("; ") + (dati.allegati ? "; " + dati.allegati : "");
    return { dati: dati, testi: pdfTesti, caselle: pdfCaselle, liste: liste };
  };

  /* ---------- profilo: testo del file _soci/nome-cognome.md per la segreteria ---------- */
  var slugDi = function (s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  var schedaProfilo = function (r) {
    var t = r.testi, q = function (v) { return '"' + String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; };
    var lista = function (a) { return "[" + a.map(q).join(", ") + "]"; };
    var slug = slugDi(t.nome + " " + t.cognome);
    var righe = ["---", "nome: " + q(t.nome + " " + t.cognome), "tessera: " + q(t.tessera)];
    if (t.citta) righe.push("citta: " + q(t.citta));
    righe.push("titolo: " + q(t.titolo), "email: " + q(t.email_pubblica));
    if (t.linkedin) righe.push("linkedin: " + q(t.linkedin));
    righe.push("competenze: " + lista(r.liste.competenze || []));
    if ((r.liste.aree || []).length) righe.push("aree: " + lista(r.liste.aree));
    if ((r.liste.lingue || []).length) righe.push("lingue:", r.liste.lingue.map(function (x) { return "  - { lingua: " + q(x.lingua) + ", livello: " + q(x.livello) + " }"; }).join("\n"));
    if ((r.liste.disponibilita || []).length) righe.push("disponibilita: " + lista(r.liste.disponibilita));
    if (r.dati.foto === "Sì") righe.push("foto: " + q("/assets/soci/" + slug + ".jpg") + "   # foto ricevuta via email");
    righe.push('revisione: ""   # data di approvazione del Consiglio Direttivo', "---", t.presentazione);
    return { file: "_soci/" + slug + ".md", testo: righe.join("\n") };
  };

  /* ---------- invio al foglio ---------- */
  var registra = function (id, dati) {
    if (!endpoint) return Promise.resolve({ ok: false, motivo: "non configurato" });
    var honeypot = form.querySelector('[name="sito_web"]');
    var corpo = JSON.stringify({ tipo: tipo, id: id, dati: dati, sito_web: honeypot ? honeypot.value : "" });
    var timeout = new Promise(function (res) { setTimeout(function () { res({ ok: false, motivo: "tempo scaduto" }); }, 12000); });
    var invio = fetch(endpoint, { method: "POST", body: corpo })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, motivo: "rete" }; });
    return Promise.race([invio, timeout]);
  };

  /* ---------- PDF compilato ---------- */
  var creaPdf = function (id, testi, caselle) {
    var L = PDFLib;
    return fetch(modello).then(function (r) { if (!r.ok) throw new Error("modello"); return r.arrayBuffer(); })
      .then(function (buf) { return L.PDFDocument.load(buf); })
      .then(function (doc) {
        var f = doc.getForm();
        var nomi = f.getFields().map(function (x) { return x.getName(); });
        var luogo = (testi.luogo || "") + ", " + oggi();
        testi["luogo_" + T.firma] = luogo;
        testi.luogo_privacy = luogo;
        testi.nome_privacy = (testi.nome || "") + " " + (testi.cognome || "");
        Object.keys(testi).forEach(function (k) {
          if (nomi.indexOf(k) >= 0 && testi[k]) f.getTextField(k).setText(stampabile(testi[k]));
        });
        caselle.forEach(function (k) { if (nomi.indexOf(k) >= 0) f.getCheckBox(k).check(); });
        return doc.embedFont(L.StandardFonts.Helvetica).then(function (font) {
          f.updateFieldAppearances(font);
          f.flatten();
          doc.getPages().forEach(function (p) {
            var w = p.getWidth(), h = p.getHeight();
            var t = "Codice richiesta " + id + " · compilato online il " + oggi();
            p.drawText(stampabile(t), { x: w - 51 - font.widthOfTextAtSize(t, 7.5), y: h - 94, size: 7.5, font: font, color: L.rgb(0.34, 0.38, 0.47) });
          });
          doc.setTitle(titolo + " · " + id);
          return doc.save();
        });
      });
  };

  var scarica = function (bytes, nome) {
    var url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    var a = document.createElement("a");
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    return url;
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!controlla()) return;
    scegliTipo();
    var id = codice(), r = raccogli();
    if (tipo === "profilo") { var sc = schedaProfilo(r); r.dati.file = sc.file; r.dati.scheda = sc.testo; }
    bottone.disabled = true;
    bottone.textContent = "Preparo il PDF…";
    registra(id, r.dati).then(function (salvato) {
      return creaPdf(id, r.testi, r.caselle).then(function (bytes) {
        var slug = ((r.testi.cognome || "") + "-" + (r.testi.nome || "")).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");
        var nomeFile = "AIAIG-" + T.file + "-" + slug + ".pdf";
        var url = scarica(bytes, nomeFile);
        esito.hidden = false;
        esito.querySelector("[data-codice]").textContent = id;
        esito.querySelector("[data-file]").href = url;
        esito.querySelector("[data-file]").download = nomeFile;
        var mail = esito.querySelector("[data-mail]");
        var corpo = "";
        if (tipo === "profilo") corpo = "Allego la richiesta firmata, la copia del documento d'identità" + (r.dati.foto === "Sì" ? " e la foto" : "") + ".\n\n" +
          "Per la segreteria, testo del file " + r.dati.file + ":\n\n" + r.dati.scheda;
        mail.href = "mailto:" + mail.getAttribute("data-dest") + "?subject=" +
          encodeURIComponent(titolo + " · " + r.testi.nome + " " + r.testi.cognome + " · " + id) +
          (corpo ? "&body=" + encodeURIComponent(corpo) : "");
        esito.querySelector("[data-salvato]").hidden = !salvato.ok;
        esito.querySelector("[data-non-salvato]").hidden = !!salvato.ok;
        form.hidden = true;
        esito.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }).catch(function (err) {
      if (window.console) console.error(err);
      bottone.disabled = false;
      bottone.textContent = "Scarica il PDF compilato";
      errore(bottone, "Non siamo riusciti a creare il PDF. Riprova, oppure scarica il modulo vuoto e compilalo a mano.");
    });
  });
})();
