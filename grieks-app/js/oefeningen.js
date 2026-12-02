/* De oefenvormen. Stap 2: kaartjes (Griekse vorm → kies uit vier betekenissen).
   Antwoorden worden vergeleken op id, nooit op tekst. */
(function () {
  "use strict";

  const SOORT = { zn: "zelfstandig naamwoord", ww: "werkwoord", bn: "bijvoeglijk naamwoord" };
  const GESLACHT = { m: "mannelijk", v: "vrouwelijk", o: "onzijdig" };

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
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kinderen.flat(Infinity)) if (k != null && k !== false) e.append(k);
    return e;
  }

  /* Woordenlijstvorm zoals op school: zelfstandig naamwoord met genitief en lidwoord. */
  function lemma(w) {
    return w.genitief ? w.grieks + ", " + w.genitief : w.grieks;
  }
  function grammatica(w) {
    const delen = [];
    if (SOORT[w.soort]) delen.push(SOORT[w.soort]);
    if (w.geslacht) delen.push(GESLACHT[w.geslacht]);
    if (w.declinatie) delen.push(w.declinatie + "e declinatie");
    return delen.join(" · ");
  }

  /* Drie afleiders: liefst dezelfde woordsoort, altijd een andere betekenis. */
  function afleiders(woord, alle) {
    const anders = alle.filter((w) => w.id !== woord.id && w.nl !== woord.nl);
    const zelfde = schud(anders.filter((w) => w.soort === woord.soort));
    const rest = schud(anders.filter((w) => w.soort !== woord.soort));
    return zelfde.concat(rest).slice(0, 3);
  }

  /* Toon een kaartje in `doel`. Roept klaar(goed) aan zodra de leerling verder tikt. */
  function kaartje(doel, woord, alle, klaar, opties0) {
    const telt = !opties0 || opties0.telt !== false;
    const opties = schud([woord].concat(afleiders(woord, alle)));
    const knoppen = [];
    const feedback = el("div", { "aria-live": "polite" });
    const verder = el("button", { class: "knop primair groot breed verder", hidden: true }, "Verder");

    function kies(gekozen, knop) {
      const goed = gekozen.id === woord.id;
      knoppen.forEach((k) => {
        k.disabled = true;
        if (k.dataset.id === woord.id) k.classList.add("goed");
      });
      if (!goed) knop.classList.add("fout");
      feedback.replaceChildren(el("div", { class: "feedback" },
        el("div", { class: "kop" },
          el("span", { class: "pill " + (goed ? "pos" : "neg") }, goed ? "Goed" : "Niet goed"),
          goed || !telt ? null : el("span", { class: "muted" }, "Dit woord komt morgen terug.")),
        el("p", { class: "lemma", lang: "grc" }, lemma(woord)),
        el("p", { class: "bet" }, woord.nl),
        grammatica(woord) ? el("p", { class: "gram" }, grammatica(woord)) : null));
      verder.hidden = false;
      verder.focus({ preventScroll: true });
      verder.scrollIntoView({ block: "nearest", behavior: "smooth" });
      verder.onclick = () => klaar(goed);
    }

    for (const o of opties) {
      const k = el("button", { class: "optie", "data-id": o.id }, o.nl);
      k.addEventListener("click", () => kies(o, k));
      knoppen.push(k);
    }

    doel.replaceChildren(
      el("section", { class: "panel vraagkaart" },
        el("p", { class: "vraag-label" }, "Wat betekent dit woord?"),
        el("p", { class: "vraag-grieks", lang: "grc" }, woord.grieks),
        SOORT[woord.soort] ? el("p", { class: "vraag-soort" }, SOORT[woord.soort]) : null,
        el("div", { class: "opties" }, knoppen),
        feedback,
        verder)
    );
  }

  window.Oefeningen = { kaartje, schud, el, lemma, grammatica };
})();
