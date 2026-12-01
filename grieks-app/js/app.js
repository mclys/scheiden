/* Navigatie, dagsessie en schermen. */
(function () {
  "use strict";
  const { el, schud } = Oefeningen;
  const H = Herhaling;
  const scherm = document.getElementById("scherm");
  const toon = (...delen) => scherm.replaceChildren(...delen.flat().filter((d) => d != null));

  const WOORDEN_PER_SESSIE = 10;
  const FUNDAMENTEN = [
    { nr: 1, naam: "Het naamwoord" },
    { nr: 2, naam: "Het werkwoord ontleden" },
    { nr: 3, naam: "Het deelwoord" },
    { nr: 4, naam: "De zin" },
    { nr: 5, naam: "Woordenschat (doorlopend)" },
  ];

  const data = { woorden: [] };
  const opId = {};

  async function laadData() {
    const r = await fetch("data/woorden.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("woorden.json niet gevonden");
    data.woorden = await r.json();
    data.woorden.forEach((w) => (opId[w.id] = w));
  }

  /* ---------- navigatie ---------- */
  const schermen = { start, voortgang, instellingen };
  function ga(naam) {
    document.querySelectorAll(".kop-nav button").forEach((b) =>
      b.classList.toggle("actief", b.dataset.nav === naam));
    window.scrollTo(0, 0);
    (schermen[naam] || start)();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-nav]");
    if (b) ga(b.dataset.nav);
  });

  /* ---------- start ---------- */
  function planVandaag() {
    const ids = data.woorden.map((w) => w.id);
    const due = H.teHerhalen(ids);
    const nieuw = H.nieuw(ids);
    const herhaal = due.slice(0, WOORDEN_PER_SESSIE);
    const erbij = nieuw.slice(0, WOORDEN_PER_SESSIE - herhaal.length);
    return { herhaal, erbij, restDue: due.length - herhaal.length };
  }

  function start() {
    const s = H.staat;
    const plan = planVandaag();
    const vandaagGedaan = s.sessies.some((x) => x.datum === H.vandaag());
    const aantal = plan.herhaal.length + plan.erbij.length;
    const eerste = s.sessies.length === 0;

    toon(
      el("h1", {}, eerste ? "Welkom, Renske" : vandaagGedaan ? "Goed bezig!" : "Welkom terug"),
      el("div", { class: "stats" },
        stat(H.reeks(), "dagen op rij"),
        stat(Object.keys(s.items).length, "woorden gezien"),
        stat(Object.values(s.items).filter((i) => i.bak >= 3).length, "goed in je hoofd")),
      aantal
        ? el("div", { class: "kaart" },
            el("b", {}, "Dagsessie"),
            el("p", { class: "muted klein" },
              tekstPlan(plan) + " Daarna komen hier ook oefeningen bij het fundament waar je mee bezig bent."),
            el("button", { class: "knop", onclick: () => sessie(plan.herhaal.concat(plan.erbij), true) },
              vandaagGedaan ? "Nog een ronde" : "Begin de sessie"))
        : el("div", { class: "kaart" },
            el("b", {}, "Alles gedaan voor vandaag"),
            el("p", { class: "muted klein" }, "Er staan geen woorden meer klaar. Morgen komen de volgende terug."),
            el("button", { class: "knop secundair", onclick: extraRonde }, "Extra oefenen (telt niet mee)")),
      eerste ? el("p", { class: "melding klein" },
        "Een nulmeting om te bepalen waar je instapt, komt in een volgende versie. Je begint nu met de woordenschat.") : null
    );
  }
  function stat(n, label) {
    return el("div", { class: "stat" }, el("b", {}, String(n)), el("span", {}, label));
  }
  function tekstPlan(p) {
    const delen = [];
    if (p.herhaal.length) delen.push(p.herhaal.length + " om te herhalen");
    if (p.erbij.length) delen.push(p.erbij.length + " nieuw");
    return delen.join(", ") + " (woorden)." + (p.restDue ? " Daarna staan er nog " + p.restDue + " klaar." : "");
  }
  function extraRonde() {
    sessie(schud(data.woorden.map((w) => w.id)).slice(0, WOORDEN_PER_SESSIE), false);
  }

  /* ---------- dagsessie ----------
     Telt mee (telt = true): het eerste antwoord per woord gaat naar het herhaalsysteem.
     Een fout woord komt aan het eind van de sessie nog één keer terug, als oefening. */
  function sessie(ids, telt) {
    const rij = ids.map((id) => ({ id, herkansing: false }));
    const totaal = ids.length;
    let i = 0, goed = 0;
    const fouten = [];

    function volgende() {
      if (i >= rij.length) return einde();
      const vraag = rij[i];
      const gedaan = Math.min(i, rij.length);
      const balk = el("div", { class: "sessie-balk" }, el("i", { style: "width:" + (100 * gedaan / rij.length) + "%" }));
      const vak = el("div");
      toon(
        el("div", { class: "sessie-kop" },
          el("span", {}, vraag.herkansing ? "Nog een keer" : "Woordjes"),
          el("span", {}, (i + 1) + " / " + rij.length)),
        balk, vak);
      Oefeningen.kaartje(vak, opId[vraag.id], data.woorden, (isGoed) => {
        if (!vraag.herkansing) {
          if (isGoed) goed++;
          else { fouten.push(vraag.id); rij.push({ id: vraag.id, herkansing: true }); }
          if (telt) H.antwoord(vraag.id, isGoed);
        }
        i++;
        volgende();
      });
    }

    function einde() {
      if (telt) H.sessieKlaar(goed, totaal);
      const pct = Math.round(100 * goed / totaal);
      toon(
        el("h1", {}, pct >= 90 ? "Uitstekend!" : pct >= 60 ? "Goed gedaan!" : "Klaar, morgen weer!"),
        el("div", { class: "stats" },
          stat(goed + "/" + totaal, "in één keer goed"),
          stat(pct + "%", "score"),
          stat(H.reeks(), "dagen op rij")),
        fouten.length
          ? el("div", { class: "kaart" },
              el("b", {}, "Deze komen morgen terug"),
              el("ul", { class: "zwak" }, fouten.map((id) =>
                el("li", {}, el("span", { class: "gr" }, opId[id].grieks), el("span", { class: "muted" }, opId[id].nl)))))
          : null,
        telt ? null : el("p", { class: "melding klein" }, "Dit was een extra ronde: je bakjes zijn niet veranderd."),
        el("button", { class: "knop", onclick: () => ga("start") }, "Naar start"),
        el("button", { class: "knop secundair", onclick: () => ga("voortgang") }, "Bekijk je voortgang")
      );
    }
    volgende();
  }

  /* ---------- voortgang ---------- */
  function voortgang() {
    const items = H.staat.items;
    const woordIds = data.woorden.map((w) => w.id);
    const beheerst = woordIds.filter((id) => items[id] && items[id].bak >= 3).length;

    const bakTelling = [0, 0, 0, 0, 0, 0];
    woordIds.forEach((id) => bakTelling[items[id] ? items[id].bak : 0]++);

    const zwak = Object.entries(items)
      .filter(([id, it]) => it.fout > 0 && opId[id])
      .sort((a, b) => (b[1].fout - b[1].goed) - (a[1].fout - a[1].goed) || b[1].fout - a[1].fout)
      .slice(0, 8);

    toon(
      el("h1", {}, "Voortgang"),
      el("div", { class: "kaart" },
        FUNDAMENTEN.map((f) => {
          const open = f.nr === 5;
          const pct = open ? Math.round(100 * beheerst / woordIds.length) : 0;
          return el("div", { class: "fund" + (open ? "" : " dicht") },
            el("div", { class: "fund-kop" },
              el("span", {}, f.nr + ". " + f.naam),
              el("span", { class: "muted" }, open ? beheerst + "/" + woordIds.length : "komt later")),
            el("div", { class: "fund-balk" }, el("i", { style: "width:" + pct + "%" })));
        }),
        el("p", { class: "muted klein" }, "Een woord telt als beheerst vanaf bakje 3.")),
      el("h2", {}, "Woorden per bakje"),
      el("div", { class: "bakjes" },
        bakTelling.map((n, b) => el("div", { class: "bakje" }, el("b", {}, String(n)),
          el("span", {}, b === 0 ? "nieuw" : "bakje " + b)))),
      el("p", { class: "muted klein" }, "Goed antwoord: één bakje verder, terug na 1, 2, 4, 8 of 16 dagen. Fout: terug naar bakje 1."),
      el("h2", {}, "Zwakke punten"),
      zwak.length
        ? el("div", { class: "kaart" }, el("ul", { class: "zwak" }, zwak.map(([id, it]) =>
            el("li", {}, el("span", {}, el("span", { class: "gr" }, opId[id].grieks), " ", el("span", { class: "muted" }, "· " + opId[id].nl)),
              el("span", { class: "muted klein" }, it.fout + "× fout")))))
        : el("p", { class: "muted" }, "Nog geen fouten gemaakt.")
    );
  }

  /* ---------- opslag: export / import ---------- */
  function instellingen(melding) {
    const bestand = el("input", { type: "file", accept: "application/json,.json", hidden: "" });
    bestand.addEventListener("change", async () => {
      const f = bestand.files[0];
      if (!f) return;
      try {
        H.importeer(await f.text());
        instellingen("Voortgang ingelezen.");
      } catch (e) {
        instellingen("Inlezen mislukt: " + e.message);
      }
    });

    toon(
      el("h1", {}, "Opslag"),
      melding ? el("p", { class: "melding" }, melding) : null,
      el("div", { class: "kaart" },
        el("p", {}, "Je voortgang staat in deze browser. Maak af en toe een reservekopie, of zet je voortgang zo over naar een ander apparaat."),
        el("button", { class: "knop", onclick: exporteer }, "Voortgang opslaan als bestand"),
        el("button", { class: "knop secundair", onclick: () => bestand.click() }, "Voortgang inlezen uit bestand"),
        bestand),
      el("div", { class: "kaart" },
        el("p", { class: "muted klein" }, "Opnieuw beginnen wist alle voortgang in deze browser."),
        el("button", { class: "knop secundair", onclick: () => {
          if (confirm("Weet je zeker dat je alle voortgang wilt wissen?")) { H.wis(); instellingen("Voortgang gewist."); }
        } }, "Opnieuw beginnen"))
    );
  }
  function exporteer() {
    const blob = new Blob([H.exporteer()], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: "grieks-voortgang-" + H.vandaag() + ".json" });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- opstarten ---------- */
  H.laad();
  laadData().then(() => ga("start")).catch((e) => {
    toon(el("p", { class: "melding" },
      "De lesstof kon niet geladen worden (" + e.message + "). Open de app via een webadres, niet als los bestand."));
  });
})();
