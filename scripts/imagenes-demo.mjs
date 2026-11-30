// Genera las fotos INVENTADAS del prototipo (static/img/demo): un fondo de color con el dibujo
// de la herramienta. Son sólo para ver el diseño andando; se borran cuando haya fotos reales.
//   node scripts/imagenes-demo.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SALIDA = 'static/img/demo';
mkdirSync(SALIDA, { recursive: true });

// slug del producto → [ícono de lucide, tono (0-360)]
const PRODUCTOS = {
	'taladro-percutor-13mm': ['drill', 28],
	'amoladora-angular-115mm': ['disc-3', 200],
	'atornillador-inalambrico-12v': ['drill', 150],
	'sierra-circular-185mm': ['circle-dot-dashed', 0],
	'martillo-carpintero-16oz': ['hammer', 35],
	'juego-llaves-combinadas-12pz': ['wrench', 215],
	'pinza-universal-8': ['scissors', 350],
	'cinta-metrica-8m': ['ruler', 48],
	'nivel-aluminio-60cm': ['ruler-dimension-line', 95],
	'caja-herramientas-19': ['briefcase-business', 20],
	'compresor-50l': ['gauge', 260],
	'hidrolavadora-1800w': ['droplets', 190],
	'soldadora-inverter-200a': ['zap', 300],
	'escalera-aluminio-6-escalones': ['align-justify', 170],
	'lijadora-orbital-240w': ['vibrate', 120],
	'set-destornilladores-8pz': ['pen-tool', 240],
	'bordeadora-1000w': ['fan', 80],
	'guantes-trabajo-nitrilo': ['hand', 10]
};

function trazos(icono) {
	const svg = readFileSync(`node_modules/lucide-static/icons/${icono}.svg`, 'utf8');
	return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

// Tres «tomas» por producto: mismo dibujo, otro encuadre y otra luz.
const TOMAS = [
	{ escala: 14, giro: 0, luz: [92, 72] },
	{ escala: 19, giro: -18, luz: [88, 62] },
	{ escala: 11, giro: 14, luz: [95, 80] }
];

for (const [slug, [icono, tono]] of Object.entries(PRODUCTOS)) {
	const dibujo = trazos(icono);
	TOMAS.forEach((t, i) => {
		const lado = 24 * t.escala;
		const origen = (800 - lado) / 2;
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
<defs>
<radialGradient id="f" cx="35%" cy="30%" r="90%">
<stop offset="0" stop-color="hsl(${tono} 85% ${t.luz[0]}%)"/>
<stop offset="1" stop-color="hsl(${(tono + 25) % 360} 80% ${t.luz[1]}%)"/>
</radialGradient>
</defs>
<rect width="800" height="800" fill="url(#f)"/>
<ellipse cx="400" cy="650" rx="230" ry="26" fill="hsl(${tono} 60% 30% / 0.18)"/>
<g transform="translate(${origen} ${origen}) rotate(${t.giro} ${lado / 2} ${lado / 2}) scale(${t.escala})" fill="none" stroke="hsl(${tono} 70% 22%)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${dibujo}</g>
</svg>
`;
		writeFileSync(`${SALIDA}/${slug}-${i + 1}.svg`, svg);
	});
}
console.log(`${Object.keys(PRODUCTOS).length * TOMAS.length} imágenes en ${SALIDA}`);
