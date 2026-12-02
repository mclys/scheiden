/* Navigatie, dagsessie en schermen. */
(function () {
  "use strict";
  const { el, schud, lemma } = Oefeningen;
  const H = Herhaling;
  const scherm = document.getElementById("scherm");
  const topbarTitel = document.getElementById("topbar-titel");
  const toon = (...delen) => scherm.replaceChildren(...delen.flat(Infinity).filter((d) => d != null && d !== false));

  const WOORDEN_PER_SESSIE = 10;
  const BEHEERST_VANAF = 3; // bakje
  const FUNDAMENTEN = [
    { nr: 1, naam: "Het naamwoord" },
    { nr: 2, naam: "Het werkwoord ontleden" },
    { nr: 3, naam: "Het deelwoord" },
    { nr: 4, naam: "De zin" },
    { nr: 5, naam: "Woordenschat" },
  ];

  const data = { woorden: [] };
  const opId = {};

  async function laadData() {
    const r = await fetch("data/woorden.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("woorden.json niet gevonden");
    data.woorden = await r.json();
    data.woorden.forEach((w) => (opId[w.id] = w));
  }

  /* ---------- hulpjes ---------- */
  const woordIds = () => data.woorden.map((w) => w.id);
  const items = () => H.staat.items;
  const beheerst = () => woordIds().filter((id) => items()[id] && items()[id].bak >= BEHEERST_VANAF).length;
  const gezien = () => woordIds().filter((id) => items()[id]).length;
  const meervoud = (n, een, veel) => n + " " + (n === 1 ? een : veel);
  function datumTekst(d) {
    const t = (d || new Date()).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function titel(h1, sub, groet) {
    return el("header", { class: "titel" },
      el("h1", { class: groet ? "groet" : null }, h1),
      sub ? el("p", { class: "sub" }, sub) : null);
  }
  function tegel(label, waarde, eenheid, bijschrift) {
    return el("div", { class: "tegel s3" },
      el("span", { class: "label" }, label),
      el("span", { class: "waarde" }, String(waarde), eenheid ? el("small", {}, eenheid) : null),
      el("span", { class: "bijschrift" }, bijschrift));
  }

  /* ---------- navigatie ---------- */
  const schermen = { start, voortgang, instellingen };
  const namen = { start: "Vandaag", voortgang: "Voortgang", instellingen: "Opslag" };
  function ga(naam) {
    if (!schermen[naam]) naam = "start";
    document.querySelectorAll(".nav-item").forEach((b) => {
      if (b.dataset.nav === naam) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    topbarTitel.textContent = namen[naam];
    window.scrollTo(0, 0);
    schermen[naam]();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-nav]");
    if (b) { e.preventDefault(); ga(b.dataset.nav); }
  });

  /* ---------- herhaalladder (eigen element) ---------- */
  function ladder() {
    const telling = [0, 0, 0, 0, 0, 0];
    woordIds().forEach((id) => telling[items()[id] ? items()[id].bak : 0]++);
    const max = Math.max(1, ...telling);
    const trede = (bak) => el("div", { class: "trede" + (bak === 0 ? " nieuwbak" : "") },
      el("span", { class: "naam" }, bak === 0 ? "Nieuw" : "Bakje " + bak,
        el("span", {}, bak === 0 ? "nog niet gezien" : "na " + meervoud(H.INTERVAL[bak], "dag", "dagen"))),
      el("span", { class: "baan" }, el("i", { style: "width:" + (100 * telling[bak] / max) + "%" })),
      el("span", { class: "n" }, String(telling[bak])));
    return el("div", { class: "ladder" }, [5, 4, 3, 2, 1, 0].map(trede));
  }

  function morgenTotaal() {
    const morgen = H.plusDagen(H.vandaag(), 1);
    const n = woordIds().filter((id) => items()[id] && items()[id].volgende <= morgen).length;
    return el("p", { class: "totaal" }, el("span", { class: "muted" }, "Morgen terug"), el("b", {}, meervoud(n, "woord", "woorden")));
  }

  /* ---------- vandaag ---------- */
  function planVandaag() {
    const due = H.teHerhalen(woordIds());
    const nieuw = H.nieuw(woordIds());
    const herhaal = due.slice(0, WOORDEN_PER_SESSIE);
    const erbij = nieuw.slice(0, WOORDEN_PER_SESSIE - herhaal.length);
    return { herhaal, erbij, ids: herhaal.concat(erbij), restDue: due.length - herhaal.length };
  }

  function start() {
    const s = H.staat;
    const plan = planVandaag();
    const n = plan.ids.length;
    const vandaagGedaan = s.sessies.some((x) => x.datum === H.vandaag());

    let sub;
    if (n && !vandaagGedaan) sub = [datumTekst() + ". ", el("strong", {}, meervoud(n, "woord staat", "woorden staan") + " klaar"), ", ongeveer 5 minuten."];
    else if (n) sub = [datumTekst() + ". De sessie van vandaag is af; er kunnen nog " + meervoud(n, "woord", "woorden") + " bij."];
    else sub = [datumTekst() + ". Alles is gedaan; morgen komen de volgende woorden terug."];

    const toonRijen = plan.ids.slice(0, 5);
    const sessiePanel = el("section", { class: "panel s8 eerst" },
      el("header", {},
        el("h2", {}, vandaagGedaan && n ? "Nog een ronde" : "Dagsessie", el("span", { class: "chip" }, String(n))),
        n ? el("button", { class: "knop primair", onclick: () => sessie(plan.ids, true) }, vandaagGedaan ? "Nog 10 woorden" : "Begin") : null),
      n
        ? el("div", { class: "rijen" },
            toonRijen.map((id) => el("div", { class: "rij" },
              el("span", { class: "gr", lang: "grc" }, opId[id].grieks),
              plan.herhaal.includes(id)
                ? el("span", { class: "pill" }, "herhaling · bakje " + items()[id].bak)
                : el("span", { class: "pill nieuw" }, "nieuw"))),
            n > toonRijen.length ? el("p", { class: "meer" }, "en nog " + (n - toonRijen.length) + " andere") : null)
        : el("div", { class: "rijen" },
            el("div", { class: "rij" }, el("span", { class: "muted" }, "Er staan geen woorden meer klaar.")),
            el("button", { class: "knop", onclick: extraRonde }, "Extra oefenen (telt niet mee)")),
      el("p", { class: "voet onder" }, "Woordenschat is fundament 5. Oefeningen bij de andere fundamenten komen hier later bij."));

    const ladderPanel = el("section", { class: "panel s4" },
      el("header", {}, el("h2", {}, "Herhaalladder")),
      ladder(),
      el("p", { class: "voet" }, "Goed: een trede hoger. Fout: terug naar bakje 1."),
      morgenTotaal());

    const eerste = s.sessies.length === 0;
    toon(el("div", { class: "kolom" },
      titel([el("span", { lang: "grc" }, eerste ? "Χαῖρε" : "Χαῖρε πάλιν"), ", Renske."], sub, true),
      el("div", { class: "stapel" },
      el("div", { class: "grid tegels" },
        tegel("Dagen op rij", H.reeks(), null, H.reeks() ? "Elke dag even, dan blijft het hangen." : "Begin vandaag je reeks."),
        tegel("Woorden gezien", gezien(), "van " + data.woorden.length, "Uit de kernwoordenlijst"),
        tegel("In je hoofd", beheerst(), "van " + data.woorden.length, "Bakje " + BEHEERST_VANAF + " of hoger"),
        tegel("Vandaag", plan.herhaal.length + plan.erbij.length, "woorden",
          plan.herhaal.length + " herhaling, " + plan.erbij.length + " nieuw")),
      el("div", { class: "grid" }, sessiePanel, ladderPanel))));
  }

  function extraRonde() {
    sessie(schud(woordIds()).slice(0, WOORDEN_PER_SESSIE), false);
  }

  /* ---------- dagsessie ----------
     telt = true: het eerste antwoord per woord gaat naar het herhaalsysteem.
     Een fout woord komt aan het eind van de sessie nog één keer terug, als oefening. */
  function sessie(ids, telt) {
    const rij = ids.map((id) => ({ id, herkansing: false }));
    const totaal = ids.length;
    let i = 0, goed = 0;
    const fouten = [];
    topbarTitel.textContent = "Woordjes";

    function volgende() {
      if (i >= rij.length) return einde();
      const vraag = rij[i];
      const vak = el("div");
      toon(el("div", { class: "kolom smal" },
        el("header", { class: "titel" },
          el("h1", {}, vraag.herkansing ? "Nog een keer" : "Woordjes"),
          el("p", { class: "sub num" }, "Vraag " + (i + 1) + " van " + rij.length + (telt ? "" : " · extra ronde"))),
        el("div", { class: "voortgangsbalk", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": rij.length, "aria-valuenow": i },
          el("i", { style: "width:" + (100 * i / rij.length) + "%" })),
        vak,
        el("p", { class: "meer" }, el("button", { class: "tekstknop", onclick: () => ga("start") }, "Stoppen"),
          telt ? " · wat je al beantwoord hebt, is bewaard." : null)));
      Oefeningen.kaartje(vak, opId[vraag.id], data.woorden, (isGoed) => {
        if (!vraag.herkansing) {
          if (isGoed) goed++;
          else { fouten.push(vraag.id); rij.push({ id: vraag.id, herkansing: true }); }
          if (telt) H.antwoord(vraag.id, isGoed);
        }
        i++;
        volgende();
      }, { telt });
    }

    function einde() {
      if (telt) H.sessieKlaar(goed, totaal);
      topbarTitel.textContent = "Klaar";
      const eu = el("span", { lang: "grc" }, "Εὖ γε");
      const kop = goed === totaal ? [eu, "! Alles goed."] : goed >= totaal * 0.7 ? [eu, ", Renske."] : "Klaar voor vandaag.";
      toon(el("div", { class: "kolom smal" },
        titel(kop, goed + " van " + totaal + " in één keer goed" +
          (fouten.length ? "; " + meervoud(fouten.length, "woord komt", "woorden komen") + (telt ? " morgen" : "") + " terug." : "."), true),
        el("div", { class: "grid" },
          el("div", { class: "tegel s6" }, el("span", { class: "label" }, "Score"),
            el("span", { class: "waarde" }, Math.round(100 * goed / totaal) + "%"),
            el("span", { class: "bijschrift" }, goed + " van " + totaal + " in één keer goed")),
          el("div", { class: "tegel s6" }, el("span", { class: "label" }, "Dagen op rij"),
            el("span", { class: "waarde" }, String(H.reeks())),
            el("span", { class: "bijschrift" }, telt ? "Vandaag telt mee" : "Extra ronde telt niet mee"))),
        fouten.length ? el("section", { class: "panel", style: "margin-top:16px" },
          el("header", {}, el("h2", {}, "Om te onthouden", el("span", { class: "chip" }, String(fouten.length)))),
          el("div", { class: "rijen" }, fouten.map((id) => el("div", { class: "rij" },
            el("span", { class: "links" },
              el("span", { class: "gr", lang: "grc" }, lemma(opId[id])),
              el("span", { class: "nl" }, opId[id].nl)))))) : null,
        el("div", { class: "grid", style: "margin-top:24px" },
          el("button", { class: "knop primair groot s6", onclick: () => ga("start") }, "Klaar"),
          el("button", { class: "knop groot s6", onclick: () => ga("voortgang") }, "Bekijk je voortgang"))));
    }
    volgende();
  }

  /* ---------- voortgang ---------- */
  function voortgang() {
    const totaalWoorden = data.woorden.length;
    const b = beheerst();

    const fundPanel = el("section", { class: "panel s6" },
      el("header", {}, el("h2", {}, "Fundamenten")),
      FUNDAMENTEN.map((f) => {
        const open = f.nr === 5;
        return el("div", { class: "fund" + (open ? "" : " dicht") },
          el("span", { class: "naam" }, f.nr + ". " + f.naam),
          el("span", { class: "stand" }, open ? b + " van " + totaalWoorden : "—"),
          el("span", { class: "baan" }, el("i", { style: "width:" + (open ? 100 * b / totaalWoorden : 0) + "%" })));
      }),
      el("p", { class: "voet" }, "Fundament 1 tot en met 4 gaan open als de oefeningen ervoor klaar zijn. Een streep betekent: nog niet begonnen."));

    const ladderPanel = el("section", { class: "panel s6" },
      el("header", {}, el("h2", {}, "Herhaalladder")),
      ladder(),
      el("p", { class: "voet" }, "Een woord telt als ‘in je hoofd’ vanaf bakje " + BEHEERST_VANAF + "."),
      morgenTotaal());

    // laatste 14 dagen
    const perDag = {};
    H.staat.sessies.forEach((x) => { perDag[x.datum] = true; });
    const dagen = [];
    for (let k = 13; k >= 0; k--) {
      const d = new Date(); d.setDate(d.getDate() - k);
      const sleutel = H.vandaag(d);
      dagen.push(el("div", { class: "dag" + (perDag[sleutel] ? " gedaan" : "") + (k === 0 ? " vandaag" : ""),
        title: datumTekst(d) + (perDag[sleutel] ? ": geoefend" : ": niet geoefend") },
        el("i", {}), el("span", {}, d.toLocaleDateString("nl-NL", { weekday: "narrow" }))));
    }
    const geoefend = dagen.filter((d) => d.classList.contains("gedaan")).length;
    const dagenPanel = el("section", { class: "panel s6" },
      el("header", {}, el("h2", {}, "Laatste 14 dagen")),
      el("div", { class: "dagen" }, dagen),
      el("p", { class: "totaal" }, el("span", { class: "muted" }, "Geoefend"), el("b", {}, geoefend + " van 14 dagen")));

    const zwak = Object.entries(items())
      .filter(([id, it]) => it.fout > 0 && opId[id])
      .sort((a, c) => (c[1].fout - c[1].goed) - (a[1].fout - a[1].goed) || c[1].fout - a[1].fout)
      .slice(0, 5);
    const zwakPanel = el("section", { class: "panel s6" },
      el("header", {}, el("h2", {}, "Lastige woorden", el("span", { class: "chip" }, String(zwak.length)))),
      zwak.length
        ? el("div", { class: "rijen" }, zwak.map(([id, it]) => el("div", { class: "rij" },
            el("span", { class: "links" },
              el("span", { class: "gr", lang: "grc" }, lemma(opId[id])),
              el("span", { class: "nl" }, opId[id].nl)),
            el("span", { class: "pill neg num" }, it.fout + "× fout"))))
        : el("div", { class: "rij" }, el("span", { class: "muted" }, "Nog niets fout gedaan. Woorden die je mist, komen hier.")));

    toon(el("div", { class: "kolom" },
      titel("Voortgang", [el("strong", {}, b + " van " + totaalWoorden + " kernwoorden"), " zitten in je hoofd. ",
        "Fundament 5 loopt; 1 tot en met 4 komen nog."]),
      el("div", { class: "grid" }, fundPanel, ladderPanel),
      el("div", { class: "grid" }, dagenPanel, zwakPanel)));
  }

  /* ---------- opslag ---------- */
  function instellingen(melding, isFout) {
    const bestand = el("input", { type: "file", accept: "application/json,.json", hidden: true });
    bestand.addEventListener("change", async () => {
      const f = bestand.files[0];
      if (!f) return;
      try {
        H.importeer(await f.text());
        instellingen("Voortgang ingelezen: " + meervoud(Object.keys(items()).length, "woord", "woorden") + ".");
      } catch (e) {
        instellingen("Inlezen mislukt: " + e.message, true);
      }
    });
    const laatste = H.staat.sessies.length ? H.staat.sessies[H.staat.sessies.length - 1].datum : null;

    toon(el("div", { class: "kolom" },
      titel("Opslag", "Je voortgang staat alleen in deze browser, op dit apparaat."),
      melding ? el("p", { class: "melding" + (isFout ? " neg" : ""), role: "status" }, melding) : null,
      el("div", {},
        el("section", { class: "sectie" },
          el("div", {}, el("h2", {}, "Reservekopie"),
            el("p", { class: "uitleg" }, "Sla je voortgang op als bestand. Zo raak je niets kwijt en kun je verder op een ander apparaat.")),
          el("div", { class: "panel" },
            el("p", { class: "muted" }, meervoud(Object.keys(items()).length, "woord", "woorden") + " geoefend" +
              (laatste ? ", laatste sessie " + datumTekst(new Date(laatste + "T12:00")).toLowerCase() : "") + "."),
            el("button", { class: "knop primair", onclick: exporteer }, "Opslaan als bestand"),
            el("button", { class: "knop", onclick: () => bestand.click() }, "Inlezen uit bestand"),
            bestand)),
        el("section", { class: "sectie" },
          el("div", {}, el("h2", {}, "Opnieuw beginnen"),
            el("p", { class: "uitleg" }, "Wist alle voortgang in deze browser. Maak eerst een reservekopie als je twijfelt.")),
          el("div", { class: "panel" },
            el("button", { class: "knop", onclick: () => {
              if (confirm("Weet je zeker dat je alle voortgang wilt wissen?")) { H.wis(); instellingen("Voortgang gewist."); }
            } }, "Alle voortgang wissen"))))));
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
    toon(el("p", { class: "melding neg" },
      "De lesstof kon niet geladen worden (" + e.message + "). Open de app via een webadres, niet als los bestand."));
  });
})();
