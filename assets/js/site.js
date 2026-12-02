/* AIAIG · script del sito: menu, registro, pubblicazioni, profili */
(function () {
  "use strict";

  /* Menu per schermi piccoli */
  var top = document.getElementById("top");
  if (top) {
    var mb = top.querySelector(".menu-btn");
    mb.addEventListener("click", function () {
      var open = top.classList.toggle("open");
      mb.setAttribute("aria-expanded", open);
      mb.textContent = open ? "Chiudi" : "Menu";
    });
  }

  /* Registro soci: ricerca per nome, cognome o numero e filtro per livello */
  var reg = document.getElementById("registro");
  if (reg && window.REGISTRO) {
    var q = document.getElementById("reg-q"), lv = document.getElementById("reg-lv");
    var body = reg.querySelector("tbody"), count = document.getElementById("reg-count");
    var norm = function (s) { return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
    var render = function () {
      var term = norm(q.value.trim()), level = lv.value, n = 0;
      body.innerHTML = "";
      REGISTRO.forEach(function (row) {
        var hay = norm(row.join(" "));
        if (term && hay.indexOf(term) < 0) return;
        if (level && row[3] !== level) return;
        var tr = document.createElement("tr");
        [row[0], row[1] + " " + row[2], row[3] || "In attesa di inquadramento"].forEach(function (v, j) {
          var td = document.createElement("td");
          var link = j === 1 && window.PROFILI && PROFILI[row[0]];
          if (link) { var a = document.createElement("a"); a.href = link; a.textContent = v; td.appendChild(a); }
          else td.textContent = v;
          if (j === 0) td.className = "n";
          tr.appendChild(td);
        });
        body.appendChild(tr); n++;
      });
      /* Il numero compare solo con una ricerca o un filtro attivi: il totale dei soci non si mostra */
      count.textContent = (term || level) ? (n === 1 ? "1 socio trovato" : n + " soci trovati") : "";
      if (!n) body.innerHTML = '<tr><td colspan="3" class="empty">Nessun socio corrisponde alla ricerca. Controlla il nome o scrivi allo Sportello del cittadino.</td></tr>';
    };
    q.addEventListener("input", render); lv.addEventListener("change", render);
    var hash = decodeURIComponent((location.search.match(/[?&]q=([^&]*)/) || [])[1] || "");
    if (hash) q.value = hash;
    render();
  }

  /* Pubblicazioni: filtro per tipo */
  var pubs = document.getElementById("pubs");
  if (pubs) {
    var btns = document.querySelectorAll("[data-filtro]"), items = pubs.querySelectorAll("[data-tipo]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-filtro");
        btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        items.forEach(function (it) { it.hidden = v && it.getAttribute("data-tipo") !== v; });
      });
    });
  }

  /* Elenco dei profili: filtri per competenza, area, lingua, livello e disponibilità */
  var dir = document.getElementById("dir");
  if (dir) {
    var sels = document.querySelectorAll(".filters select"), cards = dir.querySelectorAll(":scope > li");
    var dcount = document.getElementById("dir-count"), dempty = document.getElementById("dir-empty");
    var apply = function () {
      var n = 0;
      cards.forEach(function (li) {
        var ok = true;
        sels.forEach(function (sel) {
          if (!sel.value) return;
          var vals = (li.getAttribute("data-" + sel.getAttribute("data-key")) || "").split("|");
          if (vals.indexOf(sel.value) < 0) ok = false;
        });
        li.hidden = !ok; if (ok) n++;
      });
      dcount.textContent = n === 1 ? "1 profilo" : n + " profili";
      dempty.hidden = n > 0;
    };
    sels.forEach(function (sel) { sel.addEventListener("change", apply); });
    apply();
  }

  /* Email dei soci: l'indirizzo è ricomposto qui per ridurre lo spam */
  document.querySelectorAll("a.email[data-u]").forEach(function (a) {
    var addr = a.getAttribute("data-u") + "@" + a.getAttribute("data-d");
    a.href = "mailto:" + addr;
    a.title = addr;
  });
})();
