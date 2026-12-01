/* AIAIG · Area soci: autocertificazione dei crediti formativi
   1. password dell'area (confrontata con l'impronta SHA-256 in _config.yml; il foglio la ricontrolla)
   2. identificazione con numero di tessera e codice fiscale
   3. riepilogo per anno, con il minimo annuo
   4. inserimento di più attività, con attestato PDF o autocertificazione, inviate al Foglio Google
   Senza moduli_endpoint la pagina funziona in anteprima: niente viene salvato. */
(function () {
  "use strict";
  var root = document.getElementById("crediti");
  if (!root) return;

  var endpoint = root.getAttribute("data-endpoint") || "";
  var HASH = (root.getAttribute("data-hash") || "").toLowerCase();
  var INIZIO = parseInt(root.getAttribute("data-inizio"), 10) || 2024;
  var MINIMO = parseFloat(root.getAttribute("data-minimo")) || 20;
  var OGGI = new Date(), ANNO = OGGI.getFullYear();
  var MAX_MB = 5, MAX_TOT_MB = 15, MAX_SCHEDE = 20;
  var anteprima = !endpoint;
  var TABELLA = JSON.parse(document.getElementById("cr-tabella").textContent || "[]");
  var REGISTRO = JSON.parse(document.getElementById("cr-registro").textContent || "[]");
  var ALTRA = "__altra";

  var $ = function (sel, el) { return (el || root).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };
  var num = function (v) { return parseFloat(String(v).replace(",", ".")) || 0; };
  var fmt = function (x) { return (Math.round(x * 100) / 100).toString().replace(".", ","); };
  var anni = function () { var a = []; for (var y = INIZIO; y <= ANNO; y++) a.push(y); return a; };
  var unitaPlurale = { Ora: "ore", Evento: "eventi", Giorno: "giorni", Mese: "mesi", Anno: "anni", Documento: "documenti", Certificazione: "certificazioni" };

  var stato = { password: "", socio: null, anni: [], annoScelto: ANNO, tessera: "", cf: "" };

  /* ---------- chiamate al foglio ---------- */
  var chiama = function (dati, secondi) {
    var corpo = JSON.stringify(Object.assign({ tipo: "crediti", password: stato.password, tessera: stato.tessera, codice_fiscale: stato.cf, sito_web: "" }, dati));
    var scadenza = new Promise(function (res) { setTimeout(function () { res({ ok: false, errore: "Il servizio non risponde: riprova tra qualche minuto." }); }, secondi * 1000); });
    var invio = fetch(endpoint, { method: "POST", body: corpo })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, errore: "Connessione non riuscita: controlla la rete e riprova." }; });
    return Promise.race([invio, scadenza]);
  };

  /* ---------- 1. password ---------- */
  var impronta = function (pw) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("crypto"));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode("aiaig-crediti:" + pw)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  };
  var fPw = document.getElementById("cr-password"), fSocio = document.getElementById("cr-socio");
  var sbloccata = function (pw) {
    stato.password = pw;
    try { sessionStorage.setItem("aiaig-crediti", pw); } catch (e) { /* navigazione privata */ }
    fPw.hidden = true; fSocio.hidden = false;
    document.getElementById("cr-tessera").focus();
  };
  fPw.addEventListener("submit", function (e) {
    e.preventDefault();
    var pw = document.getElementById("cr-pw").value, err = document.getElementById("cr-pw-err");
    err.textContent = "";
    if (!pw) { err.textContent = "Scrivi la password."; return; }
    impronta(pw).then(function (h) {
      if (h === HASH) sbloccata(pw);
      else { err.textContent = "Password non valida."; document.getElementById("cr-pw").select(); }
    }).catch(function () { err.textContent = "Il browser non permette la verifica: apri la pagina con un indirizzo https."; });
  });
  try {
    var salvata = sessionStorage.getItem("aiaig-crediti");
    if (salvata) impronta(salvata).then(function (h) { if (h === HASH) sbloccata(salvata); }).catch(function () {});
  } catch (e) { /* niente */ }

  /* ---------- 2. chi sei ---------- */
  fSocio.addEventListener("submit", function (e) {
    e.preventDefault();
    var err = document.getElementById("cr-socio-err"), bot = $("button", fSocio);
    var t = document.getElementById("cr-tessera").value.trim(), cf = document.getElementById("cr-cf").value.trim().toUpperCase().replace(/\s/g, "");
    err.textContent = "";
    if (!/^\d{1,5}$/.test(t)) { err.textContent = "Scrivi il numero di tessera, solo cifre."; return; }
    if (!/^[A-Z0-9]{16}$/.test(cf)) { err.textContent = "Il codice fiscale ha 16 caratteri."; return; }
    stato.tessera = t; stato.cf = cf;
    if (anteprima) {
      var r = REGISTRO.filter(function (x) { return String(x[0]) === t; })[0];
      if (!r) { err.textContent = "Numero di tessera o codice fiscale non corretti."; return; }
      entra({ tessera: t, nome: r[1], cognome: r[2], livello: r[3] }, anni().map(function (y) { return { anno: y, minimo: MINIMO, dovuto: true, dichiarati: 0, convalidati: 0, attivita: [] }; }));
      return;
    }
    bot.disabled = true; bot.textContent = "Un momento…";
    chiama({ azione: "riepilogo" }, 25).then(function (r) {
      bot.disabled = false; bot.textContent = "Mostra i miei crediti";
      if (!r.ok) { err.textContent = r.errore || "Accesso non riuscito."; return; }
      entra(r.socio, r.anni);
    });
  });

  var entra = function (socio, elenco) {
    stato.socio = socio; stato.anni = elenco;
    fSocio.hidden = true;
    $("#cr-cruscotto").hidden = false; $("#cr-nuove").hidden = false;
    $("[data-anteprima]").hidden = !anteprima;
    $("[data-chi]").innerHTML = "";
    var b = document.createElement("strong"); b.textContent = socio.nome + " " + socio.cognome;
    $("[data-chi]").appendChild(b);
    $("[data-chi]").appendChild(document.createTextNode(", tessera n. " + socio.tessera + (socio.livello ? ", " + socio.livello : "")));
    disegnaAnni();
    if (!$$(".cr-scheda", $("[data-schede]")).length) aggiungiScheda();
    $("#cr-cruscotto h2").setAttribute("tabindex", "-1"); $("#cr-cruscotto h2").focus();
  };

  $("[data-esci]").addEventListener("click", function () {
    stato.socio = null; stato.tessera = ""; stato.cf = ""; stato.anni = [];
    $("#cr-cruscotto").hidden = true; $("#cr-nuove").hidden = true; $("#cr-esito").hidden = true;
    $("[data-schede]").innerHTML = "";
    document.getElementById("cr-cf").value = "";
    fSocio.hidden = false; document.getElementById("cr-tessera").focus();
  });

  /* ---------- 3. riepilogo per anno ---------- */
  var esito = function (a) {
    if (!a.dovuto) return { testo: "Non dovuto: non eri ancora iscritto", classe: "neutro" };
    if (a.convalidati >= a.minimo) return { testo: "Minimo raggiunto", classe: "ok" };
    if (a.dichiarati >= a.minimo) return { testo: "In verifica", classe: "attesa" };
    var manca = "Mancano " + fmt(a.minimo - a.dichiarati) + " crediti";
    return a.anno === ANNO ? { testo: manca + ", anno in corso", classe: "attesa" } : { testo: manca, classe: "no" };
  };
  var disegnaAnni = function () {
    var box = $("[data-anni]"); box.innerHTML = "";
    stato.anni.forEach(function (a) {
      var e = esito(a), btn = document.createElement("button");
      var verifica = Math.max(0, a.dichiarati - a.convalidati);
      btn.type = "button"; btn.className = "cr-anno"; btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", a.anno === stato.annoScelto ? "true" : "false");
      var pc = function (x) { return Math.min(100, x / a.minimo * 100).toFixed(1) + "%"; };
      btn.innerHTML = '<span class="cr-y"></span><span class="cr-bar" aria-hidden="true"><i class="c"></i><i class="v"></i></span>' +
        '<span class="cr-num"></span><span class="cr-esito"></span>';
      $(".cr-y", btn).textContent = a.anno;
      $(".cr-bar .c", btn).style.width = pc(a.convalidati);
      $(".cr-bar .v", btn).style.width = pc(Math.min(verifica, Math.max(0, a.minimo - a.convalidati)));
      $(".cr-num", btn).textContent = fmt(a.convalidati) + " di " + fmt(a.minimo) + " convalidati" + (verifica ? ", " + fmt(verifica) + " in verifica" : "");
      $(".cr-esito", btn).textContent = e.testo; $(".cr-esito", btn).className = "cr-esito " + e.classe;
      btn.addEventListener("click", function () { stato.annoScelto = a.anno; disegnaAnni(); });
      box.appendChild(btn);
    });
    disegnaDettaglio();
  };
  var disegnaDettaglio = function () {
    var a = stato.anni.filter(function (x) { return x.anno === stato.annoScelto; })[0], box = $("[data-dettaglio]");
    box.innerHTML = "";
    if (!a) return;
    var h = document.createElement("h3"); h.textContent = "Attività del " + a.anno; box.appendChild(h);
    if (!a.attivita.length) {
      var p = document.createElement("p"); p.className = "note"; p.textContent = "Nessuna attività dichiarata per il " + a.anno + ".";
      box.appendChild(p); return;
    }
    var wrap = document.createElement("div"); wrap.className = "cr-tab";
    var t = document.createElement("table");
    t.innerHTML = "<thead><tr><th scope='col'>Data</th><th scope='col'>Attività</th><th scope='col'>Titolo</th><th scope='col' class='n'>CF</th><th scope='col'>Stato</th></tr></thead><tbody></tbody>";
    a.attivita.forEach(function (x) {
      var tr = document.createElement("tr");
      [x.data, x.attivita, x.titolo].forEach(function (v) { var td = document.createElement("td"); td.textContent = v || ""; tr.appendChild(td); });
      var cf = document.createElement("td"); cf.className = "n";
      cf.textContent = x.stato === "Convalidato" && x.convalidati !== null && x.convalidati !== x.cf ? fmt(x.convalidati) + " di " + fmt(x.cf) : fmt(x.cf);
      tr.appendChild(cf);
      var st = document.createElement("td"), b = document.createElement("span");
      b.className = "cr-badge " + ({ "Convalidato": "ok", "Respinto": "no", "Integrazione richiesta": "attesa" }[x.stato] || "");
      b.textContent = x.stato; st.appendChild(b);
      if (x.nota) { var n = document.createElement("small"); n.textContent = x.nota; st.appendChild(n); }
      tr.appendChild(st);
      $("tbody", t).appendChild(tr);
    });
    wrap.appendChild(t); box.appendChild(wrap);
  };

  /* ---------- 4. schede delle nuove attività ---------- */
  var contatore = 0;
  var opzioniAttivita = function (sel) {
    var vuota = document.createElement("option"); vuota.value = ""; vuota.textContent = "Scegli…"; sel.appendChild(vuota);
    var gruppi = {};
    TABELLA.forEach(function (r, i) {
      var g = gruppi[r.natura];
      if (!g) { g = gruppi[r.natura] = document.createElement("optgroup"); g.label = r.natura; sel.appendChild(g); }
      var o = document.createElement("option"); o.value = String(i);
      o.textContent = r.attivita + " (" + r.cf + " CF per " + r.unita.toLowerCase() + ")";
      g.appendChild(o);
    });
    var og = document.createElement("optgroup"); og.label = "Altro";
    var o = document.createElement("option"); o.value = ALTRA; o.textContent = "Altra attività non in tabella"; og.appendChild(o);
    sel.appendChild(og);
  };
  var aggiungiScheda = function () {
    var schede = $("[data-schede]");
    if ($$(".cr-scheda", schede).length >= MAX_SCHEDE) { $("#cr-invio-err").textContent = "Puoi inviare al massimo " + MAX_SCHEDE + " attività alla volta."; return; }
    contatore++;
    var s = document.getElementById("cr-scheda").content.firstElementChild.cloneNode(true);
    var id = "cr" + contatore + "-";
    $$("[data-campo]", s).forEach(function (el) {
      var k = el.getAttribute("data-campo");
      if (el.type === "radio") { el.name = id + k; return; }
      el.id = id + k;
      var lab = $('[data-per="' + k + '"]', s); if (lab) lab.setAttribute("for", el.id);
    });
    opzioniAttivita($('[data-campo="attivita"]', s));
    var selAnno = $('[data-campo="anno"]', s);
    anni().slice().reverse().forEach(function (y) { var o = document.createElement("option"); o.value = y; o.textContent = y; selAnno.appendChild(o); });
    selAnno.value = String(stato.annoScelto || ANNO);
    $('[data-campo="data"]', s).max = $('[data-campo="data_fine"]', s).max = OGGI.toISOString().slice(0, 10);
    $("[data-togli]", s).addEventListener("click", function () {
      s.remove();
      if (!$$(".cr-scheda", schede).length) aggiungiScheda();
      numera(); totale();
    });
    s.addEventListener("click", function (e) {
      var u = e.target.closest("[data-usa]");
      if (u) { campo(s, "cf").value = u.getAttribute("data-usa"); errore(s, "cf", ""); aggiorna(s, null); campo(s, "cf").focus(); }
    });
    s.addEventListener("input", function (e) { aggiorna(s, e.target); });
    s.addEventListener("change", function (e) { aggiorna(s, e.target); });
    schede.appendChild(s);
    numera(); aggiorna(s, null);
    return s;
  };
  var numera = function () {
    var tutte = $$(".cr-scheda", $("[data-schede]"));
    tutte.forEach(function (s, i) { $("[data-n]", s).textContent = i + 1; $("[data-togli]", s).hidden = tutte.length === 1; });
    $("[data-invia]").textContent = tutte.length > 1 ? "Invia le " + tutte.length + " attività" : "Invia l'attività";
  };
  var campo = function (s, k) { return $('[data-campo="' + k + '"]', s); };
  var errore = function (s, k, msg) { var b = $('[data-err="' + k + '"]', s); if (b) b.textContent = msg || ""; };
  var riga = function (s) { var v = campo(s, "attivita").value; return v === "" || v === ALTRA ? null : TABELLA[parseInt(v, 10)]; };

  var aggiorna = function (s, el) {
    if (el && el.getAttribute("data-campo")) errore(s, el.getAttribute("data-campo"), "");
    var r = riga(s), altra = campo(s, "attivita").value === ALTRA;
    $("[data-altra]", s).hidden = !altra;
    campo(s, "unita").hidden = !altra;
    var unita = r ? r.unita : (altra ? campo(s, "unita").value : "");
    $("[data-unita]", s).textContent = r ? (unitaPlurale[unita] || unita.toLowerCase()) : "";
    // anno proposto dalla data
    if (el && (el === campo(s, "data") || el === campo(s, "data_fine"))) {
      var d = campo(s, "data_fine").value || campo(s, "data").value, y = parseInt(d.slice(0, 4), 10);
      if (y >= INIZIO && y <= ANNO) campo(s, "anno").value = String(y);
    }
    // calcolo dalla tabella: solo un aiuto, i crediti li scrive il socio
    var out = $("[data-calcolo]", s);
    var q = num(campo(s, "quantita").value), cf = num(campo(s, "cf").value);
    var chiave = [campo(s, "attivita").value, q, cf].join("|");
    if (out.getAttribute("data-chiave") === chiave) chiave = null;      // niente da ridisegnare (il pulsante resta cliccabile)
    else { out.setAttribute("data-chiave", chiave); out.innerHTML = ""; }
    if (chiave === null) { /* invariato */ }
    else if (r) {
      var perUnita = num(r.cf), calc = perUnita * q;
      var testo = "Dalla tabella: " + r.cf + " CF per " + r.unita.toLowerCase() + (q ? ", per " + fmt(q) + " " + (unitaPlurale[r.unita] || "") + " fanno " + fmt(calc) + " CF" : "") +
        (r.max && r.max !== "—" ? ". Massimo nel triennio: " + r.max + " CF." : ".");
      out.appendChild(document.createTextNode(testo + " "));
      if (q && calc !== cf && calc <= 60) {
        var b = document.createElement("button"); b.type = "button"; b.className = "cr-usa"; b.textContent = "Usa " + fmt(calc);
        b.setAttribute("data-usa", calc);
        out.appendChild(b);
      }
      if (q && cf > calc + 0.001) {
        var w = document.createElement("span"); w.className = "cr-nota";
        w.textContent = " Hai indicato più crediti di quelli previsti dalla tabella: spiega il motivo nelle note.";
        out.appendChild(w);
      }
    } else if (altra) {
      out.textContent = "Attività non in tabella: indica i crediti che chiedi; li valuta la segreteria.";
    }
    // prova
    var prova = $('[data-campo="prova"]:checked', s);
    $$("[data-prova]", s).forEach(function (b) { b.hidden = !prova || prova.value !== b.getAttribute("data-prova"); });
    if (el && el === campo(s, "file")) controllaFile(s);
    totale();
  };
  var controllaFile = function (s) {
    var f = campo(s, "file").files[0];
    errore(s, "file", "");
    if (!f) return true;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { errore(s, "file", "Il file deve essere un PDF."); return false; }
    if (f.size > MAX_MB * 1048576) { errore(s, "file", "Il PDF supera " + MAX_MB + " MB: comprimilo o dividilo."); return false; }
    return true;
  };
  var totale = function () {
    var per = {}, n = 0;
    $$(".cr-scheda", $("[data-schede]")).forEach(function (s) {
      var cf = num(campo(s, "cf").value); if (!cf) return;
      var y = campo(s, "anno").value; per[y] = (per[y] || 0) + cf; n++;
    });
    var parti = Object.keys(per).sort().map(function (y) { return fmt(per[y]) + " CF per il " + y; });
    $("[data-totale]").textContent = parti.length ? "In questo invio: " + parti.join(", ") + "." : "";
  };

  $("[data-aggiungi]").addEventListener("click", function () {
    var s = aggiungiScheda();
    if (s) campo(s, "attivita").focus();
  });

  /* ---------- controlli e invio ---------- */
  var controlla = function () {
    var primo = null, segna = function (s, k, msg) { errore(s, k, msg); primo = primo || campo(s, k) || $('[data-campo="' + k + '"]', s); };
    var schede = $$(".cr-scheda", $("[data-schede]")), totMB = 0;
    schede.forEach(function (s) {
      $$(".err", s).forEach(function (b) { b.textContent = ""; });
      var obbl = { attivita: "Scegli il tipo di attività.", titolo: "Scrivi il titolo o una breve descrizione.", ente: "Indica l'ente o l'organizzatore.", data: "Indica la data.", quantita: "Indica la quantità.", cf: "Indica i crediti che chiedi." };
      Object.keys(obbl).forEach(function (k) { if (!String(campo(s, k).value).trim()) segna(s, k, obbl[k]); });
      if (campo(s, "attivita").value === ALTRA && !campo(s, "altra").value.trim()) segna(s, "altra", "Descrivi il tipo di attività.");
      var d = campo(s, "data").value, df = campo(s, "data_fine").value, oggi = OGGI.toISOString().slice(0, 10);
      if (d && d > oggi) segna(s, "data", "La data non può essere nel futuro.");
      if (df && d && df < d) segna(s, "data_fine", "La data di fine viene prima di quella di inizio.");
      if (df && df > oggi) segna(s, "data_fine", "La data non può essere nel futuro.");
      var q = campo(s, "quantita").value; if (q && !(num(q) > 0)) segna(s, "quantita", "La quantità deve essere maggiore di zero.");
      var cf = campo(s, "cf").value; if (cf && !(num(cf) > 0 && num(cf) <= 60)) segna(s, "cf", "Indica un valore tra 0,25 e 60.");
      var l = campo(s, "link").value.trim(); if (l && !/^https?:\/\/\S+\.\S+/.test(l)) segna(s, "link", "L'indirizzo deve iniziare con https://");
      var prova = $('[data-campo="prova"]:checked', s);
      if (!prova) segna(s, "prova", "Allega l'attestato oppure autocertifica l'attività.");
      else if (prova.value === "attestato") {
        var f = campo(s, "file").files[0];
        if (!f) segna(s, "file", "Scegli il PDF dell'attestato.");
        else if (!controllaFile(s)) primo = primo || campo(s, "file");
        else totMB += f.size / 1048576;
      }
    });
    var dich = document.getElementById("cr-dichiaro"), de = document.getElementById("cr-dichiaro-err");
    de.textContent = dich.checked ? "" : "Serve la dichiarazione per inviare.";
    if (!dich.checked) primo = primo || dich;
    var ie = document.getElementById("cr-invio-err"); ie.textContent = "";
    if (totMB > MAX_TOT_MB) { ie.textContent = "Gli attestati superano " + MAX_TOT_MB + " MB in tutto: invia le attività in due volte."; primo = primo || ie; }
    if (primo) { primo.focus(); if (primo.scrollIntoView) primo.scrollIntoView({ block: "center" }); }
    return !primo;
  };

  var leggiPdf = function (f) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () {
        var b = new Uint8Array(r.result);
        if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== "%PDF") { rej(new Error("Il file " + f.name + " non è un PDF valido.")); return; }
        var s = "", passo = 0x8000;
        for (var i = 0; i < b.length; i += passo) s += String.fromCharCode.apply(null, b.subarray(i, i + passo));
        res({ nome: f.name, dati: btoa(s) });
      };
      r.onerror = function () { rej(new Error("Non riesco a leggere il file " + f.name + ".")); };
      r.readAsArrayBuffer(f);
    });
  };

  var raccogli = function () {
    return Promise.all($$(".cr-scheda", $("[data-schede]")).map(function (s) {
      var r = riga(s), altra = campo(s, "attivita").value === ALTRA, prova = $('[data-campo="prova"]:checked', s).value;
      var q = num(campo(s, "quantita").value);
      var a = {
        anno: parseInt(campo(s, "anno").value, 10),
        attivita: altra ? "Altra: " + campo(s, "altra").value.trim() : r.attivita,
        natura: altra ? campo(s, "natura").value : r.natura,
        unita: altra ? campo(s, "unita").value : r.unita,
        titolo: campo(s, "titolo").value.trim(), ente: campo(s, "ente").value.trim(), link: campo(s, "link").value.trim(),
        data: campo(s, "data").value, data_fine: campo(s, "data_fine").value,
        quantita: q, cf: num(campo(s, "cf").value), cf_tabella: r ? Math.round(num(r.cf) * q * 100) / 100 : "",
        prova: prova, note: campo(s, "note").value.trim()
      };
      if (prova !== "attestato") return a;
      return leggiPdf(campo(s, "file").files[0]).then(function (f) { a.file = f; return a; });
    }));
  };

  var fNuove = document.getElementById("cr-nuove");
  fNuove.addEventListener("change", function (e) { if (e.target.id === "cr-dichiaro") document.getElementById("cr-dichiaro-err").textContent = ""; });
  fNuove.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!controlla()) return;
    var bot = $("[data-invia]"), testo = bot.textContent, ie = document.getElementById("cr-invio-err");
    bot.disabled = true; bot.textContent = "Invio in corso…";
    var fine = function () { bot.disabled = false; bot.textContent = testo; };
    raccogli().then(function (lista) {
      if (anteprima) return { ok: true, codice: "ANTEPRIMA", salvate: lista.length, anni: simula(lista) };
      return chiama({ azione: "invia", dichiarazione: true, attivita: lista }, 120);
    }).then(function (r) {
      fine();
      if (!r.ok) { ie.textContent = r.errore || "Invio non riuscito: riprova."; return; }
      stato.anni = r.anni; disegnaAnni();
      $("[data-schede]").innerHTML = ""; document.getElementById("cr-dichiaro").checked = false;
      aggiungiScheda();
      var es = document.getElementById("cr-esito");
      $("[data-esito-testo]", es).textContent = (r.salvate === 1 ? "Abbiamo ricevuto 1 attività" : "Abbiamo ricevuto " + r.salvate + " attività") +
        (anteprima ? (r.salvate === 1 ? " (anteprima: non è stata salvata)." : " (anteprima: non sono state salvate).") : ".");
      $("[data-esito-codice]", es).textContent = r.codice;
      es.hidden = false; es.focus();
    }).catch(function (err) { fine(); ie.textContent = err.message || "Invio non riuscito: riprova."; });
  });

  /* In anteprima le attività restano solo nella pagina, «Da verificare». */
  var simula = function (lista) {
    lista.forEach(function (a) {
      var y = stato.anni.filter(function (x) { return x.anno === a.anno; })[0];
      if (!y) return;
      y.dichiarati += a.cf;
      y.attivita.push({ codice: "ANTEPRIMA", data: a.data.split("-").reverse().join("/"), attivita: a.attivita, titolo: a.titolo, cf: a.cf, convalidati: null, stato: "Da verificare", prova: a.prova });
    });
    return stato.anni;
  };
})();
