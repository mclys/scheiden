/* Herhaalsysteem: vijf bakjes (Leitner).
   Goed antwoord: één bakje verder, terug na 1, 2, 4, 8 of 16 dagen.
   Fout antwoord: terug naar bakje 1 (morgen weer). */
(function () {
  "use strict";
  const OPSLAG_SLEUTEL = "grieks-app-v1";
  const INTERVAL = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };

  function vandaag(d) {
    d = d || new Date();
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function plusDagen(datum, n) {
    const [j, m, d] = datum.split("-").map(Number);
    return vandaag(new Date(j, m - 1, d + n));
  }

  function leeg() {
    return { versie: 1, gestart: vandaag(), items: {}, sessies: [] };
  }

  function geldig(s) {
    return s && typeof s === "object" && s.versie === 1 &&
      s.items && typeof s.items === "object" && Array.isArray(s.sessies);
  }

  let staat = leeg();

  function laad() {
    try {
      const ruw = localStorage.getItem(OPSLAG_SLEUTEL);
      if (ruw) {
        const s = JSON.parse(ruw);
        if (geldig(s)) staat = s;
      }
    } catch (e) { /* lege staat */ }
    return staat;
  }
  function bewaar() {
    try { localStorage.setItem(OPSLAG_SLEUTEL, JSON.stringify(staat)); } catch (e) { /* vol of privé-modus */ }
  }

  /* Verwerk een antwoord op item `id`. */
  function antwoord(id, goed) {
    const nu = vandaag();
    const it = staat.items[id] || { bak: 0, volgende: nu, goed: 0, fout: 0, gezien: nu };
    if (goed) {
      it.bak = Math.min(5, Math.max(1, it.bak + 1));
      it.goed++;
    } else {
      it.bak = 1;
      it.fout++;
    }
    it.volgende = plusDagen(nu, INTERVAL[it.bak]);
    it.laatst = nu;
    staat.items[id] = it;
    bewaar();
    return it;
  }

  /* Items uit `ids` die vandaag (of eerder) terug moeten komen, oudste eerst. */
  function teHerhalen(ids) {
    const nu = vandaag();
    return ids
      .filter((id) => staat.items[id] && staat.items[id].volgende <= nu)
      .sort((a, b) => (staat.items[a].volgende < staat.items[b].volgende ? -1 : 1) ||
        staat.items[a].bak - staat.items[b].bak);
  }
  function nieuw(ids) {
    return ids.filter((id) => !staat.items[id]);
  }

  function sessieKlaar(goed, totaal) {
    staat.sessies.push({ datum: vandaag(), goed, totaal });
    if (staat.sessies.length > 365) staat.sessies = staat.sessies.slice(-365);
    bewaar();
  }

  /* Aantal opeenvolgende dagen met een sessie, tot en met vandaag of gisteren. */
  function reeks() {
    const dagen = new Set(staat.sessies.map((s) => s.datum));
    let d = vandaag();
    if (!dagen.has(d)) d = plusDagen(d, -1);
    let n = 0;
    while (dagen.has(d)) { n++; d = plusDagen(d, -1); }
    return n;
  }

  function exporteer() {
    return JSON.stringify(staat, null, 2);
  }
  function importeer(tekst) {
    const s = JSON.parse(tekst);
    if (!geldig(s)) throw new Error("Dit is geen voortgangsbestand van deze app.");
    staat = s;
    bewaar();
  }
  function wis() {
    staat = leeg();
    bewaar();
  }

  window.Herhaling = {
    laad, plusDagen, antwoord, teHerhalen, nieuw, sessieKlaar, reeks, exporteer, importeer, wis, vandaag,
    get staat() { return staat; },
    INTERVAL,
  };
})();
