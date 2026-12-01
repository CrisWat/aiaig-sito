/* AIAIG · Sala situazione (/pubblicazioni/sala-situazione/)
   Le pubblicazioni sulla mappa, raggruppate per area, tipo, tema o anno.
   Dati: _data/pubblicazioni.json (codice, aree, luoghi con coordinate, temi),
   _data/tipi.json (nomi e colori dei tipi), _data/mappa.json (mappa e proiezione). */
(function () {
  "use strict";
  var sala = document.getElementById("sala"), dati = document.getElementById("sala-dati");
  if (!sala || !dati) return;

  var D = JSON.parse(dati.textContent), W = D.W, pr = D.proiezione, TIPI = D.tipi;
  var PUB = D.pubblicazioni.map(function (x) {
    var p = x.p;
    p.slug = x.slug; p.aree = p.aree || []; p.luoghi = p.luoghi || []; p.temi = p.temi || [];
    return p;
  });
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var tipo = function (p) { return TIPI[p.tipo] || { label: p.tipo, c_scuro: "#c9d3e6" }; };
  var conta = function (n, uno, molti) { return n + " " + (n === 1 ? uno : molti); };
  var GLOBALE = "*"; /* valore di "luogo" per i temi trasversali */
  var stato = { livello: "area", tipo: "", luogo: "" };

  /* Proiezione Natural Earth, la stessa della mappa a punti */
  var proietta = function (lat, lon) {
    var l = lon * Math.PI / 180, f = lat * Math.PI / 180, f2 = f * f, f4 = f2 * f2;
    return [pr.x0 + pr.k * l * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4))),
            pr.y0 - pr.k * f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)))];
  };

  /* Luoghi: uno per nome. L'etichetta va dal lato opposto al luogo più vicino, se è vicino */
  var LUOGHI = [], perNome = {};
  PUB.forEach(function (p) {
    p.luoghi.forEach(function (l) {
      if (perNome[l.nome] || l.lat == null || l.lon == null) return;
      perNome[l.nome] = { nome: l.nome, xy: proietta(l.lat, l.lon) };
      LUOGHI.push(perNome[l.nome]);
    });
  });
  LUOGHI.forEach(function (L) {
    var vicino = null, dmin = Infinity;
    LUOGHI.forEach(function (M) {
      if (M === L) return;
      var d = Math.hypot(M.xy[0] - L.xy[0], M.xy[1] - L.xy[1]);
      if (d < dmin) { dmin = d; vicino = M; }
    });
    L.sinistra = L.xy[0] / W > 0.85 || !!(vicino && dmin < 90 && vicino.xy[0] > L.xy[0]);
  });

  /* Segnaposto sulla mappa */
  var mappa = $("sala-mappa");
  LUOGHI.forEach(function (L) {
    var pos = "left:" + (L.xy[0] / W * 100) + "%;top:" + (L.xy[1] / D.H * 100) + "%";
    L.anello = document.createElement("span");
    L.anello.className = "sala-anello"; L.anello.setAttribute("aria-hidden", "true"); L.anello.style.cssText = pos;
    L.bottone = document.createElement("button");
    L.bottone.type = "button"; L.bottone.className = "sala-mk"; L.bottone.style.cssText = pos;
    L.bottone.addEventListener("click", function () { stato.luogo = stato.luogo === L.nome ? "" : L.nome; disegna(); });
    var eti = document.createElement("span");
    eti.className = "sala-eti" + (L.sinistra ? " sx" : ""); eti.setAttribute("aria-hidden", "true"); eti.style.cssText = pos;
    eti.textContent = L.nome;
    L.eti = eti;
    mappa.appendChild(L.anello); mappa.appendChild(L.bottone); mappa.appendChild(eti);
  });

  /* Numeri in testa: fissi, non cambiano con i filtri */
  var temi = {}, anni = [];
  PUB.forEach(function (p) {
    p.temi.forEach(function (t) { temi[t] = 1; });
    if (p.anno && anni.indexOf(p.anno) < 0) anni.push(p.anno);
  });
  anni.sort();
  var periodo = !anni.length ? "—" : anni.length === 1 ? anni[0] : anni[0] + "–" + anni[anni.length - 1].slice(2);
  $("sala-kpi").innerHTML = [[PUB.length, "Prodotti"], [LUOGHI.length, "Luoghi"], [Object.keys(temi).length, "Temi"], [periodo, "Periodo noto"]]
    .map(function (k) { return "<div><dt>" + k[1] + "</dt><dd>" + esc(k[0]) + "</dd></div>"; }).join("");

  /* Filtro per tipo */
  var boxTipi = $("sala-tipi");
  Object.keys(TIPI).forEach(function (k) {
    var n = PUB.filter(function (p) { return p.tipo === k; }).length;
    if (!n) return;
    var b = document.createElement("button");
    b.type = "button"; b.setAttribute("data-tipo", k); b.setAttribute("aria-pressed", "false");
    b.style.setProperty("--c", TIPI[k].c_scuro);
    b.innerHTML = "<i></i><span>" + esc(TIPI[k].label) + "</span><b>" + n + "</b>";
    b.addEventListener("click", function () { stato.tipo = stato.tipo === k ? "" : k; disegna(); });
    boxTipi.appendChild(b);
  });

  /* Livello di raggruppamento, temi trasversali, azzera */
  sala.querySelectorAll("[data-livello]").forEach(function (b) {
    b.addEventListener("click", function () { stato.livello = b.getAttribute("data-livello"); disegna(); });
  });
  $("sala-glob").addEventListener("click", function () { stato.luogo = stato.luogo === GLOBALE ? "" : GLOBALE; disegna(); });
  $("sala-azzera").addEventListener("click", function () { stato.tipo = ""; stato.luogo = ""; disegna(); });

  var chiavi = function (p) {
    if (stato.livello === "area") return p.aree.length ? p.aree : ["Temi trasversali"];
    if (stato.livello === "tipo") return [tipo(p).label];
    if (stato.livello === "tema") return p.temi.length ? p.temi : ["Senza tema"];
    return [p.anno || "Senza data"];
  };
  var link = function (p) { return p.url || (D.elenco + "#" + p.slug); };

  function disegna() {
    var perTipo = PUB.filter(function (p) { return !stato.tipo || p.tipo === stato.tipo; });
    var inSel = function (p) {
      if (!stato.luogo) return true;
      if (stato.luogo === GLOBALE) return p.luoghi.length === 0;
      return p.luoghi.some(function (l) { return l.nome === stato.luogo; });
    };
    var vis = perTipo.filter(inSel);

    sala.querySelectorAll("[data-livello]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-livello") === stato.livello)); });
    boxTipi.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tipo") === stato.tipo)); });

    LUOGHI.forEach(function (L) {
      var n = perTipo.filter(function (p) { return p.luoghi.some(function (l) { return l.nome === L.nome; }); }).length;
      L.bottone.textContent = n;
      L.bottone.setAttribute("aria-label", L.nome + ": " + conta(n, "prodotto", "prodotti"));
      L.bottone.setAttribute("aria-pressed", String(stato.luogo === L.nome));
      L.bottone.classList.toggle("vuoto", !n);
      L.anello.classList.toggle("vuoto", !n);
      L.eti.classList.toggle("on", stato.luogo === L.nome); /* sul telefono si vede solo l'etichetta del luogo scelto */
    });

    var glob = $("sala-glob");
    glob.setAttribute("aria-pressed", String(stato.luogo === GLOBALE));
    $("sala-glob-n").textContent = conta(perTipo.filter(function (p) { return !p.luoghi.length; }).length, "prodotto", "prodotti");

    var titolo = !stato.luogo ? "Tutti i prodotti" : stato.luogo === GLOBALE ? "Temi trasversali" : stato.luogo;
    $("sala-titolo").textContent = titolo;
    $("sala-sel").textContent = "SELEZIONE: " + titolo.toUpperCase();
    $("sala-n").textContent = "Fascicolo · " + conta(vis.length, "prodotto", "prodotti") + (stato.tipo ? " · " + TIPI[stato.tipo].label : "");
    $("sala-azzera").hidden = !(stato.luogo || stato.tipo);

    /* Cronologia: in ordine di anno, poi i prodotti senza data */
    var colonne = anni.concat(PUB.some(function (p) { return !p.anno; }) ? [""] : []);
    $("sala-anni").innerHTML = colonne.map(function (a) {
      var lista = PUB.filter(function (p) { return (p.anno || "") === a; });
      return "<div><strong>" + (a || "Senza data") + "</strong><span class=\"sr-only\">" + conta(lista.length, "prodotto", "prodotti") + "</span><div class=\"q\" aria-hidden=\"true\">" +
        lista.map(function (p) {
          return "<span title=\"" + esc(p.titolo) + "\" style=\"background:" + tipo(p).c_scuro + ";opacity:" + (vis.indexOf(p) >= 0 ? 1 : 0.2) + "\"></span>";
        }).join("") + "</div></div>";
    }).join("");

    /* Fascicolo: prodotti raggruppati per il livello scelto */
    var gruppi = {};
    vis.forEach(function (p) { chiavi(p).forEach(function (k) { (gruppi[k] = gruppi[k] || []).push(p); }); });
    var nomi = Object.keys(gruppi);
    if (stato.livello === "anno") nomi.sort(function (a, b) { return a === "Senza data" ? 1 : b === "Senza data" ? -1 : b.localeCompare(a); });
    else nomi.sort(function (a, b) { return gruppi[b].length - gruppi[a].length || a.localeCompare(b, "it"); });
    $("sala-lista").innerHTML = !vis.length ? "<p class=\"sala-vuoto\">Nessun prodotto con questi filtri.</p>" : nomi.map(function (k) {
      return "<h3 class=\"sala-gr\"><span>" + esc(k) + "</span><span>" + gruppi[k].length + "</span></h3>" +
        gruppi[k].map(function (p) {
          return "<a class=\"sala-voce\" href=\"" + esc(link(p)) + "\"" + (p.url ? " target=\"_blank\" rel=\"noopener\"" : "") + " style=\"--c:" + tipo(p).c_scuro + "\">" +
            "<span class=\"m\"><i></i>" + esc([p.codice, p.anno].filter(Boolean).join(" · ")) + "</span>" +
            "<span class=\"t\">" + esc(p.titolo) + "</span>" +
            (p.temi.length ? "<span class=\"s\">" + esc(p.temi.join(" · ")) + "</span>" : "") +
            (p.url ? "<span class=\"sr-only\"> (si apre in una nuova scheda)</span>" : "") + "</a>";
        }).join("");
    }).join("");
  }

  disegna();
})();
