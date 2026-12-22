# hl-tienda

Tienda online de Herramientas Litoral.

- `main` (producción) sólo redirige a la tienda de MercadoLibre, con el `vercel.json` de esa rama.
- `prototipo` es la tienda. Con las variables de `.env.example` lee el catálogo de la base de HL
  y **compra de verdad**: el pedido y el cobro los hace el servidor de HL (`HL_URL`), al que se
  le habla con la clave del sitio (`src/lib/server/hl.ts`). Sin variables muestra **datos
  inventados** (`src/lib/datos.ts`) y no deja pagar. En esta rama el `vercel.json` no redirige, para poder ver la vista previa.
  **No mergear a `main` tal cual**: sacaría la redirección del sitio real.

Stack: SvelteKit 2 + Svelte 5 (runes) + TaishoDS (los dos tarballs de `vendor/`, igual que HL),
Node 26. Las tablas, vistas y funciones de la tienda se crean en el repo `hl`, no acá.

```sh
npm install
npm run dev
npm run check
```

## Google (indexación)

- **`PUBLIC_SITIO_URL`** es el dominio definitivo (`https://…`, sin barra al final). Se carga
  **sólo en Production y sólo el día que se abre la tienda**. Mientras falte —o si se entra por
  otro dominio, como un alias de Vercel— todo se sirve con `x-robots-tag: noindex` y
  `/robots.txt` cierra el paso (`src/hooks.server.ts`, `src/lib/sitio.ts`).
- Con la variable: `/robots.txt` deja afuera carrito, pago, pedidos y cuenta y apunta a
  `/sitemap.xml`, que se arma del catálogo (inicio, categorías y marcas con stock y cada
  producto).
- Un producto que no existe o se pausó contesta **404** (`p/[slug]/+page.server.ts`).
- Del buscador se indexan sólo `/buscar` y cada categoría o subcategoría
  (`/buscar?cat=…[&sub=…]`); cualquier otro filtro, orden o texto va con `noindex`.
- **Cada marca con stock tiene su página** (`/marca/<marca>`, índice en `/marcas`), que sí se
  indexa: es una sola por marca, con título y descripción propios. El filtro `?marca=` del
  buscador sigue con `noindex`. Una marca sin nada en stock contesta 404.
- La ficha lleva los datos estructurados del producto (`src/lib/ficha.ts`, testeado: modelo,
  ficha técnica, precio —el principal de la página, el de Mercado Pago— con su vigencia, stock y
  los 10 días de devolución; el envío no se declara, depende del destino) y las migas. **Descripción,
  especificaciones y condiciones van siempre escritas en la página**, nunca en pestañas ni
  plegadas: lo que no está en el HTML, Google no lo lee.
- Al abrir: dar de alta el dominio en Google Search Console y enviarle `/sitemap.xml`.
