# CalculaCuotas — Calculadora de cuotas, amortización y comparación

Proyecto frontend estático (sin backend, sin registro) para simular compras a crédito/cuotas y comparar opciones de financiación. Está pensado como una utilidad gratuita con potencial de monetización por afiliación y buen soporte SEO.

## Qué incluye

- **Calculadora arriba del fold**: monto, plazo, tasa (mensual/anual), cargos fijos mensuales y rendimiento de liquidez.
- **Motor financiero (sistema francés)**: cuota base constante, intereses, cargos, total pagado y sobrecosto vs. contado.
- **Comparación crédito vs. liquidez**: estimación aproximada de si conviene financiar manteniendo la liquidez invertida.
- **Tabla de amortización** mes a mes (con opción de ver todos los meses).
- **Catálogo filtrable** (8 opciones realistas) conectado al cálculo: recalcula cuota/total para tu monto y plazo.
- **Comparador lado a lado** de hasta 3 opciones.
- **Historial** en `localStorage`.
- **Exportación**: CSV (amortización completa) y resumen en texto.
- **Enlace compartible**: el estado se guarda en parámetros de la URL.
- **SEO**: metadatos, contenido FAQ y `JSON-LD` (`WebApplication` + `FAQPage`).
- **Divulgación de afiliados** visible y enlaces con `rel="nofollow sponsored noopener"`.

## Estructura

```text
/
├─ index.html          # UI, contenido SEO, JSON-LD y maquetado
├─ styles.css          # Estilos responsivos (móvil/escritorio)
├─ data/
│  └─ items.js         # Catálogo de opciones + configuración de afiliados
├─ js/
│  ├─ calculator.js    # Motor de cálculo, validación, URL, historial, exportación
│  └─ app.js           # Lógica de UI: render, filtros, comparador, eventos
└─ README.md
```

## Ejecutar en local

Como el proyecto usa **ES modules** (`type="module"`), debes servirlo con un servidor local (no abrir el HTML con doble clic en `file://`, porque el navegador puede bloquear los imports).

### Opción A — VS Code (recomendada, sin instalar nada extra)
1. Instala la extensión **Live Server**.
2. Abre la carpeta del proyecto en VS Code.
3. Clic derecho en `index.html` → **Open with Live Server**.

### Opción B — Node.js (si lo tienes instalado)
```bash
npx serve .
```
Luego abre la URL que te indique (por ejemplo `http://localhost:3000`).

### Opción C — Python (si lo tienes instalado)
```bash
python -m http.server 8000
```
Luego abre `http://localhost:8000`.

## Cómo editar

### 1) Catálogo y enlaces de afiliado (`data/items.js`)
Cada opción tiene esta forma:
```js
{
  id: "mi-opcion",
  name: "Nombre del producto",
  provider: "Entidad",
  tipo: "Préstamo personal", // debe coincidir con TIPOS
  tasaMensual: 1.5,          // % mensual (0 si es sin interés)
  cargosFijosMensuales: 0,   // monto fijo mensual
  plazoMinMeses: 6,
  plazoMaxMeses: 36,
  montoMin: 100,
  montoMax: 10000,
  score: 80,                 // 0-100 (referencia editorial)
  destacado: false,
  pros: ["..."],
  contras: ["..."],
  affiliateUrl: "https://tu-enlace-de-afiliado.com/..."
}
```

- **Tag de afiliado global**: cambia `AFFILIATE_TAG` en `data/items.js` para añadir/ajustar el parámetro que se anexa a los enlaces.
- **Divulgación**: edita `AFFILIATE_DISCLOSURE` en el mismo archivo (se muestra en el catálogo y en el footer).
- **Tipos de filtro**: edita el arreglo `TIPOS`.

### 2) Fórmulas y reglas de cálculo (`js/calculator.js`)
- `cuotaFrances(P, i, n)`: cuota base (sistema francés).  
- `calculateAmortization(input)`: genera la tabla y el resumen (intereses, cargos, total, sobrecosto).
- `tasaMensualDecimal(...)`: conversión de tasa (si eliges anual, se convierte a mensual de forma nominal: anual/12).
- `validateInputs(...)`: límites y validaciones (ej. plazo 1–360 meses).
- La comparación con liquidez usa un supuesto simple de rendimiento mensual sobre el saldo mientras se pagan cuotas (aproximación, documentada en la UI).

> Nota: los resultados son orientativos. Ajusta las fórmulas si necesitas convención efectiva anual, seguros obligatorios, comisiones de apertura, etc.

### 3) Textos/SEO (`index.html`)
- Edita `<title>`, meta `description`, OG tags y el bloque `JSON-LD`.
- Actualiza la URL canónica/`url` del JSON-LD (`https://tudominio.com/`) por tu dominio real al publicar.
- La sección FAQ alimenta el marcado `FAQPage`.

### 4) Estilos (`styles.css`)
- Variables de color y tipografía en `:root`.
- Diseño responsivo con CSS Grid/Flex; sin dependencias externas (solo fuente de Google Fonts).

## Despliegue gratuito

Es un sitio estático: puedes desplegarlo tal cual.

### Vercel
1. Sube el proyecto a un repositorio en GitHub.
2. En [vercel.com](https://vercel.com) → **Add New Project** → importa el repo.
3. Framework preset: **Other**. No necesitas build command ni output directory.
4. Deploy. (También puedes usar `vercel` CLI en la carpeta.)

### Netlify
1. Sube el repo a GitHub.
2. En [netlify.com](https://netlify.com) → **Add new site** → **Import an existing project**.
3. Build command: *(vacío)*. Publish directory: `.` (la raíz).
4. Deploy. Alternativa rápida: arrastra la carpeta al área de "Deploy manually".

### Cloudflare Pages
1. Sube el repo a GitHub/GitLab.
2. En Cloudflare Dashboard → **Pages** → **Create a project** → conecta el repo.
3. Framework preset: **None**. Build command: *(vacío)*. Build output directory: `.`.
4. Deploy.

## Notas importantes

- **Sin asesoría financiera**: la herramienta es informativa. Los términos reales varían por entidad (comisiones, seguros, impuestos, mora, tasa efectiva).
- **Privacidad**: los cálculos se hacen en el navegador. El historial se guarda solo en `localStorage` del dispositivo.
- **Afiliados**: mantén la divulgación visible y actualiza los enlaces en `data/items.js`.
- **Moneda**: el campo acepta códigos ISO (USD, EUR, MXN, COP...). Si el código no es reconocido, se muestra un fallback de formato.
