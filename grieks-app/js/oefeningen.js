/* De oefenvormen. Stap 2: kaartjes (Griekse vorm → kies uit vier betekenissen).
   Antwoorden worden vergeleken op id, nooit op tekst. */
(function () {
  "use strict";

  function schud(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function el(tag, attrs, ...kinderen) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const k of kinderen.flat()) if (k != null) e.append(k);
    return e;
  }

  /* Kies drie afleiders: liefst dezelfde woordsoort, altijd een andere betekenis. */
  function afleiders(woord, alle) {
    const anders = alle.filter((w) => w.id !== woord.id && w.nl !== woord.nl);
    const zelfde = schud(anders.filter((w) => w.soort === woord.soort));
    const rest = schud(anders.filter((w) => w.soort !== woord.soort));
    return zelfde.concat(rest).slice(0, 3);
  }

  /* Toon een kaartje in `doel`. Roept klaar(goed) aan zodra de leerling verder tikt. */
  function kaartje(doel, woord, alle, klaar) {
    const opties = schud([woord].concat(afleiders(woord, alle)));
    const knoppen = [];
    const feedback = el("div");
    const verder = el("button", { class: "knop", hidden: "" }, "Verder");

    function kies(gekozen, knop) {
      const goed = gekozen.id === woord.id;
      knoppen.forEach((k) => {
        k.disabled = true;
        if (k.dataset.id === woord.id) k.classList.add("goed");
      });
      if (!goed) knop.classList.add("fout");
      feedback.className = "feedback " + (goed ? "goed" : "fout");
      feedback.replaceChildren(
        el("b", {}, goed ? "Goed!" : "Niet goed."),
        el("p", {}, el("span", { class: "gr" }, woord.grieks), " betekent ", el("strong", {}, woord.nl), ".")
      );
      verder.hidden = false;
      verder.focus();
      verder.onclick = () => klaar(goed);
    }

    for (const o of opties) {
      const k = el("button", { class: "optie", "data-id": o.id }, o.nl);
      k.addEventListener("click", () => kies(o, k));
      knoppen.push(k);
    }

    doel.replaceChildren(
      el("p", { class: "vraag-label" }, "Wat betekent dit woord?"),
      el("div", { class: "kaart vraag-grieks", lang: "grc" }, woord.grieks),
      el("div", { class: "opties" }, knoppen),
      feedback,
      verder
    );
  }

  window.Oefeningen = { kaartje, schud, el };
})();
