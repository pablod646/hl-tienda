# hl-tienda

Tienda online de Herramientas Litoral.

- `main` (producción) sólo redirige a la tienda de MercadoLibre, con el `vercel.json` de esa rama.
- `prototipo` es el diseño de la tienda con **datos inventados** (`src/lib/datos.ts`): no lee la
  base ni cobra. En esta rama el `vercel.json` no redirige, para poder ver la vista previa.
  **No mergear a `main` tal cual**: sacaría la redirección del sitio real.

Stack: SvelteKit 2 + Svelte 5 (runes) + TaishoDS (los dos tarballs de `vendor/`, igual que HL),
Node 26. Las tablas, vistas y funciones de la tienda se crean en el repo `hl`, no acá.

```sh
npm install
npm run dev
npm run check
```
