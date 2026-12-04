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
