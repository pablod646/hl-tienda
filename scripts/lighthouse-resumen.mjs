// Arma la tabla de resultados de Lighthouse (ver .github/workflows/lighthouse.yml) a partir de
// los informes que deja `lhci collect` en `.lighthouseci/`, y termina con error si alguna página
// queda por debajo de los mínimos.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/** Lo mínimo aceptable de cada nota (de 0 a 100). Por debajo, la corrida sale en rojo. */
const MINIMOS = { performance: 60, accessibility: 90, 'best-practices': 90, seo: 90 };
const NOMBRES = {
	performance: 'Velocidad',
	accessibility: 'Accesibilidad',
	'best-practices': 'Buenas prácticas',
	seo: 'SEO'
};

const carpeta = '.lighthouseci';
const informes = existsSync(carpeta)
	? readdirSync(carpeta)
			.filter((f) => /^lhr-.*\.json$/.test(f))
			.map((f) => JSON.parse(readFileSync(`${carpeta}/${f}`, 'utf8')))
	: [];
if (informes.length === 0) {
	console.log('## Lighthouse\n\nNo se pudo medir ninguna página.');
	process.exit(1);
}

// Cada página se mide más de una vez: vale la mejor velocidad (la red del servidor de pruebas
// varía) y, de las demás notas, la de esa misma medición.
const porPagina = new Map();
for (const i of informes) {
	const url = i.finalDisplayedUrl ?? i.requestedUrl;
	const antes = porPagina.get(url);
	if (!antes || i.categories.performance.score > antes.categories.performance.score)
		porPagina.set(url, i);
}

const nota = (i, k) => Math.round((i.categories[k]?.score ?? 0) * 100);
const segundos = (i, id) => {
	const v = i.audits[id]?.numericValue;
	return v === undefined ? '—' : `${(v / 1000).toFixed(1).replace('.', ',')} s`;
};
const claves = Object.keys(MINIMOS);
const bajas = [];
const filas = [...porPagina].map(([url, i]) => {
	const celdas = claves.map((k) => {
		const n = nota(i, k);
		if (n < MINIMOS[k])
			bajas.push(`${new URL(url).pathname}: ${NOMBRES[k]} ${n} (mínimo ${MINIMOS[k]})`);
		return n < MINIMOS[k] ? `**${n}** ⚠️` : String(n);
	});
	const ruta = new URL(url).pathname + new URL(url).search;
	return `| \`${ruta}\` | ${celdas.join(' | ')} | ${segundos(i, 'largest-contentful-paint')} | ${segundos(i, 'total-blocking-time')} |`;
});

console.log('## Lighthouse (celular)\n');
console.log(
	`| Página | ${claves.map((k) => NOMBRES[k]).join(' | ')} | Imagen principal | Bloqueo |`
);
console.log(`|---|${claves.map(() => '---:').join('|')}|---:|---:|`);
console.log(filas.join('\n'));
console.log(
	'\nNotas de 0 a 100. «Imagen principal»: cuánto tarda en verse lo más grande de la pantalla (bien: hasta 2,5 s). ' +
		'«Bloqueo»: cuánto tiempo la página no responde mientras carga. Los informes completos están en el adjunto «lighthouse».'
);
if (bajas.length > 0) {
	console.log(`\n### Por debajo del mínimo\n\n${bajas.map((b) => `- ${b}`).join('\n')}`);
	process.exit(1);
}
