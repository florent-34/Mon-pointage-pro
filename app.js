
const $ = id => document.getElementById(id);
const STORAGE = "mon-pointage-pro-v1";
let entries = JSON.parse(localStorage.getItem(STORAGE) || "[]");

// Chaque journée doit posséder un identifiant unique.
// Cela évite qu'une modification (ex. chef de chantier) touche plusieurs journées.
{
  const usedIds = new Set();
  let repairedIds = false;
  entries = entries.map(entry => {
    let id = entry && entry.id != null ? String(entry.id) : "";
    if (!id || usedIds.has(id)) {
      id = crypto.randomUUID();
      repairedIds = true;
    }
    usedIds.add(id);
    return { ...entry, id };
  });
  if (repairedIds) {
    localStorage.setItem(STORAGE, JSON.stringify(entries));
  }
}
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
  { start: "2026-11-16", end: "2026-12-13" },
  { start: "2026-12-14", end: "2027-01-17" },
  { start: "2027-01-18", end: "2027-02-14" },
  { start: "2027-02-15", end: "2027-03-14" },
  { start: "2027-03-15", end: "2027-04-18" },
  { start: "2027-04-19", end: "2027-05-16" },
  { start: "2027-05-17", end: "2027-06-13" },
  { start: "2027-06-14", end: "2027-07-18" },
  { start: "2027-07-19", end: "2027-08-15" },
  { start: "2027-08-16", end: "2027-09-12" },
  { start: "2027-09-13", end: "2027-10-17" },
  { start: "2027-10-18", end: "2027-11-14" },
  { start: "2027-11-15", end: "2027-12-12" }
];

function save(){
  localStorage.setItem(STORAGE, JSON.stringify(entries));
  render();
}

function localDateKey(){
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}

function currentPayPeriod(){
  const today = localDateKey();
  return PAY_PERIODS.find(p =>
    (!p.start || today >= p.start) && today <= p.end
  ) || null;
}

function periodEntries(){
  const period = currentPayPeriod();
  if(!period) return [];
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

// CALCUL DES HEURES TRAVAILLÉES PAR JOUR
function workedMinutes(e){
  if(!e.start || !e.stop) return null;

  const start = e.start.split(":").map(Number);
  const stop = e.stop.split(":").map(Number);

  let minutes =
    (stop[0] * 60 + stop[1]) -
    (start[0] * 60 + start[1]);

  // Gère également les horaires qui passent après minuit
  if(minutes < 0) minutes += 1440;

  // Déduction de la pause repas
  minutes -= Number(e.breakMinutes) || 0;

  return Math.max(0, minutes);
}

function formatWorkedTime(minutes){
  if(minutes === null) return "À compléter";

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours} h ${String(remainingMinutes).padStart(2, "0")}`;
}


function formatBreakDuration(minutes){
  const value = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(value / 60);
  const remainingMinutes = value % 60;
  if (hours === 0) return remainingMinutes + " min";
  return remainingMinutes === 0
    ? hours + " h"
    : hours + " h " + String(remainingMinutes).padStart(2, "0");
}

function render(){
  const period = currentPayPeriod();
  const list = periodEntries();

  const hrs = list.reduce((a,e) => a + (+e.overtime || 0), 0);
  const baskets = list.reduce((a,e) => a + (+e.baskets || 0), 0);
  const masks = list.reduce((a,e) => a + (+e.masks || 0), 0);
  const travel = list.filter(e => e.travel).length;

  if ($("calendar-periods")) {
    $("calendar-periods").innerHTML = PAY_PERIODS.map((p, index) => {
      const start = p.start ? fmtDate(p.start) : "Début non précisé";
      return `<div class="calendar-row"><b>${index + 1}</b><span>${safe(start)}</span><span>${safe(fmtDate(p.end))}</span></div>`;
    }).join("");
  }

  $("month-label").textContent = period
    ? `Période VALGO : ${new Date((period.start || "2026-01-01") + "T12:00:00").toLocaleDateString("fr-FR", {day:"2-digit", month:"short", year:"numeric"})} – ${new Date(period.end + "T12:00:00").toLocaleDateString("fr-FR", {day:"2-digit", month:"short", year:"numeric"})}`
    : "Aucune période de paie définie pour cette date";

  $("sum-hours").textContent = hrs.toLocaleString("fr-FR") + " h";
  $("sum-baskets").textContent = baskets;
  $("sum-mask").textContent = masks;
  $("sum-travel").textContent = travel + (travel > 1 ? " jours" : " jour");

  $("entered-hours").textContent = hrs.toLocaleString("fr-FR") + " h";
  const expectedMinutes = 4 * 60 + 33 + Math.round(hrs * 60);
  $("expected-hours").textContent = Math.floor(expectedMinutes / 60) + " h " + String(expectedMinutes % 60).padStart(2, "0");

  // Estimation du salaire avec toutes les heures supplémentaires à 125 %
  const rate = parseFloat(hourly.replace(",", "."));
  const guaranteedOvertime = 4 + 33/60;
  const estimatedGross =
    (36 * 52 / 12 * rate) +
    ((guaranteedOvertime + hrs) * rate * 1.25);

  $("estimate").textContent = rate > 0
    ? `Estimation brute indicative : ${estimatedGross.toLocaleString("fr-FR", {style:"currency", currency:"EUR"})} (heures supplémentaires majorées à 25 %). Hors indemnités et cotisations.`
    : "Ajoute éventuellement ton taux horaire brut dans Réglages pour afficher une estimation indicative.";

  // Sur l’accueil, ne montrer que les journées de la période de paie en cours.
  // L’historique complet reste disponible dans l’onglet « Pointages ».
  const sorted = [...entries].sort((a,b) => b.date.localeCompare(a.date));
  const recentPeriodEntries = [...list].sort((a,b) => b.date.localeCompare(a.date));

  $("recent-list").innerHTML =
    recentPeriodEntries.slice(0,3).map(entryHTML).join("") ||
    '<p class="hint">Aucun pointage enregistré depuis le début de la période en cours.</p>';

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
  const dailyMinutes = workedMinutes(e);

  return `<article class="entry">
    <div class="entry-top">
      <strong>${safe(fmtDate(e.date))}</strong>
      ${e.travel ? '<span class="pill">Grand déplacement</span>' : ""}
    </div>
    <small>
      Chantier : ${safe(e.site || "Non renseigné")}<br>
      Chef de chantier : ${safe(e.foreman || "Non renseigné")}<br>
      ${safe(e.start || "—")} – ${safe(e.stop || "—")}
      · Pause : ${formatBreakDuration(e.breakMinutes)}
      · ${e.overtime || 0} h sup.
      · ${e.baskets || 0} panier(s)
      · ${e.masks || 0} prime(s) masque
    </small>

    <div style="margin-top:10px;padding:9px 11px;background:#eef4fa;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px">
      <span style="font-weight:600">Heures travaillées</span>
      <strong style="color:#123b67;font-size:16px">${formatWorkedTime(dailyMinutes)}</strong>
    </div>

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
  $("foreman").value = e?.foreman || "";
  $("start").value = e?.start || "";
  $("stop").value = e?.stop || "";
  $("breakMinutes").value = e?.breakMinutes ?? 0;
  $("overtime").value = e?.overtime ?? "";
  $("baskets").value = e?.baskets ?? 0;
  $("masks").value = e?.masks ?? 0;
  $("travel").checked = !!e?.travel;
  updateOvertimeField();
  $("entry-dialog").showModal();
}


function updateOvertimeField(){
  const minutes = workedMinutes({
    start: $("start").value,
    stop: $("stop").value,
    breakMinutes: $("breakMinutes").value
  });

  // Sans horaires complets, on conserve la valeur déjà enregistrée.
  if(minutes === null) return;

  const overtimeMinutes = Math.max(0, minutes - 480);
  $("overtime").value = String(Number((overtimeMinutes / 60).toFixed(4)));
}

["start", "stop", "breakMinutes"].forEach(id => {
  $(id).addEventListener("input", updateOvertimeField);
  $(id).addEventListener("change", updateOvertimeField);
});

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
    foreman: $("foreman").value.trim(),
    start: $("start").value,
    stop: $("stop").value,
    breakMinutes: Math.max(0, Number($("breakMinutes").value) || 0),
    overtime: (() => {
      const minutes = workedMinutes({
        start: $("start").value,
        stop: $("stop").value,
        breakMinutes: $("breakMinutes").value
      });
      return minutes === null
        ? (+$("overtime").value || 0)
        : Math.max(0, minutes - 480) / 60;
    })(),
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

// SAUVEGARDE ET RESTAURATION DES POINTAGES AU FORMAT JSON
$("export-json").onclick = () => {
  const backup = {
    app: "Mon Pointage Pro",
    version: 1,
    exportedAt: new Date().toISOString(),
    hourly,
    entries
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Sauvegarde-Mon-Pointage-Pro.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  alert("Sauvegarde créée. Garde le fichier JSON dans Fichiers sur ton iPhone.");
};

$("import-json").onclick = () => $("backup-file").click();

$("backup-file").addEventListener("change", ev => {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const backup = JSON.parse(reader.result);
      if (!backup || !Array.isArray(backup.entries)) {
        throw new Error("Fichier de sauvegarde invalide.");
      }

      const imported = backup.entries.filter(e =>
        e && typeof e === "object" &&
        typeof e.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date)
      );

      if (imported.length !== backup.entries.length) {
        throw new Error("Certaines journées du fichier sont invalides.");
      }

      if (!confirm("Importer " + imported.length + " journée(s) ? Les pointages déjà présents sur cet iPhone seront conservés. Les journées déjà présentes ne seront pas écrasées.")) {
        ev.target.value = "";
        return;
      }

      const knownIds = new Set(entries.map(e => String(e.id)));
      let added = 0;

      imported.forEach(e => {
        const copy = { ...e, id: e.id ? String(e.id) : crypto.randomUUID() };
        if (!knownIds.has(copy.id)) {
          entries.push(copy);
          knownIds.add(copy.id);
          added++;
        }
      });

      if (typeof backup.hourly === "string" && !hourly) {
        hourly = backup.hourly;
        localStorage.setItem("mpp-hourly", hourly);
        $("hourly").value = hourly;
      }

      save();
      alert(added + " journée(s) restaurée(s). Tes pointages déjà présents ont été conservés.");
    } catch (error) {
      alert("Impossible de lire cette sauvegarde : " + error.message);
    }
    ev.target.value = "";
  };
  reader.onerror = () => {
    alert("Impossible de lire le fichier sélectionné.");
    ev.target.value = "";
  };
  reader.readAsText(file);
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

// COMPARAISON DES QUANTITÉS POINTÉES AVEC LE BULLETIN DE SALAIRE
const PAYSLIP_CHECKS_KEY = "mpp-payslip-checks-v1";
let payslipChecks = {};
try {
  payslipChecks = JSON.parse(localStorage.getItem(PAYSLIP_CHECKS_KEY) || "{}") || {};
} catch (_) {
  payslipChecks = {};
}

function comparisonPeriodKey(period) {
  return `${period.start || "2026-01-01"}|${period.end}`;
}

function selectedComparisonPeriod() {
  const index = Number($("compare-period").value);
  return PAY_PERIODS[index] || currentPayPeriod() || PAY_PERIODS[0];
}

function comparisonExpected(period) {
  const start = period.start || "2026-01-01";
  const list = entries.filter(e => e.date >= start && e.date <= period.end);
  const overtimeMinutes = 273 + list.reduce((sum, e) =>
    sum + Math.round((Number(e.overtime) || 0) * 60), 0);
  return {
    overtimeMinutes,
    baskets: list.reduce((sum, e) => sum + (Number(e.baskets) || 0), 0),
    masks: list.reduce((sum, e) => sum + (Number(e.masks) || 0), 0),
    travel: list.filter(e => e.travel === true).length
  };
}

function formatComparisonHours(minutes) {
  const sign = minutes < 0 ? "-" : "";
  const value = Math.abs(Math.round(minutes));
  return `${sign}${Math.floor(value / 60)} h ${String(value % 60).padStart(2, "0")}`;
}

function parseDecimalHours(value) {
  const normalized = String(value ?? "").trim().replace(",", ".");
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) && number >= 0 ? Math.round(number * 60) : NaN;
}

function loadPayslipCheck() {
  const period = selectedComparisonPeriod();
  const key = comparisonPeriodKey(period);
  const saved = payslipChecks[key] || {};
  $("paid-overtime").value = saved.overtime ?? "";
  $("paid-baskets").value = saved.baskets ?? "";
  $("paid-masks").value = saved.masks ?? "";
  $("paid-travel").value = saved.travel ?? "";
  $("compare-results").innerHTML = '<p class="hint">Saisis les quantités réellement payées, puis appuie sur « Comparer avec mes pointages ».</p>';
  updateComparisonExpected();
}

function updateComparisonExpected() {
  const period = selectedComparisonPeriod();
  const expected = comparisonExpected(period);
  $("compare-expected-hours").textContent = formatComparisonHours(expected.overtimeMinutes);
  $("compare-expected-baskets").textContent = expected.baskets;
  $("compare-expected-masks").textContent = expected.masks;
  $("compare-expected-travel").textContent = expected.travel;
}

function comparisonRow(label, expected, paid, formatter) {
  if (paid === null) {
    return `<div class="comparison-row"><span>${label}</span><b>À renseigner</b></div>`;
  }
  const difference = paid - expected;
  let status = "Conforme";
  let className = "match";
  if (difference < 0) {
    status = `Manquant : ${formatter(Math.abs(difference))}`;
    className = "missing";
  } else if (difference > 0) {
    status = `En plus : ${formatter(difference)}`;
    className = "extra";
  }
  return `<div class="comparison-row"><span>${label}<small>Attendu : ${formatter(expected)} · Payé : ${formatter(paid)}</small></span><b class="${className}">${status}</b></div>`;
}

function runPayslipComparison() {
  const period = selectedComparisonPeriod();
  const key = comparisonPeriodKey(period);
  const overtime = parseDecimalHours($("paid-overtime").value);
  const basketsValue = $("paid-baskets").value.trim();
  const masksValue = $("paid-masks").value.trim();
  const travelValue = $("paid-travel").value.trim();
  const parseCount = value => value === "" ? null : (Number.isInteger(Number(value)) && Number(value) >= 0 ? Number(value) : NaN);

  const baskets = parseCount(basketsValue);
  const masks = parseCount(masksValue);
  const travel = parseCount(travelValue);
  if ([overtime, baskets, masks, travel].some(value => Number.isNaN(value))) {
    alert("Vérifie les quantités saisies : utilise des nombres positifs. Pour les heures, tu peux écrire 4,55.");
    return;
  }

  payslipChecks[key] = {
    overtime: $("paid-overtime").value.trim(),
    baskets: basketsValue,
    masks: masksValue,
    travel: travelValue
  };
  localStorage.setItem(PAYSLIP_CHECKS_KEY, JSON.stringify(payslipChecks));

  const expected = comparisonExpected(period);
  const rows = [
    comparisonRow("Heures supplémentaires", expected.overtimeMinutes, overtime, formatComparisonHours),
    comparisonRow("Paniers repas", expected.baskets, baskets, value => String(value)),
    comparisonRow("Primes de port de masque", expected.masks, masks, value => String(value)),
    comparisonRow("Jours de grand déplacement", expected.travel, travel, value => String(value))
  ];
  const incomplete = [overtime, baskets, masks, travel].some(value => value === null);
  $("compare-results").innerHTML =
    '<h3>Résultat de la comparaison</h3>' +
    `<p class="hint">Période du ${new Date((period.start || "2026-01-01") + "T12:00:00").toLocaleDateString("fr-FR")} au ${new Date(period.end + "T12:00:00").toLocaleDateString("fr-FR")}.</p>` +
    rows.join("") +
    (incomplete
      ? '<p class="hint">Les lignes « À renseigner » ne sont pas encore comparées. Complète-les pour obtenir un bilan complet.</p>'
      : '<p class="hint">Comparaison enregistrée sur cet iPhone. Vérifie aussi les libellés et les règles de calcul de ton bulletin : cette comparaison porte sur les quantités, pas sur les montants en euros.</p>');
}

function initializePayslipComparison() {
  const current = currentPayPeriod();
  const currentIndex = current ? PAY_PERIODS.indexOf(current) : 0;
  $("compare-period").innerHTML = PAY_PERIODS.map((period, index) => {
    const start = period.start || "2026-01-01";
    const label = `${new Date(start + "T12:00:00").toLocaleDateString("fr-FR")} au ${new Date(period.end + "T12:00:00").toLocaleDateString("fr-FR")}`;
    return `<option value="${index}">${label}</option>`;
  }).join("");
  $("compare-period").value = String(currentIndex);
  $("compare-period").addEventListener("change", loadPayslipCheck);
  $("compare-run").addEventListener("click", runPayslipComparison);
  loadPayslipCheck();
}
initializePayslipComparison();

// OUTILS COMMUNS POUR DES PDF PROPRES ET HOMOGÈNES
function createProfessionalPDF(title, subtitle) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  function header() {
    doc.setFillColor(18, 59, 103);
    doc.rect(0, 0, pageWidth, 34, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("MON POINTAGE PRO", margin, 10);
    doc.setFontSize(17);
    doc.text(title, margin, 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(subtitle, margin, 27);
    doc.setTextColor(35, 48, 62);
  }

  function footer() {
    const pages = doc.internal.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
      doc.setPage(page);
      doc.setDrawColor(220, 227, 235);
      doc.line(margin, 286, pageWidth - margin, 286);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(105, 117, 130);
      doc.text("Document généré depuis Mon Pointage Pro", margin, 292);
      doc.text(`Page ${page} / ${pages}`, pageWidth - margin, 292, { align: "right" });
    }
  }

  header();
  return { doc, pageWidth, margin, header, footer };
}

function pdfSectionTitle(doc, text, y, margin = 14) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(18, 59, 103);
  doc.text(text, margin, y);
  doc.setDrawColor(210, 220, 231);
  doc.line(margin, y + 2, 196, y + 2);
  doc.setTextColor(35, 48, 62);
  return y + 9;
}

function pdfDrawTableHeader(doc, columns, y, margin = 14) {
  doc.setFillColor(231, 238, 246);
  doc.setDrawColor(215, 224, 234);
  doc.rect(margin, y - 5, 182, 9, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(18, 59, 103);
  columns.forEach(col => doc.text(col.label, col.x, y, { align: col.align || "left" }));
  doc.setTextColor(35, 48, 62);
  return y + 7;
}

function pdfTableRow(doc, columns, values, y, options = {}) {
  const margin = options.margin ?? 14;
  const maxWidth = options.maxWidth ?? 182;
  const fontSize = options.fontSize ?? 7.3;
  const lineHeight = options.lineHeight ?? 3.5;
  const cells = columns.map((col, i) => {
    const value = String(values[i] ?? "—");
    return doc.splitTextToSize(value, col.width - 2);
  });
  const lines = Math.max(1, ...cells.map(lines => lines.length));
  const height = Math.max(8, lines * lineHeight + 3);
  if (y + height > 278) return { y, height, pageBreak: true };
  if (options.shade) {
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y - 4.5, maxWidth, height, "F");
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(fontSize);
  doc.setTextColor(45, 55, 68);
  cells.forEach((lines, i) => {
    const col = columns[i];
    const x = col.align === "right" ? col.x : col.x;
    doc.text(lines, x, y, { align: col.align || "left" });
  });
  doc.setDrawColor(235, 239, 244);
  doc.line(margin, y + height - 4, margin + maxWidth, y + height - 4);
  return { y: y + height, height, pageBreak: false };
}

function pdfMinutes(value) {
  return value === null ? "Non saisi" : formatWorkedTime(value);
}

function pdfPeriodTotals(list) {
  return list.reduce((totals, e) => {
    const minutes = workedMinutes(e);
    if (minutes !== null) totals.worked += minutes;
    totals.overtime += Math.round((Number(e.overtime) || 0) * 60);
    totals.breaks += Number(e.breakMinutes) || 0;
    totals.baskets += Number(e.baskets) || 0;
    totals.masks += Number(e.masks) || 0;
    if (e.travel) totals.travel++;
    return totals;
  }, { worked: 0, overtime: 0, breaks: 0, baskets: 0, masks: 0, travel: 0 });
}

// PDF COMPLET : TOUS LES POINTAGES
$("export-data").onclick = () => {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("La bibliothèque PDF n'est pas chargée. Vérifie ta connexion Internet.");
    return;
  }
  if (!entries.length) {
    alert("Aucun pointage à exporter.");
    return;
  }

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const pdf = createProfessionalPDF("RELEVÉ DE POINTAGE", "Historique complet de tes journées enregistrées");
  const { doc, header, footer, margin } = pdf;
  let y = 43;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(75, 88, 102);
  doc.text(`Édité le ${new Date().toLocaleDateString("fr-FR")}  •  ${sorted.length} journée(s)`, margin, y);
  y += 10;

  const columns = [
    { label: "DATE", x: 16, width: 20 },
    { label: "CHANTIER / CHEF", x: 38, width: 42 },
    { label: "HORAIRES / PAUSE", x: 82, width: 29 },
    { label: "TRAVAIL", x: 130, width: 18, align: "right" },
    { label: "H. SUP.", x: 148, width: 15, align: "right" },
    { label: "PANIERS", x: 166, width: 14, align: "right" },
    { label: "MASQUE", x: 184, width: 14, align: "right" },
    { label: "GD", x: 194, width: 8, align: "right" }
  ];
  y = pdfDrawTableHeader(doc, columns, y);
  sorted.forEach((e, index) => {
    const date = new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR");
    const site = `${e.site || "Chantier non renseigné"}\nChef : ${e.foreman || "Non renseigné"}`;
    const hours = `${e.start || "—"} – ${e.stop || "—"}\nPause : ${formatBreakDuration(e.breakMinutes)}`;
    const values = [date, site, hours, pdfMinutes(workedMinutes(e)), Number(e.overtime || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 }), Number(e.baskets) || 0, Number(e.masks) || 0, e.travel ? "Oui" : "Non"];
    let result = pdfTableRow(doc, columns, values, y, { shade: index % 2 === 1 });
    if (result.pageBreak) {
      doc.addPage();
      header();
      y = 43;
      y = pdfDrawTableHeader(doc, columns, y);
      result = pdfTableRow(doc, columns, values, y, { shade: index % 2 === 1 });
    }
    y = result.y;
  });

  footer();
  doc.save("Releve-complet-Mon-Pointage-Pro.pdf");
};

// PDF DE LA PÉRIODE VALGO : SYNTHÈSE ET DÉTAIL JOUR PAR JOUR
$("export-period-pdf").addEventListener("click", exportPeriodPDF);

function exportPeriodPDF() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("La bibliothèque PDF n'est pas chargée. Vérifie ta connexion Internet.");
    return;
  }
  const period = currentPayPeriod();
  if (!period) {
    alert("Aucune période de pointage n'est définie pour aujourd'hui. Vérifie le calendrier VALGO dans Réglages.");
    return;
  }

  const start = period.start || "2026-01-01";
  const end = period.end;
  const list = entries.filter(e => e.date >= start && e.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  const totals = pdfPeriodTotals(list);
  const pdf = createProfessionalPDF("RÉCAPITULATIF DE POINTAGE", "Période de paie VALGO");
  const { doc, header, footer, margin } = pdf;
  let y = 43;

  const dateFR = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(75, 88, 102);
  doc.text(`Du ${dateFR(start)} au ${dateFR(end)}  •  ${list.length} journée(s) saisie(s)`, margin, y);
  y += 10;

  y = pdfSectionTitle(doc, "SYNTHÈSE DE LA PÉRIODE", y);
  const summary = [
    ["Heures travaillées", formatWorkedTime(totals.worked)],
    ["Heures supplémentaires saisies", formatWorkedTime(totals.overtime)],
    ["Heures fixes mensuelles", "4 h 33"],
    ["Total heures supplémentaires à retrouver", formatWorkedTime(273 + totals.overtime)],
    ["Paniers repas", totals.baskets],
    ["Primes de port de masque", totals.masks],
    ["Jours de grand déplacement", totals.travel],
    ["Pauses repas cumulées", formatBreakDuration(totals.breaks)]
  ];
  summary.forEach((item, index) => {
    if (y > 270) {
      doc.addPage();
      header();
      y = 43;
    }
    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 4.5, 182, 8, "F");
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(65, 77, 91);
    doc.text(item[0], margin + 2, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(18, 59, 103);
    doc.text(String(item[1]), 194, y, { align: "right" });
    y += 8;
  });

  y += 7;
  if (y > 265) {
    doc.addPage();
    header();
    y = 43;
  }
  y = pdfSectionTitle(doc, "DÉTAIL DES JOURNÉES", y);
  const columns = [
    { label: "DATE", x: 16, width: 20 },
    { label: "CHANTIER / CHEF", x: 38, width: 42 },
    { label: "HORAIRES", x: 82, width: 29 },
    { label: "TRAVAIL", x: 130, width: 18, align: "right" },
    { label: "H. SUP.", x: 148, width: 15, align: "right" },
    { label: "PAN.", x: 166, width: 14, align: "right" },
    { label: "MASQ.", x: 184, width: 14, align: "right" },
    { label: "GD", x: 194, width: 8, align: "right" }
  ];
  y = pdfDrawTableHeader(doc, columns, y);
  if (!list.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(105, 117, 130);
    doc.text("Aucun pointage enregistré sur cette période.", margin, y + 3);
  } else {
    list.forEach((e, index) => {
      const date = dateFR(e.date);
      const site = `${e.site || "Chantier non renseigné"}\nChef : ${e.foreman || "Non renseigné"}`;
      const hours = `${e.start || "—"} – ${e.stop || "—"}`;
      const values = [date, site, hours, pdfMinutes(workedMinutes(e)), Number(e.overtime || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 }), Number(e.baskets) || 0, Number(e.masks) || 0, e.travel ? "Oui" : "Non"];
      let result = pdfTableRow(doc, columns, values, y, { shade: index % 2 === 1 });
      if (result.pageBreak) {
        doc.addPage();
        header();
        y = 43;
        y = pdfSectionTitle(doc, "DÉTAIL DES JOURNÉES (SUITE)", y);
        y = pdfDrawTableHeader(doc, columns, y);
        result = pdfTableRow(doc, columns, values, y, { shade: index % 2 === 1 });
      }
      y = result.y;
    });
  }

  footer();
  doc.save(`Pointage-VALGO-${start}-${end}.pdf`);
}

render();

if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
