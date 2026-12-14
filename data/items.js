/**
 * Catálogo de opciones de financiación.
 * Edita este archivo para agregar, quitar o actualizar opciones.
 * - tasaMensual: tasa efectiva mensual en % (ej. 2.1 = 2,1% mensual). Usa 0 para planes sin interés.
 * - cargosFijosMensuales: costos fijos por periodo (seguros, administración, etc.) en la moneda elegida.
 * - affiliateUrl: enlace de afiliado (centralizado aquí para fácil mantenimiento).
 * - score: puntuación editorial/referencia (0-100).
 */

export const AFFILIATE_DISCLOSURE =
  "Transparencia: algunos enlaces son de afiliado. Si contratas a través de ellos, podemos recibir una comisión sin costo extra para ti. Esto no afecta tus resultados de cálculo, que se basan en las cifras que ingresas.";

export const AFFILIATE_TAG = "ref=calculacuotas";

export function withAffiliateTag(url) {
  if (!url) return "#";
  const joiner = url.includes("?") ? "&" : "?";
  // Evita duplicar el tag si ya existe
  if (url.includes(AFFILIATE_TAG)) return url;
  return `${url}${joiner}${AFFILIATE_TAG}`;
}

export const items = [
  {
    id: "tc-digital-flex",
    name: "Tarjeta Digital Flex",
    provider: "Banco Andino",
    tipo: "Tarjeta de crédito",
    tasaMensual: 1.85,
    cargosFijosMensuales: 4.9,
    plazoMinMeses: 2,
    plazoMaxMeses: 48,
    montoMin: 100,
    montoMax: 15000,
    score: 78,
    destacado: true,
    pros: ["Aprobación rápida 100% online", "Cuota fija predecible (sistema francés)", "Sin penalidad por pago anticipado"],
    contras: ["Tasa media-alta si te retrasas", "Cargo fijo mensual por administración"],
    affiliateUrl: "https://ejemplo.com/banco-andino/tc-flex"
  },
  {
    id: "prestamo-personal-claro",
    name: "Préstamo Personal Claro",
    provider: "Financiera Sol",
    tipo: "Préstamo personal",
    tasaMensual: 1.45,
    cargosFijosMensuales: 0,
    plazoMinMeses: 6,
    plazoMaxMeses: 60,
    montoMin: 500,
    montoMax: 30000,
    score: 84,
    destacado: true,
    pros: ["Tasa competitiva para plazos largos", "Sin cargos fijos mensuales", "Monto máximo alto"],
    contras: ["Desembolso puede tardar 24-48 h", "Requiere historial crediticio"],
    affiliateUrl: "https://ejemplo.com/financiera-sol/prestamo-claro"
  },
  {
    id: "cuotas-tienda-cero",
    name: "Plan Cuotas Sin Interés",
    provider: "TiendaNova",
    tipo: "Financiación de tienda",
    tasaMensual: 0,
    cargosFijosMensuales: 2.5,
    plazoMinMeses: 3,
    plazoMaxMeses: 12,
    montoMin: 50,
    montoMax: 3000,
    score: 88,
    destacado: true,
    pros: ["0% de interés real", "Ideal para compras medianas", "Proceso simple en tienda"],
    contras: ["Plazo máximo corto (12 meses)", "Cargo fijo pequeño por gestión", "Solo para productos de la tienda"],
    affiliateUrl: "https://ejemplo.com/tiendanova/cuotas-cero"
  },
  {
    id: "bnpl-ligero",
    name: "Compra Ahora, Paga Después Ligero",
    provider: "PagoSimple",
    tipo: "BNPL",
    tasaMensual: 0,
    cargosFijosMensuales: 0,
    plazoMinMeses: 2,
    plazoMaxMeses: 4,
    montoMin: 20,
    montoMax: 800,
    score: 91,
    destacado: false,
    pros: ["Sin interés ni cargos fijos", "Muy fácil de usar", "Bueno para compras pequeñas"],
    contras: ["Monto y plazo muy limitados", "Penalidad alta por mora"],
    affiliateUrl: "https://ejemplo.com/pagosimple/bnpl"
  },
  {
    id: "prestamo-express-ya",
    name: "Préstamo Express Ya",
    provider: "CréditoRápido",
    tipo: "Préstamo personal",
    tasaMensual: 2.9,
    cargosFijosMensuales: 9.9,
    plazoMinMeses: 3,
    plazoMaxMeses: 24,
    montoMin: 100,
    montoMax: 5000,
    score: 52,
    destacado: false,
    pros: ["Desembolso en minutos", "Requisitos mínimos", "Útil para emergencias"],
    contras: ["Tasa y cargos elevados", "Costo total alto en plazos largos"],
    affiliateUrl: "https://ejemplo.com/creditorapido/express"
  },
  {
    id: "tc-viajera-millas",
    name: "Tarjeta Viajera Millas",
    provider: "Banco Pacífico",
    tipo: "Tarjeta de crédito",
    tasaMensual: 2.1,
    cargosFijosMensuales: 6.5,
    plazoMinMeses: 2,
    plazoMaxMeses: 36,
    montoMin: 100,
    montoMax: 12000,
    score: 72,
    destacado: false,
    pros: ["Acumula millas en compras", "Red de comercios amplia", "Difiere en cuotas fácilmente"],
    contras: ["Tasa por encima del promedio", "Cuota de manejo mensual"],
    affiliateUrl: "https://ejemplo.com/banco-pacifico/viajera"
  },
  {
    id: "credito-auto-fijo",
    name: "Crédito Consumo Tasa Fija",
    provider: "Cooperativa Unión",
    tipo: "Préstamo personal",
    tasaMensual: 1.15,
    cargosFijosMensuales: 3.0,
    plazoMinMeses: 12,
    plazoMaxMeses: 72,
    montoMin: 1000,
    montoMax: 50000,
    score: 86,
    destacado: false,
    pros: ["De las tasas más bajas del catálogo", "Plazos largos para montos grandes", "Cuota estable"],
    contras: ["Monto mínimo alto", "Trámite más formal (presencial/híbrido)"],
    affiliateUrl: "https://ejemplo.com/coop-union/consumo-fijo"
  },
  {
    id: "tienda-tech-12",
    name: "Financiación Tech 12",
    provider: "ElectroMundo",
    tipo: "Financiación de tienda",
    tasaMensual: 0.99,
    cargosFijosMensuales: 0,
    plazoMinMeses: 3,
    plazoMaxMeses: 18,
    montoMin: 80,
    montoMax: 6000,
    score: 80,
    destacado: false,
    pros: ["Tasa baja para electrónica", "Sin cargos fijos", "Plazo flexible hasta 18 meses"],
    contras: ["Solo aplica a categoría tecnología", "Monto máximo limitado"],
    affiliateUrl: "https://ejemplo.com/electromundo/tech-12"
  }
];

export const TIPOS = ["Todos", "Tarjeta de crédito", "Préstamo personal", "Financiación de tienda", "BNPL"];
