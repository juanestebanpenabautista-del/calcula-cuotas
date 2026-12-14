import { items, TIPOS, AFFILIATE_DISCLOSURE, withAffiliateTag } from "../data/items.js";
import {
  DEFAULTS,
  calculateAmortization,
  formatMoney,
  formatPct,
  readParamsFromURL,
  writeParamsToURL,
  buildShareURL,
  loadHistory,
  saveHistoryEntry,
  clearHistory,
  exportCSV,
  exportTextSummary,
  round2
} from "./calculator.js";

/** ====== Estado de la aplicación ====== */
const state = {
  inputs: { ...DEFAULTS },
  filtroTipo: "Todos",
  buscar: "",
  ordenar: "recomendado",
  soloAptas: true,
  selectedForCompare: new Set(),
  lastResult: null
};

const MAX_COMPARE = 3;

/** ====== Utilidades DOM ====== */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function getFormValues() {
  return {
    monto: $("#monto").value,
    plazo: $("#plazo").value,
    tasaMensual: $("#tasa").value,
    tipoTasa: $("#tipoTasa").value,
    cargosFijosMensuales: $("#cargos").value,
    moneda: $("#moneda").value.trim() || "USD",
    rendimientoLiquidezAnual: $("#rendimiento").value
  };
}

function setFormValues(values) {
  $("#monto").value = values.monto;
  $("#plazo").value = values.plazo;
  $("#tasa").value = values.tasaMensual;
  $("#tipoTasa").value = values.tipoTasa;
  $("#cargos").value = values.cargosFijosMensuales;
  $("#moneda").value = values.moneda;
  $("#rendimiento").value = values.rendimientoLiquidezAnual;
}

function showErrors(errors) {
  const box = $("#form-errors");
  if (!errors || errors.length === 0) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  box.innerHTML = "<strong>Revisa los datos:</strong><ul>" + errors.map(e => `<li>${escapeHtml(e)}</li>`).join("") + "</ul>";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** ====== Cálculo y render de resultados ====== */
function computeAndRender({ pushHistory = false } = {}) {
  const raw = getFormValues();
  const result = calculateAmortization(raw);
  state.lastResult = result;
  state.inputs = { ...result.values };

  showErrors(result.errors);
  renderSummary(result);
  renderSchedule(result);
  renderOpportunity(result);
  syncCatalogControlsToState();
  renderCatalog();

  // Persistir en URL (incluye filtros)
  writeParamsToURL({
    ...result.values,
    filtroTipo: state.filtroTipo,
    ordenar: state.ordenar,
    buscar: state.buscar
  });

  if (pushHistory && result.valid) {
    const entry = {
      ts: new Date().toISOString(),
      monto: result.values.monto,
      plazo: result.values.plazo,
      tasaMensual: result.values.tasaMensual,
      tipoTasa: result.values.tipoTasa,
      cargosFijosMensuales: result.values.cargosFijosMensuales,
      moneda: result.values.moneda,
      rendimientoLiquidezAnual: result.values.rendimientoLiquidezAnual,
      cuota: round2(result.summary.cuotaMensualTotalPrimera),
      total: round2(result.summary.totalPagado)
    };
    saveHistoryEntry(entry);
    renderHistory();
  }
}

function renderSummary(result) {
  const { summary } = result;
  const m = (v) => formatMoney(v, summary.moneda);

  $("#r-cuota").textContent = m(summary.cuotaMensualTotalPrimera);
  $("#r-cuota-sub").textContent = `Cuota base ${m(summary.cuotaBase)} + cargos ${m(summary.cargosFijosMensuales)}`;

  $("#r-total").textContent = m(summary.totalPagado);
  $("#r-total-sub").textContent = `En ${summary.plazo} meses`;

  $("#r-intereses").textContent = m(summary.totalInteres);
  $("#r-intereses-sub").textContent = `Cargos fijos totales: ${m(summary.totalCargos)}`;

  const sobre = summary.sobrecosto;
  const sobreEl = $("#r-sobrecosto");
  sobreEl.textContent = m(sobre);
  sobreEl.className = "result-value " + (sobre > 0 ? "is-warn" : "is-good");
  $("#r-sobrecosto-sub").textContent = `${formatPct(summary.sobrecostoPct, 2)} sobre el monto`;

  // Barra de composición
  const total = Math.max(summary.totalPagado, 1);
  const pCapital = (summary.monto / total) * 100;
  const pInteres = (summary.totalInteres / total) * 100;
  const pCargos = (summary.totalCargos / total) * 100;
  $("#bar-capital").style.width = `${pCapital}%`;
  $("#bar-interes").style.width = `${pInteres}%`;
  $("#bar-cargos").style.width = `${pCargos}%`;
  $("#legend-capital").textContent = m(summary.monto);
  $("#legend-interes").textContent = m(summary.totalInteres);
  $("#legend-cargos").textContent = m(summary.totalCargos);

  // Nota tasa
  $("#tasa-equivalente").textContent =
    `Tasa efectiva mensual: ${summary.tasaMensualEfectivaPct.toFixed(4)}% · Aprox. anual nominal: ${summary.tasaAnualAproxPct.toFixed(2)}%`;
}

function renderOpportunity(result) {
  const { summary } = result;
  const m = (v) => formatMoney(v, summary.moneda);
  const box = $("#oportunidad-box");
  const neto = summary.costoNetoVsContado;
  const conviene = summary.convieneLiquidez;

  $("#o-rendimiento").textContent = m(summary.interesGanadoLiquidez);
  $("#o-neto").textContent = m(Math.abs(neto));
  $("#o-neto-label").textContent = conviene ? "Ahorro neto estimado al financiar" : "Costo neto extra al financiar";
  $("#o-neto").className = "opportunity-value " + (conviene ? "is-good" : "is-warn");
  $("#o-liquidez-final").textContent = m(summary.liquidezFinal);

  box.className = "opportunity-box " + (conviene ? "opportunity-good" : "opportunity-warn");
  $("#o-conclusion").textContent = conviene
    ? "Bajo este supuesto, mantener tu liquidez invertida y pagar en cuotas podría salir mejor. Verifica riesgos y comisiones reales."
    : "Bajo este supuesto, pagar al contado (o usar tu liquidez) parece más conveniente que financiarte.";
}

/** ====== Tabla de amortización ====== */
let showAllRows = false;

function renderSchedule(result) {
  const { schedule, summary } = result;
  const tbody = $("#schedule-body");
  const m = (v) => formatMoney(v, summary.moneda);
  const limit = 12;
  const rows = showAllRows ? schedule : schedule.slice(0, limit);

  tbody.innerHTML = rows.map(row => `
    <tr>
      <td data-label="Mes">${row.mes}</td>
      <td data-label="Cuota base">${m(row.cuotaBase)}</td>
      <td data-label="Cargo fijo">${m(row.cargoFijo)}</td>
      <td data-label="Pago total" class="cell-strong">${m(row.pagoTotal)}</td>
      <td data-label="Interés">${m(row.interes)}</td>
      <td data-label="Capital">${m(row.capital)}</td>
      <td data-label="Balance">${m(row.balance)}</td>
    </tr>
  `).join("");

  const toggle = $("#toggle-schedule");
  if (schedule.length <= limit) {
    toggle.hidden = true;
  } else {
    toggle.hidden = false;
    toggle.textContent = showAllRows
      ? "Mostrar solo los primeros 12 meses"
      : `Ver los ${schedule.length} meses completos`;
  }
  $("#schedule-caption").textContent =
    `Amortización francesa: ${schedule.length} cuotas de ${m(summary.cuotaBase)} (base) + ${m(summary.cargosFijosMensuales)} cargos.`;
}

/** ====== Catálogo ====== */
function getFilteredItems() {
  const { monto, plazo, moneda } = state.inputs;
  const result = state.lastResult;
  const cuotaUsuario = result ? result.summary.cuotaMensualTotalPrimera : 0;

  let list = items.map(item => {
    // Calcula la cuota para este ítem con el monto/plazo del usuario
    const itemCalc = calculateAmortization({
      monto,
      plazo,
      tasaMensual: item.tasaMensual,
      tipoTasa: "mensual",
      cargosFijosMensuales: item.cargosFijosMensuales,
      moneda,
      rendimientoLiquidezAnual: state.inputs.rendimientoLiquidezAnual
    });
    const aptoMonto = monto >= item.montoMin && monto <= item.montoMax;
    const aptoPlazo = plazo >= item.plazoMinMeses && plazo <= item.plazoMaxMeses;
    const apto = aptoMonto && aptoPlazo;
    return {
      ...item,
      calc: itemCalc.summary,
      apto,
      aptoMonto,
      aptoPlazo
    };
  });

  // Filtro por tipo
  if (state.filtroTipo && state.filtroTipo !== "Todos") {
    list = list.filter(i => i.tipo === state.filtroTipo);
  }
  // Búsqueda
  const q = state.buscar.trim().toLowerCase();
  if (q) {
    list = list.filter(i =>
      i.name.toLowerCase().includes(q) ||
      i.provider.toLowerCase().includes(q) ||
      i.tipo.toLowerCase().includes(q)
    );
  }
  // Solo aptas
  if (state.soloAptas) {
    list = list.filter(i => i.apto);
  }

  // Orden
  const sorter = {
    recomendado: (a, b) => (b.score - a.score) || (a.calc.totalPagado - b.calc.totalPagado),
    menor_cuota: (a, b) => a.calc.cuotaMensualTotalPrimera - b.calc.cuotaMensualTotalPrimera,
    menor_total: (a, b) => a.calc.totalPagado - b.calc.totalPagado,
    menor_tasa: (a, b) => a.tasaMensual - b.tasaMensual,
    mayor_plazo: (a, b) => b.plazoMaxMeses - a.plazoMaxMeses
  };
  list.sort(sorter[state.ordenar] || sorter.recomendado);

  // Marca referencia vs cuota del usuario
  list.forEach(i => {
    i.diffVsUsuario = i.calc.cuotaMensualTotalPrimera - cuotaUsuario;
  });

  return list;
}

function renderCatalog() {
  const list = getFilteredItems();
  const container = $("#catalog-list");
  const moneda = state.inputs.moneda;
  const m = (v) => formatMoney(v, moneda);
  $("#catalog-count").textContent = `${list.length} opción${list.length === 1 ? "" : "es"}`;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p><strong>No hay opciones que coincidan con los filtros.</strong></p>
        <p>Prueba desactivando "Solo aptas para mi monto/plazo" o cambia el tipo de producto.</p>
      </div>`;
    return;
  }

  container.innerHTML = list.map(item => {
    const selected = state.selectedForCompare.has(item.id);
    const aptoBadge = item.apto
      ? `<span class="badge badge-good">Apta para tu caso</span>`
      : `<span class="badge badge-muted">Fuera de rango</span>`;
    const diff = item.diffVsUsuario;
    const diffLabel = Math.abs(diff) < 0.01
      ? "Igual a tu simulación"
      : (diff < 0 ? `${m(Math.abs(diff))} menos/mes` : `${m(diff)} más/mes`);
    const diffClass = diff <= 0 ? "is-good" : "is-warn";

    return `
      <article class="card product-card ${selected ? "is-selected" : ""}" data-id="${item.id}">
        <div class="card-top">
          <div>
            <p class="card-eyebrow">${escapeHtml(item.provider)}</p>
            <h3 class="card-title">${escapeHtml(item.name)}</h3>
          </div>
          <div class="card-score" title="Puntuación de referencia">
            <span class="score-num">${item.score}</span>
            <span class="score-label">/100</span>
          </div>
        </div>
        <div class="card-badges">
          <span class="badge">${escapeHtml(item.tipo)}</span>
          ${aptoBadge}
          ${item.destacado ? `<span class="badge badge-accent">Destacado</span>` : ""}
        </div>
        <div class="card-metrics">
          <div class="metric">
            <span class="metric-label">Tasa mensual</span>
            <span class="metric-value">${formatPct(item.tasaMensual, 2)}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Cuota estimada</span>
            <span class="metric-value">${m(item.calc.cuotaMensualTotalPrimera)}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Total a pagar</span>
            <span class="metric-value">${m(item.calc.totalPagado)}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Sobrecosto</span>
            <span class="metric-value ${item.calc.sobrecosto > 0 ? "is-warn" : "is-good"}">${m(item.calc.sobrecosto)}</span>
          </div>
        </div>
        <p class="card-diff ${diffClass}">vs. tu simulación: ${diffLabel}</p>
        <p class="card-range">Monto: ${m(item.montoMin)} – ${m(item.montoMax)} · Plazo: ${item.plazoMinMeses}–${item.plazoMaxMeses} meses</p>
        <div class="card-proscons">
          <div>
            <p class="pc-title pc-pro">Pros</p>
            <ul>${item.pros.map(p => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
          </div>
          <div>
            <p class="pc-title pc-con">Contras</p>
            <ul>${item.contras.map(c => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
          </div>
        </div>
        <div class="card-actions">
          <label class="compare-toggle">
            <input type="checkbox" class="compare-check" data-id="${item.id}" ${selected ? "checked" : ""}>
            <span>Comparar</span>
          </label>
          <a class="btn btn-primary btn-small" href="${escapeHtml(withAffiliateTag(item.affiliateUrl))}" target="_blank" rel="nofollow sponsored noopener">
            Ver oferta <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p class="affiliate-note-card">Enlace de afiliado</p>
      </article>
    `;
  }).join("");
}

function syncCatalogControlsToState() {
  $("#filtro-tipo").value = state.filtroTipo;
  $("#ordenar").value = state.ordenar;
  $("#buscar").value = state.buscar;
  $("#solo-aptas").checked = state.soloAptas;
}

/** ====== Comparador (hasta 3) ====== */
function updateCompareSelection(id, checked) {
  if (checked) {
    if (state.selectedForCompare.size >= MAX_COMPARE) {
      // Desmarcar el checkbox que acaba de activarse
      const cb = document.querySelector(`.compare-check[data-id="${CSS.escape(id)}"]`);
      if (cb) cb.checked = false;
      showToast(`Puedes comparar hasta ${MAX_COMPARE} opciones a la vez.`);
      return;
    }
    state.selectedForCompare.add(id);
  } else {
    state.selectedForCompare.delete(id);
  }
  renderCatalog();
  renderCompare();
}

function renderCompare() {
  const container = $("#compare-container");
  const countEl = $("#compare-count");
  const selected = items.filter(i => state.selectedForCompare.has(i.id));
  countEl.textContent = `${selected.length}/${MAX_COMPARE}`;

  if (selected.length === 0) {
    container.innerHTML = `<p class="empty-state-inline">Selecciona "Comparar" en hasta ${MAX_COMPARE} opciones del catálogo para verlas lado a lado.</p>`;
    return;
  }

  const { monto, plazo, moneda, rendimientoLiquidezAnual } = state.inputs;
  const m = (v) => formatMoney(v, moneda);
  const enriched = selected.map(item => {
    const calc = calculateAmortization({
      monto, plazo, tasaMensual: item.tasaMensual, tipoTasa: "mensual",
      cargosFijosMensuales: item.cargosFijosMensuales, moneda, rendimientoLiquidezAnual
    }).summary;
    return { ...item, calc };
  });

  const bestTotal = Math.min(...enriched.map(e => e.calc.totalPagado));
  const bestCuota = Math.min(...enriched.map(e => e.calc.cuotaMensualTotalPrimera));

  container.innerHTML = `
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th>Característica</th>
            ${enriched.map(e => `<th>${escapeHtml(e.name)}<span class="th-provider">${escapeHtml(e.provider)}</span></th>`).join("")}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Tipo</td>
            ${enriched.map(e => `<td>${escapeHtml(e.tipo)}</td>`).join("")}
          </tr>
          <tr>
            <td>Tasa mensual</td>
            ${enriched.map(e => `<td>${formatPct(e.tasaMensual, 2)}</td>`).join("")}
          </tr>
          <tr>
            <td>Cargos fijos / mes</td>
            ${enriched.map(e => `<td>${m(e.cargosFijosMensuales)}</td>`).join("")}
          </tr>
          <tr>
            <td>Cuota mensual estimada</td>
            ${enriched.map(e => `<td class="${e.calc.cuotaMensualTotalPrimera === bestCuota ? "cell-best" : ""}">${m(e.calc.cuotaMensualTotalPrimera)}${e.calc.cuotaMensualTotalPrimera === bestCuota ? ' <span class="pill-best">Mejor</span>' : ""}</td>`).join("")}
          </tr>
          <tr>
            <td>Total a pagar</td>
            ${enriched.map(e => `<td class="${e.calc.totalPagado === bestTotal ? "cell-best" : ""}">${m(e.calc.totalPagado)}${e.calc.totalPagado === bestTotal ? ' <span class="pill-best">Mejor</span>' : ""}</td>`).join("")}
          </tr>
          <tr>
            <td>Sobrecosto vs contado</td>
            ${enriched.map(e => `<td>${m(e.calc.sobrecosto)} (${formatPct(e.calc.sobrecostoPct, 2)})</td>`).join("")}
          </tr>
          <tr>
            <td>Plazo permitido</td>
            ${enriched.map(e => `<td>${e.plazoMinMeses} – ${e.plazoMaxMeses} meses</td>`).join("")}
          </tr>
          <tr>
            <td>Monto permitido</td>
            ${enriched.map(e => `<td>${m(e.montoMin)} – ${m(e.montoMax)}</td>`).join("")}
          </tr>
          <tr>
            <td>Puntuación</td>
            ${enriched.map(e => `<td>${e.score}/100</td>`).join("")}
          </tr>
          <tr>
            <td>Acción</td>
            ${enriched.map(e => `<td><a class="btn btn-primary btn-small" href="${escapeHtml(withAffiliateTag(e.affiliateUrl))}" target="_blank" rel="nofollow sponsored noopener">Ver oferta ↗</a></td>`).join("")}
          </tr>
        </tbody>
      </table>
    </div>
    <p class="compare-note">Cálculo estimado para ${m(monto)} a ${plazo} meses con tu supuesto de liquidez (${state.inputs.rendimientoLiquidezAnual}% anual). Los términos reales pueden variar.</p>
  `;
}

/** ====== Historial ====== */
function renderHistory() {
  const history = loadHistory();
  const container = $("#history-list");
  if (history.length === 0) {
    container.innerHTML = `<p class="empty-state-inline">Aún no hay cálculos guardados. Los cálculos que realices se guardarán aquí.</p>`;
    return;
  }
  container.innerHTML = history.map((h, idx) => {
    const date = new Date(h.ts);
    const when = isNaN(date.getTime()) ? "" : date.toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });
    const money = (v) => formatMoney(v, h.moneda || "USD");
    return `
      <button class="history-item" data-idx="${idx}" title="Cargar este cálculo">
        <span class="history-main">${money(h.monto)} · ${h.plazo} meses · ${h.tasaMensual}%</span>
        <span class="history-meta">Cuota ${money(h.cuota)} · Total ${money(h.total)} · ${escapeHtml(when)}</span>
      </button>
    `;
  }).join("");
}

function loadHistoryEntry(idx) {
  const history = loadHistory();
  const h = history[idx];
  if (!h) return;
  const values = {
    monto: h.monto,
    plazo: h.plazo,
    tasaMensual: h.tasaMensual,
    tipoTasa: h.tipoTasa || "mensual",
    cargosFijosMensuales: h.cargosFijosMensuales,
    moneda: h.moneda || "USD",
    rendimientoLiquidezAnual: h.rendimientoLiquidezAnual ?? DEFAULTS.rendimientoLiquidezAnual
  };
  setFormValues(values);
  computeAndRender({ pushHistory: false });
  showToast("Cálculo cargado desde el historial.");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/** ====== Toast ====== */
let toastTimer = null;
function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
}

/** ====== Eventos ====== */
function bindEvents() {
  // Calcular
  $("#calc-form").addEventListener("submit", (e) => {
    e.preventDefault();
    computeAndRender({ pushHistory: true });
  });

  // Recalcular en tiempo real al cambiar inputs (sin guardar historial)
  ["monto", "plazo", "tasa", "tipoTasa", "cargos", "moneda", "rendimiento"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener("input", () => computeAndRender({ pushHistory: false }));
    el.addEventListener("change", () => computeAndRender({ pushHistory: false }));
  });

  // Toggle tabla completa
  $("#toggle-schedule").addEventListener("click", () => {
    showAllRows = !showAllRows;
    if (state.lastResult) renderSchedule(state.lastResult);
  });

  // Filtros catálogo
  $("#filtro-tipo").addEventListener("change", (e) => {
    state.filtroTipo = e.target.value;
    renderCatalog();
    writeParamsToURL({ ...state.inputs, filtroTipo: state.filtroTipo, ordenar: state.ordenar, buscar: state.buscar });
  });
  $("#ordenar").addEventListener("change", (e) => {
    state.ordenar = e.target.value;
    renderCatalog();
    writeParamsToURL({ ...state.inputs, filtroTipo: state.filtroTipo, ordenar: state.ordenar, buscar: state.buscar });
  });
  $("#buscar").addEventListener("input", (e) => {
    state.buscar = e.target.value;
    renderCatalog();
  });
  $("#solo-aptas").addEventListener("change", (e) => {
    state.soloAptas = e.target.checked;
    renderCatalog();
  });

  // Delegación: comparar
  $("#catalog-list").addEventListener("change", (e) => {
    const cb = e.target.closest(".compare-check");
    if (!cb) return;
    updateCompareSelection(cb.dataset.id, cb.checked);
  });

  // Comparador: limpiar
  $("#clear-compare").addEventListener("click", () => {
    state.selectedForCompare.clear();
    renderCatalog();
    renderCompare();
  });

  // Historial: cargar
  $("#history-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".history-item");
    if (!btn) return;
    loadHistoryEntry(Number(btn.dataset.idx));
  });

  // Historial: limpiar
  $("#clear-history").addEventListener("click", () => {
    clearHistory();
    renderHistory();
    showToast("Historial borrado.");
  });

  // Exportar
  $("#export-csv").addEventListener("click", () => {
    if (!state.lastResult || !state.lastResult.valid) { showToast("Primero realiza un cálculo válido."); return; }
    exportCSV(state.lastResult);
  });
  $("#export-txt").addEventListener("click", () => {
    if (!state.lastResult || !state.lastResult.valid) { showToast("Primero realiza un cálculo válido."); return; }
    exportTextSummary(state.lastResult);
  });

  // Compartir
  $("#share-link").addEventListener("click", async () => {
    const url = buildShareURL({
      ...state.inputs,
      filtroTipo: state.filtroTipo,
      ordenar: state.ordenar,
      buscar: state.buscar
    });
    try {
      await navigator.clipboard.writeText(url);
      showToast("Enlace copiado al portapapeles.");
    } catch {
      // Fallback
      window.prompt("Copia este enlace:", url);
    }
  });

  // Reset
  $("#reset-form").addEventListener("click", () => {
    setFormValues(DEFAULTS);
    state.filtroTipo = "Todos";
    state.buscar = "";
    state.ordenar = "recomendado";
    state.soloAptas = true;
    showAllRows = false;
    computeAndRender({ pushHistory: false });
    showToast("Valores restablecidos.");
  });
}

/** ====== Init ====== */
function initFromURL() {
  const params = readParamsFromURL();
  if (!params) return;
  const merged = { ...DEFAULTS };
  if (params.monto !== undefined) merged.monto = params.monto;
  if (params.plazo !== undefined) merged.plazo = params.plazo;
  if (params.tasaMensual !== undefined) merged.tasaMensual = params.tasaMensual;
  if (params.tipoTasa !== undefined) merged.tipoTasa = params.tipoTasa;
  if (params.cargosFijosMensuales !== undefined) merged.cargosFijosMensuales = params.cargosFijosMensuales;
  if (params.moneda !== undefined) merged.moneda = params.moneda;
  if (params.rendimientoLiquidezAnual !== undefined) merged.rendimientoLiquidezAnual = params.rendimientoLiquidezAnual;
  setFormValues(merged);

  if (params.filtroTipo) state.filtroTipo = params.filtroTipo;
  if (params.ordenar) state.ordenar = params.ordenar;
  if (params.buscar) state.buscar = params.buscar;
}

function populateTipoFilter() {
  const select = $("#filtro-tipo");
  select.innerHTML = TIPOS.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
}

function renderDisclosure() {
  const el = $("#affiliate-disclosure");
  if (el) el.textContent = AFFILIATE_DISCLOSURE;
  const footer = $("#footer-disclosure");
  if (footer) footer.textContent = AFFILIATE_DISCLOSURE;
}

function setFooterYear() {
  const el = $("#footer-year");
  if (el) el.textContent = String(new Date().getFullYear());
}

function init() {
  populateTipoFilter();
  renderDisclosure();
  setFooterYear();
  initFromURL();
  syncCatalogControlsToState();
  bindEvents();
  renderHistory();
  computeAndRender({ pushHistory: false });
}

document.addEventListener("DOMContentLoaded", init);
