
const $ = id => document.getElementById(id);
const STORAGE = "mon-pointage-pro-v1";
let entries = JSON.parse(localStorage.getItem(STORAGE) || "[]");
let hourly = localStorage.getItem("mpp-hourly") || "";
let editingId = null;
$("hourly").value = hourly;

// Calendrier des périodes de pointage VALGO 2026
const PAY_PERIODS = [
  { start: null, end: "2026-01-18" },
  { start: "2026-01-19", end: "2026-02-15" },
  { start: "2026-02-16", end: "2026-03-15" },
  { start: "2026-03-16", end: "2026-04-19" },
  { start: "2026-04-20", end: "2026-05-17" },
  { start: "2026-05-18", end: "2026-06-14" },
  { start: "2026-06-15", end: "2026-07-19" },
  { start: "2026-07-20", end: "2026-08-16" },
  { start: "2026-08-17", end: "2026-09-13" },
  { start: "2026-09-14", end: "2026-10-18" },
  { start: "2026-10-19", end: "2026-11-15" },
  { start: "2026-11-16", end: "2026-12-13" }
];

function save(){
  localStorage.setItem(STORAGE, JSON.stringify(entries));
  render();
}

function currentPayPeriod(){
  const today = new Date().toISOString().slice(0,10);
  return PAY_PERIODS.find(p =>
    (!p.start || today >= p.start) && today <= p.end
  ) || null;
}

function periodEntries(){
  const period = currentPayPeriod();
  if(!period) return monthEntries();
  return entries.filter(e =>
    (!period.start || e.date >= period.start) && e.date <= period.end
  );
}

function monthEntries(){
  const now = new Date();
  return entries.filter(e => {
    const d = new Date(e.date + "T12:00:00");
    return d.getMonth() === now.getMonth() &&
           d.getFullYear() === now.getFullYear();
  });
}

function fmtDate(s){
  return new Date(s + "T12:00:00").toLocaleDateString("fr-FR", {
    weekday:"long", day:"2-digit", month:"long", year:"numeric"
  });
}

function fmtShort(s){
  return new Date(s + "T12:00:00").toLocaleDateString("fr-FR", {
    day:"2-digit", month:"short"
  });
}

function safe(s){
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}

function render(){
  const period = currentPayPeriod();
  const list = periodEntries();

  const hrs = list.reduce((a,e) => a + (+e.overtime || 0), 0);
  const baskets = list.reduce((a,e) => a + (+e.baskets || 0), 0);
  const masks = list.reduce((a,e) => a + (+e.masks || 0), 0);
  const travel = list.filter(e => e.travel).length;

  $("month-label").textContent = period
    ? (period.start
        ? `Période VALGO : ${fmtShort(period.start)} – ${fmtShort(period.end)} 2026`
        : `Période VALGO jusqu'au ${fmtShort(period.end)} 2026`)
    : new Date().toLocaleDateString("fr-FR", {
        month:"long", year:"numeric"
      });

  $("sum-hours").textContent = hrs.toLocaleString("fr-FR") + " h";
  $("sum-baskets").textContent = baskets;
  $("sum-mask").textContent = masks;
  $("sum-travel").textContent = travel + (travel > 1 ? " jours" : " jour");

  $("entered-hours").textContent = hrs.toLocaleString("fr-FR") + " h";
  $("expected-hours").textContent = (4 + hrs).toLocaleString("fr-FR") + " h";

  const rate = parseFloat(hourly.replace(",", "."));
  $("estimate").textContent = rate > 0
    ? `Estimation brute très simplifiée : ${((36*52/12 + 4 + hrs)*rate).toLocaleString("fr-FR", {style:"currency", currency:"EUR"})}. Ce montant n'intègre pas les majorations, indemnités ni cotisations.`
    : "Ajoute éventuellement ton taux horaire brut dans Réglages pour afficher une estimation indicative.";

  const sorted = [...entries].sort((a,b) => b.date.localeCompare(a.date));

  $("recent-list").innerHTML =
    sorted.slice(0,3).map(entryHTML).join("") ||
    '<p class="hint">Aucune journée enregistrée pour le moment.</p>';

  $("all-entries").innerHTML =
    sorted.map(entryHTML).join("") ||
    '<p class="hint">Aucun pointage. Appuie sur « Ajouter » pour commencer.</p>';

  document.querySelectorAll("[data-edit]").forEach(b =>
    b.addEventListener("click", () => openForm(b.dataset.edit))
  );

  document.querySelectorAll("[data-delete]").forEach(b =>
    b.addEventListener("click", () => {
      const id = b.dataset.delete;
      const entry = entries.find(x => x.id === id);
      if(!entry) return;

      if(confirm(`Supprimer le pointage du ${fmtDate(entry.date)} ? Cette action est définitive.`)){
        entries = entries.filter(x => x.id !== id);
        save();
      }
    })
  );
}

function entryHTML(e){
  return `<article class="entry">
    <div class="entry-top">
      <strong>${safe(fmtDate(e.date))}</strong>
      ${e.travel ? '<span class="pill">Grand déplacement</span>' : ""}
    </div>
    <small>
      ${safe(e.site || "Chantier non renseigné")}<br>
      ${safe(e.start || "—")} – ${safe(e.stop || "—")}
      · ${e.overtime || 0} h sup.
      · ${e.baskets || 0} panier(s)
      · ${e.masks || 0} prime(s) masque
    </small>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="secondary" data-edit="${e.id}" style="padding:8px 12px">Modifier</button>
      <button class="secondary" data-delete="${e.id}" style="padding:8px 12px">Supprimer</button>
    </div>
  </article>`;
}

function switchTab(name){
  document.querySelectorAll(".view").forEach(v =>
    v.classList.toggle("active", v.id === name)
  );
  document.querySelectorAll(".tab").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === name)
  );

  const titles = {
    home:["Mon suivi","Tes journées, tes heures et tes indemnités au même endroit."],
    entries:["Mes pointages","Retrouve, modifie ou supprime tes journées."],
    calendar:["Calendrier","Périodes de pointage VALGO 2026."],
    settings:["Réglages","Contrat et préférences."]
  };

  $("page-title").textContent = titles[name][0];
  $("subtitle").textContent = titles[name][1];
}

document.querySelectorAll(".tab").forEach(b =>
  b.addEventListener("click", () => switchTab(b.dataset.tab))
);

function openForm(id = null){
  editingId = id;
  const e = entries.find(x => x.id === id);

  $("form-title").textContent = e ? "Modifier la journée" : "Nouvelle journée";
  $("date").value = e?.date || new Date().toISOString().slice(0,10);
  $("site").value = e?.site || "";
  $("start").value = e?.start || "";
  $("stop").value = e?.stop || "";
  $("overtime").value = e?.overtime ?? "";
  $("baskets").value = e?.baskets ?? 0;
  $("masks").value = e?.masks ?? 0;
  $("travel").checked = !!e?.travel;
  $("entry-dialog").showModal();
}

$("quick-add").onclick = () => openForm();
$("add-entry").onclick = () => openForm();

$("close-dialog").onclick = $("cancel-dialog").onclick = () =>
  $("entry-dialog").close();

$("entry-form").addEventListener("submit", ev => {
  ev.preventDefault();

  const e = {
    id: editingId || crypto.randomUUID(),
    date: $("date").value,
    site: $("site").value.trim(),
    start: $("start").value,
    stop: $("stop").value,
    overtime: +$("overtime").value || 0,
    baskets: +$("baskets").value || 0,
    masks: +$("masks").value || 0,
    travel: $("travel").checked
  };

  if(editingId){
    entries = entries.map(x => x.id === editingId ? e : x);
  } else {
    entries.push(e);
  }

  save();
  $("entry-dialog").close();
});

$("save-settings").onclick = () => {
  hourly = $("hourly").value;
  localStorage.setItem("mpp-hourly", hourly);
  render();
  alert("Taux horaire enregistré.");
};

$("payslip").onchange = ev => {
  $("file-name").textContent = ev.target.files[0]
    ? `Fichier sélectionné : ${ev.target.files[0].name}. L'analyse automatique sera ajoutée dans une prochaine version.`
    : "Aucun fichier sélectionné.";
};

$("export-data").onclick = () => {
  const blob = new Blob(
    [JSON.stringify({entries,hourly}, null, 2)],
    {type:"application/json"}
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sauvegarde-mon-pointage-pro.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

// EXPORT PDF DE LA PÉRIODE VALGO
$("export-period-pdf").addEventListener("click", exportPeriodPDF);

function exportPeriodPDF() {
  const period = currentPayPeriod();
  if (!period) {
    alert("Aucune période de pointage disponible.");
    return;
  }

  const start = period.start || "2026-01-01";
  const end = period.end;

  const dateFR = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR");
  const addDays = (d, n) => {
    const date = new Date(d + "T12:00:00");
    date.setDate(date.getDate() + n);
    return date.toISOString().slice(0, 10);
  };

  const weeks = [];
  let cursor = start;

  while (cursor <= end) {
    const day = new Date(cursor + "T12:00:00").getDay();
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    const weekEnd = addDays(cursor, daysUntilSunday);
    const clippedEnd = weekEnd > end ? end : weekEnd;

    weeks.push({ start: cursor, end: clippedEnd });
    cursor = addDays(clippedEnd, 1);
  }

  function totalsFor(from, to) {
    const list = entries.filter(e => e.date >= from && e.date <= to);
    let minutes = 0;
    let baskets = 0;
    let masks = 0;
    let travel = 0;

    list.forEach(e => {
      if (e.start && e.stop) {
        const a = e.start.split(":").map(Number);
        const b = e.stop.split(":").map(Number);
        let duration = (b[0] * 60 + b[1]) - (a[0] * 60 + a[1]);
        if (duration < 0) duration += 1440;
        minutes += duration;
      }
      baskets += Number(e.baskets) || 0;
      masks += Number(e.masks) || 0;
      if (e.travel === true) travel++;
    });

    return { minutes, baskets, masks, travel };
  }

  const formatHours = minutes =>
    Math.floor(minutes / 60) + " h " +
    String(minutes % 60).padStart(2, "0");

  const weekly = weeks.map((w, i) => {
    const t = totalsFor(w.start, w.end);
    return `
      <section>
        <h2>Semaine ${i + 1} — du ${dateFR(w.start)} au ${dateFR(w.end)}</h2>
        <table>
          <tr><td>Heures travaillées</td><td>${formatHours(t.minutes)}</td></tr>
          <tr><td>Paniers repas</td><td>${t.baskets}</td></tr>
          <tr><td>Primes de masque</td><td>${t.masks}</td></tr>
          <tr><td>Grands déplacements</td><td>${t.travel}</td></tr>
        </table>
      </section>`;
  }).join("");

  const total = totalsFor(start, end);

  const page = window.open("", "_blank");
  if (!page) {
    alert("Autorise l'ouverture de la fenêtre pour créer le PDF.");
    return;
  }

  page.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Pointage VALGO</title>
      <style>
        body { font-family: Arial, sans-serif; color: #222; padding: 25px; }
        h1 { text-align: center; font-size: 23px; }
        h2 { font-size: 16px; margin-top: 25px; border-bottom: 1px solid #bbb; padding-bottom: 7px; }
        p { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        td { border: 1px solid #ccc; padding: 9px; }
        td:last-child { text-align: right; font-weight: bold; }
        .total { background: #eee; padding: 12px; margin-top: 25px; }
        button { padding: 12px 20px; margin: 20px 0; font-size: 16px; }
        @media print { button { display: none; } body { padding: 0; } }
      </style>
    </head>
    <body>
      <button onclick="window.print()">Créer / enregistrer le PDF</button>
<button onclick="if(window.opener){window.close()}else{window.location.href='https://marcel143.github.io/Mon-pointage-pro/'}">Retour à l’application</button>
      <h1>MON POINTAGE PRO</h1>
      <p>Récapitulatif de la période VALGO<br>
      Du ${dateFR(start)} au ${dateFR(end)}</p>
      ${weekly}
      <div class="total">
        <h2>TOTAL DE LA PÉRIODE</h2>
        <table>
          <tr><td>Heures travaillées</td><td>${formatHours(total.minutes)}</td></tr>
          <tr><td>Paniers repas</td><td>${total.baskets}</td></tr>
          <tr><td>Primes de masque</td><td>${total.masks}</td></tr>
          <tr><td>Grands déplacements</td><td>${total.travel}</td></tr>
        </table>
      </div>
    </body>
    </html>
  `);

  page.document.close();
}

render();

if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
