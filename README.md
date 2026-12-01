# hl-tienda

Tienda online de Herramientas Litoral.

- `main` (producción) muestra una página «Estamos armando nuestra tienda» con un botón a la tienda
  de MercadoLibre (https://www.mercadolibre.com.ar/tienda/herramientas-litoral). Es HTML estático
  en `public/`, sin build: `vercel.json` sirve esa carpeta y manda cualquier ruta a `index.html`
  (los links viejos no dan 404). La miniatura al compartir es `public/og.png`.
- `prototipo` es el diseño de la tienda. **No mergear a `main` tal cual**: al salir la tienda se
  reemplaza esta página entera (y el `vercel.json` de `main`).
