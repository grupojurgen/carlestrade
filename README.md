# CarlesTrade · Operations Studio (v2.0)

Plataforma web interactiva de entrenamiento práctico en comercio exterior y aduanas (Perú), construida con **Vite + TypeScript + JSON validados con Zod + Vitest**.

La versión anterior de archivo único (**v1.4.0**) se conserva intacta y accesible en [`legacy/index.html`](legacy/index.html).

---

## Módulos incluidos

- **Operaciones:**
  - **Operación integral DAM (`IMP-2026-001`):** 6 etapas encadenadas (con corrección de B/L V1→V2) + borrador DAM imprimible.
  - **Taller de documentos:** 3 formatos construibles e imprimibles (*Commercial Invoice*, *Packing List*, *Shipping Instructions*).
  - **Biblioteca de expedientes (`ORD-01` a `ORD-20`):** 20 expedientes (Intermedio, Avanzado y Experto) con documentos simulados, marcado de datos sospechosos, 3 modos de reloj, chat operativo a los 25 s, impacto económico y **Turno semanal**.
  - **Turno en el Callao:** bandeja diaria determinística de 5 expedientes (jornada `08:00–16:00` en 30 min reales).
  - **Canal de Control:** reto de 60 s (o práctica sin reloj) para detectar inconsistencias documentarias.
  - **Escenarios guiados de despacho:** casos paso a paso con línea de tiempo e incidencias críticas.
- **Academia:**
  - **6 rutas de aprendizaje (`doc`, `inc`, `val`, `clas`, `tax`, `log`):** 30 microlecciones interactivas, 24 demostraciones guiadas sobre documentos reales, generador procedural de variantes por semilla y Diagnóstico inicial.
  - **Simulador y Explorador de Incoterms® 2020:** cadena visual de costos, riesgos y trámites para las 11 reglas + 6 casos prácticos.
  - **Valoración aduanera y tributos:** 6 ejercicios con desglose en cascada + **Calculadora libre** (CIF, Art. 8, Ad Valorem, ISC, antidumping, IGV/IPM Ley 32387, redondeo SUNAT RECA-PG.03 y percepción).
- **Recursos, Desempeño y Sistema:**
  - **Glosario bilingüe EN / ES:** 181 términos base + términos propios + consulta modal rápida.
  - **Herramientas:** Calculadora aritmética flotante, tabla de tasas 2025–2029 y enlaces a portales oficiales (SUNAT, VUCE, MINCETUR).
  - **Evidencias y LinkedIn:** Radar SVG de 8 competencias, Rango por mérito, Historial inmutable, Logros y **Tarjeta LinkedIn PNG 1200×1200**.
  - **Modo Investigación (`can()`):** aislamiento estricto por `participantId`, ocultamiento de soluciones/pistas/gamificación y exportación **CSV por ítem para tesis** y **respaldo JSON**.

---

## Comandos locales

```bash
npm install        # Instala dependencias
npm run dev        # Servidor local de desarrollo (http://localhost:5173/)
npm test           # Ejecuta todas las pruebas unitarias (Vitest)
npm run validate   # Valida todos los archivos JSON contra sus esquemas Zod
npm run schemas    # Regenera los JSON Schemas en src/data/schemas/
npm run build      # Verifica tipos (tsc), valida JSON y genera dist/
npm run preview    # Previsualiza la build de producción en local
```

---

## Cómo agregar nuevos casos o contenido (sin tocar código)

Todos los datos viven en `src/data/` y se cargan automáticamente con `import.meta.glob`. Para agregar contenido nuevo:

1. **Expediente del banco (`ORD-21` en adelante):** agrega `src/data/bank/cases/21.json` siguiendo `src/data/schemas/bank-case.schema.json`.
2. **Caso de Incoterms 2020:** agrega `src/data/incoterms/cases/07-nombre.json` siguiendo `src/data/schemas/incoterm-case.schema.json`.
3. **Ejercicio de Valoración:** agrega `src/data/valuation/exercises/07-nombre.json` siguiendo `src/data/schemas/valuation-exercise.schema.json`.
4. **Escenario de Despacho:** agrega `src/data/clearance/scenarios/05-nombre.json` siguiendo `src/data/schemas/clearance-scenario.schema.json`.
5. **Microlección o Demo en Academia:** agrega un elemento en `lessons` o `demos` dentro de `src/data/academy/routes/<ruta>.json`.
6. **Término en el Glosario base:** agrega un objeto en `src/data/glossary/base.json`.

Después de editar o agregar cualquier archivo, ejecuta:

```bash
npm run validate && npm test
```

Si falta un campo obligatorio, un código Incoterm es inválido o una respuesta `select` no está entre sus opciones, `npm run validate` indicará el archivo y la ruta exacta del error.

---

## Publicación en GitHub Pages (`https://grupojurgen.github.io/carlestrade/`)

El proyecto incluye el workflow automático [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) y `vite.config.ts` ya configura `base: '/carlestrade/'` cuando corre en GitHub Actions (incluyendo `dist/legacy/index.html`).

Pasos para publicar por primera vez:

1. En GitHub, ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
2. Conecta tu repositorio local si aún no tiene `origin`:
   ```bash
   git remote add origin https://github.com/grupojurgen/carlestrade.git
   ```
3. Haz commit de los cambios y sube la rama `main`:
   ```bash
   git push -u origin main
   ```
4. GitHub Actions ejecutará automáticamente `npm test`, `npm run build` y publicará `dist/` en `https://grupojurgen.github.io/carlestrade/`.
