/**
 * Motor de cálculo financiero para compras a crédito/cuotas.
 * Sistema de amortización francés (cuota base constante).
 * Todas las funciones son puras salvo las que explícitamente tocan localStorage/URL/DOM.
 */

export const DEFAULTS = {
  monto: 1200,
  plazo: 12,
  tasaMensual: 1.8, // %
  cargosFijosMensuales: 0,
  tipoTasa: "mensual", // "mensual" | "anual"
  moneda: "USD",
  rendimientoLiquidezAnual: 4 // % anual que podría rendir tu liquidez
};

const HISTORY_KEY = "calc_cuotas_history_v1";
const HISTORY_LIMIT = 10;

export function toNumber(value, fallback = 0) {
  if (value === "" || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Convierte tasa según tipo a tasa mensual decimal (0.018 = 1.8%) */
export function tasaMensualDecimal(tasa, tipoTasa) {
  const t = Math.max(0, toNumber(tasa, 0));
  if (tipoTasa === "anual") {
    // Conversión nominal simple a mensual (común en calculadoras de consumo)
    return (t / 100) / 12;
  }
  return t / 100;
}

/**
 * Valida entradas del usuario.
 * Devuelve { ok, errors, values }.
 */
export function validateInputs(raw) {
  const errors = [];
  const monto = toNumber(raw.monto, NaN);
  const plazo = Math.floor(toNumber(raw.plazo, NaN));
  const tasa = toNumber(raw.tasaMensual, NaN);
  const cargos = toNumber(raw.cargosFijosMensuales, NaN);
  const rendimiento = toNumber(raw.rendimientoLiquidezAnual, NaN);
  const tipoTasa = raw.tipoTasa === "anual" ? "anual" : "mensual";
  const moneda = (raw.moneda || "USD").toString().slice(0, 6).toUpperCase();

  if (!Number.isFinite(monto) || monto <= 0) errors.push("El monto debe ser mayor a 0.");
  if (!Number.isFinite(plazo) || plazo < 1 || plazo > 360) errors.push("El plazo debe estar entre 1 y 360 meses.");
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 200) errors.push("La tasa debe estar entre 0% y 200%.");
  if (!Number.isFinite(cargos) || cargos < 0) errors.push("Los cargos fijos no pueden ser negativos.");
  if (!Number.isFinite(rendimiento) || rendimiento < 0 || rendimiento > 200) errors.push("El rendimiento de liquidez debe estar entre 0% y 200%.");

  return {
    ok: errors.length === 0,
    errors,
    values: {
      monto: Number.isFinite(monto) ? monto : DEFAULTS.monto,
      plazo: Number.isFinite(plazo) ? clamp(plazo, 1, 360) : DEFAULTS.plazo,
      tasaMensual: Number.isFinite(tasa) ? Math.max(0, tasa) : DEFAULTS.tasaMensual,
      cargosFijosMensuales: Number.isFinite(cargos) ? Math.max(0, cargos) : DEFAULTS.cargosFijosMensuales,
      tipoTasa,
      moneda,
      rendimientoLiquidezAnual: Number.isFinite(rendimiento) ? Math.max(0, rendimiento) : DEFAULTS.rendimientoLiquidezAnual
    }
  };
}

/**
 * Calcula cuota base (sistema francés).
 * i: tasa mensual decimal. n: meses. P: principal.
 */
export function cuotaFrances(P, i, n) {
  if (n <= 0) return 0;
  if (i === 0) return P / n;
  const factor = Math.pow(1 + i, n);
  return P * (i * factor) / (factor - 1);
}

/**
 * Genera tabla de amortización.
 * Retorna { schedule, summary }.
 */
export function calculateAmortization(input) {
  const v = validateInputs(input);
  const val = v.values;
  const i = tasaMensualDecimal(val.tasaMensual, val.tipoTasa);
  const n = val.plazo;
  const P = val.monto;
  const cargo = val.cargosFijosMensuales;

  const cuotaBase = cuotaFrances(P, i, n);
  let balance = P;
  const schedule = [];
  let totalInteres = 0;
  let totalCargos = 0;
  let totalPagado = 0;

  for (let mes = 1; mes <= n; mes++) {
    const interes = i === 0 ? 0 : balance * i;
    // Ajuste en la última cuota para evitar residuo por redondeo
    let capital = cuotaBase - interes;
    if (mes === n) {
      capital = balance;
    }
    // Evitar capital negativo por redondeo en tasas extremas
    if (capital < 0) capital = 0;
    if (capital > balance) capital = balance;

    const pagoBase = capital + (mes === n ? (i === 0 ? 0 : balance * i) : interes);
    const pagoTotal = pagoBase + cargo;
    const balanceFin = Math.max(0, balance - capital);

    const row = {
      mes,
      cuotaBase: pagoBase,
      cargoFijo: cargo,
      pagoTotal,
      interes,
      capital,
      balance: balanceFin
    };
    schedule.push(row);

    totalInteres += interes;
    totalCargos += cargo;
    totalPagado += pagoTotal;
    balance = balanceFin;
  }

  const cuotaMensualPromedio = n > 0 ? totalPagado / n : 0;
  const sobrecosto = totalPagado - P;

  // Comparación frente a liquidez: si mantienes la liquidez invertida al r% anual
  // y pagas la cuota cada mes, aproximamos el valor futuro de la liquidez restante.
  const rMensual = Math.max(0, toNumber(val.rendimientoLiquidezAnual, 0)) / 100 / 12;
  let liquidez = P;
  let interesGanadoLiquidez = 0;
  for (let mes = 1; mes <= n; mes++) {
    const rend = liquidez * rMensual;
    interesGanadoLiquidez += rend;
    liquidez = liquidez + rend - (cuotaBase + cargo);
  }
  // liquidez final (puede ser negativa si el rendimiento no cubre la cuota)
  const liquidezFinal = liquidez;
  // Costo neto de financiar vs pagar al contado preservando rendimiento:
  // sobrecosto - intereses que habrías ganado manteniendo la liquidez (aprox).
  const costoNetoVsContado = sobrecosto - interesGanadoLiquidez;

  const summary = {
    monto: P,
    plazo: n,
    tasaMensualInput: val.tasaMensual,
    tipoTasa: val.tipoTasa,
    tasaMensualEfectivaPct: i * 100,
    tasaAnualAproxPct: i * 12 * 100,
    cargosFijosMensuales: cargo,
    moneda: val.moneda,
    cuotaBase: cuotaBase,
    cuotaMensualTotalPrimera: cuotaBase + cargo,
    cuotaMensualPromedio,
    totalInteres,
    totalCargos,
    totalPagado,
    sobrecosto,
    sobrecostoPct: P > 0 ? (sobrecosto / P) * 100 : 0,
    rendimientoLiquidezAnual: val.rendimientoLiquidezAnual,
    interesGanadoLiquidez,
    liquidezFinal,
    costoNetoVsContado,
    convieneLiquidez: costoNetoVsContado < 0 // negativo = financiar sale mejor en este supuesto
  };

  return { schedule, summary, valid: v.ok, errors: v.errors, values: val };
}

/** Formatea moneda de forma segura. */
export function formatMoney(value, currency = "USD") {
  const n = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(n);
  } catch {
    // Fallback si la moneda no es reconocida
    return `${currency} ${n.toFixed(2)}`;
  }
}

export function formatPct(value, digits = 2) {
  const n = Number.isFinite(value) ? value : 0;
  return `${n.toFixed(digits)}%`;
}

/** ====== Persistencia URL ====== */
export function readParamsFromURL() {
  const params = new URLSearchParams(window.location.search);
  if ([...params.keys()].length === 0) return null;
  const get = (k) => params.get(k);
  return {
    monto: get("monto") ?? undefined,
    plazo: get("plazo") ?? undefined,
    tasaMensual: get("tasa") ?? undefined,
    tipoTasa: get("tipoTasa") ?? undefined,
    cargosFijosMensuales: get("cargos") ?? undefined,
    moneda: get("moneda") ?? undefined,
    rendimientoLiquidezAnual: get("rend") ?? undefined,
    filtroTipo: get("ftipo") ?? undefined,
    ordenar: get("orden") ?? undefined,
    buscar: get("q") ?? undefined
  };
}

export function writeParamsToURL(state) {
  const params = new URLSearchParams();
  params.set("monto", String(state.monto));
  params.set("plazo", String(state.plazo));
  params.set("tasa", String(state.tasaMensual));
  params.set("tipoTasa", String(state.tipoTasa));
  params.set("cargos", String(state.cargosFijosMensuales));
  params.set("moneda", String(state.moneda));
  params.set("rend", String(state.rendimientoLiquidezAnual));
  if (state.filtroTipo) params.set("ftipo", state.filtroTipo);
  if (state.ordenar) params.set("orden", state.ordenar);
  if (state.buscar) params.set("q", state.buscar);
  const newUrl = `${window.location.pathname}?${params.toString()}`;
  try {
    window.history.replaceState(null, "", newUrl);
  } catch {
    // Algunos navegadores bloquean replaceState en file://; no interrumpir el cálculo.
  }
  return window.location.href;
}

export function buildShareURL(state) {
  writeParamsToURL(state);
  return window.location.href;
}

/** ====== Historial (localStorage) ====== */
export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryEntry(entry) {
  const history = loadHistory();
  // Evitar duplicado consecutivo idéntico
  const last = history[0];
  const same = last &&
    last.monto === entry.monto &&
    last.plazo === entry.plazo &&
    last.tasaMensual === entry.tasaMensual &&
    last.tipoTasa === entry.tipoTasa &&
    last.cargosFijosMensuales === entry.cargosFijosMensuales &&
    last.moneda === entry.moneda;
  if (same) return history;
  const next = [entry, ...history].slice(0, HISTORY_LIMIT);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // localStorage puede fallar (modo privado estricto); ignorar silenciosamente
  }
  return next;
}

export function clearHistory() {
  try { localStorage.removeItem(HISTORY_KEY); } catch { /* noop */ }
  return [];
}

/** ====== Exportación ====== */
function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCSV(result) {
  const { summary, schedule } = result;
  const lines = [];
  lines.push("Resumen de cálculo");
  lines.push(`Moneda,${summary.moneda}`);
  lines.push(`Monto,${summary.monto}`);
  lines.push(`Plazo (meses),${summary.plazo}`);
  lines.push(`Tasa ingresada,${summary.tasaMensualInput}% ${summary.tipoTasa}`);
  lines.push(`Tasa mensual efectiva,${summary.tasaMensualEfectivaPct.toFixed(4)}%`);
  lines.push(`Cargos fijos mensuales,${summary.cargosFijosMensuales}`);
  lines.push(`Cuota base,${round2(summary.cuotaBase)}`);
  lines.push(`Cuota mensual total (primera),${round2(summary.cuotaMensualTotalPrimera)}`);
  lines.push(`Total intereses,${round2(summary.totalInteres)}`);
  lines.push(`Total cargos,${round2(summary.totalCargos)}`);
  lines.push(`Total pagado,${round2(summary.totalPagado)}`);
  lines.push(`Sobrecosto vs contado,${round2(summary.sobrecosto)}`);
  lines.push(`Sobrecosto (%),${summary.sobrecostoPct.toFixed(4)}%`);
  lines.push(`Rendimiento liquidez anual (%),${summary.rendimientoLiquidezAnual}`);
  lines.push(`Interés ganado liquidez (aprox),${round2(summary.interesGanadoLiquidez)}`);
  lines.push(`Costo neto vs contado (aprox),${round2(summary.costoNetoVsContado)}`);
  lines.push("");
  lines.push("Mes,Cuota base,Cargo fijo,Pago total,Interés,Capital,Balance");
  for (const row of schedule) {
    lines.push([
      row.mes,
      round2(row.cuotaBase),
      round2(row.cargoFijo),
      round2(row.pagoTotal),
      round2(row.interes),
      round2(row.capital),
      round2(row.balance)
    ].join(","));
  }
  downloadBlob(`amortizacion_${summary.moneda}_${summary.monto}_${summary.plazo}m.csv`, lines.join("\n"), "text/csv;charset=utf-8;");
}

export function exportTextSummary(result) {
  const { summary } = result;
  const m = (v) => formatMoney(v, summary.moneda);
  const text = [
    "Resumen de cálculo - CalculaCuotas",
    "==================================",
    `Monto: ${m(summary.monto)}`,
    `Plazo: ${summary.plazo} meses`,
    `Tasa: ${summary.tasaMensualInput}% ${summary.tipoTasa} (${summary.tasaMensualEfectivaPct.toFixed(4)}% mensual ef.)`,
    `Cargos fijos mensuales: ${m(summary.cargosFijosMensuales)}`,
    "",
    `Cuota base (sistema francés): ${m(summary.cuotaBase)}`,
    `Cuota mensual total (primera): ${m(summary.cuotaMensualTotalPrimera)}`,
    `Total intereses: ${m(summary.totalInteres)}`,
    `Total cargos: ${m(summary.totalCargos)}`,
    `Total pagado: ${m(summary.totalPagado)}`,
    `Sobrecosto vs contado: ${m(summary.sobrecosto)} (${summary.sobrecostoPct.toFixed(2)}%)`,
    "",
    "Comparación frente a liquidez (aprox.):",
    `Rendimiento anual supuesto: ${summary.rendimientoLiquidezAnual}%`,
    `Interés que podría ganar tu liquidez: ${m(summary.interesGanadoLiquidez)}`,
    `Costo neto de financiar vs pagar al contado: ${m(summary.costoNetoVsContado)}`,
    summary.convieneLiquidez
      ? "Interpretación: bajo este supuesto, financiar podría convenir frente a usar tu liquidez."
      : "Interpretación: bajo este supuesto, pagar al contado (o usar liquidez) parece más conveniente.",
    "",
    "Nota: cálculo informativo. No constituye asesoría financiera."
  ].join("\n");
  downloadBlob(`resumen_cuotas_${summary.moneda}_${summary.monto}_${summary.plazo}m.txt`, text, "text/plain;charset=utf-8;");
}
