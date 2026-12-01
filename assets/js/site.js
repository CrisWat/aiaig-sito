/* AIAIG · script del sito: menu, mappa, mosaico, registro, pubblicazioni */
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

  /* Mappa della home: rotte da Roma verso alcune città di interesse,
     scelte a caso a ogni apertura tra quelle di _data/citta.json. */
  var map = document.getElementById("map");
  if (map && window.MAPPA) {
    var W = MAPPA.W, H = MAPPA.H, pr = MAPPA.proiezione, ns = "http://www.w3.org/2000/svg";
    var arcs = map.querySelector("#arcs");
    /* Proiezione Natural Earth, la stessa della mappa a punti (_data/mappa.json) */
    var proietta = function (c) {
      var l = c.lon * Math.PI / 180, f = c.lat * Math.PI / 180, f2 = f * f, f4 = f2 * f2;
      return [pr.x0 + pr.k * l * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4))),
              pr.y0 - pr.k * f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)))];
    };
    var place = function (el, p) { el.style.left = (p[0] / W * 100) + "%"; el.style.top = (p[1] / H * 100) + "%"; };
    var r = proietta(MAPPA.origine);
    place(map.querySelector(".spot.home"), r);
    /* Ordine casuale; si scartano le città troppo vicine a una già scelta, perché i punti non si sovrappongano */
    var pool = MAPPA.citta.slice(), scelte = [];
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    pool.forEach(function (c) {
      if (scelte.length >= MAPPA.quante) return;
      var p = proietta(c);
      if (scelte.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 36; })) return;
      scelte.push(p);
    });
    scelte.forEach(function (p, i) {
      /* Curva verso nord, con un'ampiezza proporzionale alla distanza */
      var dx = p[0] - r[0], dy = p[1] - r[1], len = Math.hypot(dx, dy) || 1, nx = dy / len, ny = -dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      var cx = (r[0] + p[0]) / 2 + nx * len * .32, cy = (r[1] + p[1]) / 2 + ny * len * .32;
      var path = document.createElementNS(ns, "path");
      path.setAttribute("d", "M" + r[0] + " " + r[1] + "Q" + cx + " " + cy + " " + p[0] + " " + p[1]);
      path.setAttribute("class", "arc");
      arcs.appendChild(path);
      path.style.setProperty("--len", path.getTotalLength());
      path.style.setProperty("--dl", (0.65 + i * .35) + "s");
      var s = document.createElement("span");
      s.className = "spot"; s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--pd", ((i + 1) * .5) + "s");
      s.style.setProperty("--c", i % 2 ? "#79af44" : "#c41520");
      place(s, p);
      map.appendChild(s);
    });
    requestAnimationFrame(function () { map.classList.add("go"); });
  }

  /* Mosaico tricolore: si compone quando entra in vista */
  var f = document.getElementById("field");
  if (f) {
    var tiles = [], holes = [3, 8, 15, 20, 26, 33];
    for (var i = 0; i < 36; i++) {
      var col = i % 6, t = document.createElement("div");
      t.className = "tile " + (holes.indexOf(i) > -1 ? "gap" : (col < 2 ? "v" : col < 4 ? "b" : "r"));
      t.style.setProperty("--o", (0.4 + ((i * 37) % 55) / 100).toFixed(2));
      f.appendChild(t); tiles.push(t);
    }
    var last = tiles[21]; last.className = "tile b last"; last.style.setProperty("--o", 1);
    var assemble = function () {
      var o = tiles.filter(function (t) { return t !== last; }).sort(function () { return Math.random() - .5; });
      o.forEach(function (t, k) { setTimeout(function () { t.classList.add("in"); }, k * 28); });
      setTimeout(function () { last.classList.add("in"); }, o.length * 28 + 450);
    };
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { assemble(); io.disconnect(); } }, { threshold: .4 });
      io.observe(f);
    } else assemble();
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
      count.textContent = n === 1 ? "1 socio trovato" : n + " soci trovati";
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
