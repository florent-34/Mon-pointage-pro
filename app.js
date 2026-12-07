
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

  document.querySelectorAll("[data-duplicate]").forEach(b =>
    b.addEventListener("click", () => openDuplicateForm(b.dataset.duplicate))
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
      · Pause : ${Number(e.breakMinutes) || 0} min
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
      <button class="secondary" data-duplicate="${e.id}" style="padding:8px 12px">Dupliquer</button>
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

function openDuplicateForm(id){
  const original = entries.find(x => x.id === id);
  if(!original) return;

  // Prépare une nouvelle saisie avec les mêmes informations, sans toucher à l'originale.
  editingId = null;
  $("form-title").textContent = "Dupliquer une journée";
  $("date").value = original.date;
  $("site").value = original.site || "";
  $("foreman").value = original.foreman || "";
  $("start").value = original.start || "";
  $("stop").value = original.stop || "";
  $("breakMinutes").value = original.breakMinutes ?? 0;
  $("overtime").value = original.overtime ?? 0;
  $("baskets").value = original.baskets ?? 0;
  $("masks").value = original.masks ?? 0;
  $("travel").checked = !!original.travel;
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
  const currentIndex = current ? PAY_PERIODS.indexOf(current) : PAY_PERIODS.length - 1;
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

$("export-data").onclick = () => {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("La bibliotheque PDF n'est pas chargee. Verifie ta connexion Internet.");
    return;
  }

  if (!entries.length) {
    alert("Aucun pointage a exporter.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const dateFR = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR");
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  let y = 20;

  const checkPage = (needed = 8) => {
    if (y + needed > 280) {
      doc.addPage();
      y = 20;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("MON POINTAGE PRO", 105, y, { align: "center" });
  y += 10;

  doc.setFontSize(13);
  doc.text("SAUVEGARDE DE TOUS LES POINTAGES", 105, y, { align: "center" });
  y += 12;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Nombre de journees : ${sorted.length}`, 15, y);
  y += 10;

  sorted.forEach(e => {
    checkPage(48);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`${dateFR(e.date)} - ${String(e.site || "Chantier non renseigne")}`, 15, y);
    y += 7;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Chef de chantier : ${e.foreman || "Non renseigne"}`, 18, y);
    y += 6;
    doc.text(`Horaires : ${e.start || "-"} a ${e.stop || "-"}`, 18, y);
    y += 6;

    doc.text(`Pause repas : ${Number(e.breakMinutes) || 0} minutes`, 18, y);
    y += 6;

    doc.text(`Heures travaillees : ${formatWorkedTime(workedMinutes(e))}`, 18, y);
    y += 6;

    doc.text(`Heures supplementaires : ${Number(e.overtime) || 0} h`, 18, y);
    y += 6;

    doc.text(`Paniers repas : ${Number(e.baskets) || 0} | Primes masque : ${Number(e.masks) || 0}`, 18, y);
    y += 6;

    doc.text(`Grand deplacement : ${e.travel ? "Oui" : "Non"}`, 18, y);
    y += 9;
  });

  const pages = doc.internal.getNumberOfPages();

  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.text(`Page ${i} / ${pages}`, 195, 287, { align: "right" });
  }

  doc.save("Sauvegarde-tous-mes-pointages.pdf");
};

// EXPORT PDF DE LA PÉRIODE VALGO
$("export-period-pdf").addEventListener("click", exportPeriodPDF);

function exportPeriodPDF() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("La bibliothèque PDF n'est pas chargée. Vérifie ta connexion Internet.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const period = currentPayPeriod();
  if (!period) {
    alert("Aucune période de pointage disponible.");
    return;
  }

  const start = period.start || "2026-01-01";
  const end = period.end;

  const dateFR = d => new Date(d + "T12:00:00")
    .toLocaleDateString("fr-FR");

  const addDays = (d, n) => {
    const date = new Date(d + "T12:00:00");
    date.setDate(date.getDate() + n);
    return date.toISOString().slice(0, 10);
  };

  function totalsFor(from, to) {
    const list = entries.filter(e => e.date >= from && e.date <= to);
    let minutes = 0, breakMinutes = 0, baskets = 0, masks = 0, travel = 0;

    list.forEach(e => {
      const pause = Math.max(0, Number(e.breakMinutes) || 0);
      breakMinutes += pause;

      if (e.start && e.stop) {
        const a = e.start.split(":").map(Number);
        const b = e.stop.split(":").map(Number);
        let duration = (b[0] * 60 + b[1]) - (a[0] * 60 + a[1]);
        if (duration < 0) duration += 1440;
        duration = Math.max(0, duration - pause);
        minutes += duration;
      }

      baskets += Number(e.baskets) || 0;
      masks += Number(e.masks) || 0;
      if (e.travel === true) travel++;
    });

    return { minutes, breakMinutes, baskets, masks, travel };
  }

  const formatHours = minutes =>
    Math.floor(minutes / 60) + " h " +
    String(minutes % 60).padStart(2, "0");

  const formatPause = minutes =>
    Math.floor(minutes / 60) > 0
      ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`
      : `${minutes} min`;

  const weeks = [];
  let cursor = start;

  while (cursor <= end) {
    const day = new Date(cursor + "T12:00:00").getDay();
    const weekEnd = addDays(cursor, day === 0 ? 0 : 7 - day);
    const clippedEnd = weekEnd > end ? end : weekEnd;

    weeks.push({ start: cursor, end: clippedEnd });
    cursor = addDays(clippedEnd, 1);
  }

  let y = 20;

  function checkPage() {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
  }

  function addLine(label, value) {
    checkPage();
    doc.setFont("helvetica", "normal");
    doc.text(label, 15, y);
    doc.setFont("helvetica", "bold");
    doc.text(String(value), 195, y, { align: "right" });
    y += 8;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("MON POINTAGE PRO", 105, y, { align: "center" });
  y += 12;

  doc.setFontSize(12);
  doc.text("Recapitulatif de la periode VALGO", 105, y, { align: "center" });
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.text(`Du ${dateFR(start)} au ${dateFR(end)}`, 105, y, { align: "center" });
  y += 15;

  weeks.forEach((w, i) => {
    const t = totalsFor(w.start, w.end);
    checkPage();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(`Semaine ${i + 1} - du ${dateFR(w.start)} au ${dateFR(w.end)}`, 15, y);
    y += 9;

    doc.setFontSize(10);
    addLine("Heures travaillees (pauses deduites)", formatHours(t.minutes));
    addLine("Pauses repas", formatPause(t.breakMinutes));
    addLine("Paniers repas", t.baskets);
    addLine("Primes de masque", t.masks);
    addLine("Grands deplacements", t.travel);

    y += 7;
  });

  const total = totalsFor(start, end);
  checkPage();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TOTAL DE LA PERIODE", 15, y);
  y += 10;

  doc.setFontSize(10);
  addLine("Heures travaillees (pauses deduites)", formatHours(total.minutes));
  addLine("Pauses repas", formatPause(total.breakMinutes));
  addLine("Paniers repas", total.baskets);
  addLine("Primes de masque", total.masks);
  addLine("Grands deplacements", total.travel);

  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.text(`Page ${i} / ${pages}`, 195, 287, { align: "right" });
  }

  doc.save(`Pointage-VALGO-${start}-${end}.pdf`);
}

render();

if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
