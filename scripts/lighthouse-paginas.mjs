// Las páginas que mide Lighthouse (ver .github/workflows/lighthouse.yml): las fijas y, del mapa
// del sitio, la primera categoría, la primera marca y la primera ficha de producto.
//
//   node scripts/lighthouse-paginas.mjs https://www.ejemplo.com.ar
const sitio = (process.argv[2] ?? '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(sitio)) {
	console.error('Falta la dirección del sitio.');
	process.exit(1);
}

const paginas = [`${sitio}/`, `${sitio}/buscar`, `${sitio}/marcas`];
try {
	const res = await fetch(`${sitio}/sitemap.xml`);
	const xml = res.ok ? await res.text() : '';
	// Las direcciones del mapa llevan el dominio definitivo: se miden en el sitio pedido.
	const rutas = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
		const u = new URL(m[1].replace(/&amp;/g, '&'));
		return u.pathname + u.search;
	});
	const primera = (prueba) => rutas.find(prueba);
	for (const r of [
		primera((x) => x.startsWith('/buscar?cat=')),
		primera((x) => x.startsWith('/marca/')),
		primera((x) => x.startsWith('/p/'))
	])
		if (r) paginas.push(sitio + r);
} catch {
	// Sin mapa del sitio se miden sólo las fijas.
}
console.log(paginas.join('\n'));
