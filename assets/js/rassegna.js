/* AIAIG · Rassegna: filtro per tema (senza JavaScript si vedono tutti gli articoli) */
(function () {
  "use strict";
  var gruppo = document.getElementById("rs-temi"), elenco = document.getElementById("rs-elenco");
  if (!gruppo || !elenco) return;
  var voci = [].slice.call(elenco.children), conta = document.getElementById("rs-conta"), vuoto = document.getElementById("rs-vuoto");
  var btns = [].slice.call(gruppo.querySelectorAll("button"));
  function filtra(tema) {
    var n = 0;
    voci.forEach(function (li) {
      var ok = !tema || (" " + li.getAttribute("data-temi") + " ").indexOf(" " + tema + " ") > -1;
      li.hidden = !ok; if (ok) n++;
    });
    if (conta) conta.textContent = n === 1 ? "1 articolo" : n + " articoli";
    if (vuoto) vuoto.hidden = n > 0;
  }
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      filtra(b.getAttribute("data-tema"));
    });
  });
})();
