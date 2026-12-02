// La descripción de una publicación: se escribe con formato (negrita, cursiva, subtítulos,
// listas y enlaces) y se guarda como HTML. Acá está la ÚNICA lista de lo que se permite: se
// limpia al guardar en HL y otra vez al mostrar en el sitio, que es la barrera de verdad.
// COPIA de `src/lib/tienda/descripcion.ts` del repo de HL: si cambia allá, se copia acá.
// Puro, sin DOM: corre igual en el navegador y en el servidor.
//
// Las descripciones anteriores (y lo que se trae de ML) son texto plano: `descripcionHtml`
// las convierte al vuelo, sin migrar nada.

const PERMITIDAS = new Set(['p', 'br', 'strong', 'em', 'h3', 'ul', 'ol', 'li', 'a']);
/** Etiquetas que se aceptan con otro nombre. */
const EQUIVALE: Record<string, string> = {
	b: 'strong',
	i: 'em',
	h1: 'h3',
	h2: 'h3',
	h4: 'h3',
	h5: 'h3',
	h6: 'h3',
	div: 'p'
};
/** Etiquetas que se van con todo lo que tienen adentro. */
const CON_CONTENIDO =
	/<(script|style|iframe|object|embed|noscript|template|svg|math)\b[\s\S]*?<\/\1\s*>/gi;
const ETIQUETA = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;

const escapar = (t: string) =>
	t
		.replace(/&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
const escaparTodo = (t: string) =>
	t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function enlace(atributos: string): string | null {
	const m = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(atributos);
	const href = (m?.[1] ?? m?.[2] ?? m?.[3] ?? '').trim();
	if (!/^(https?:\/\/|mailto:|tel:)/i.test(href)) return null;
	return href
		.replace(/&(?!amp;)/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;');
}

/** ¿El texto ya tiene formato (viene del editor) o es texto plano? */
export function esHtml(texto: string): boolean {
	return /<\/?(p|br|strong|em|b|i|h[1-6]|ul|ol|li|a|div)\b[^>]*>/i.test(texto);
}

/**
 * Deja sólo las etiquetas permitidas, sin atributos (salvo el `href` de un enlace, que tiene
 * que ser http, https, mailto o tel). Lo demás se quita y queda su texto.
 */
export function limpiarHtml(html: string): string {
	const sinPeligro = html.replace(/<!--[\s\S]*?-->/g, '').replace(CON_CONTENIDO, '');
	let salida = '';
	let desde = 0;
	/** Los `<a>` abiertos: true si se aceptó (hay que cerrarlo), false si se descartó. */
	const enlaces: boolean[] = [];
	for (const m of sinPeligro.matchAll(ETIQUETA)) {
		salida += escapar(sinPeligro.slice(desde, m.index));
		desde = m.index + m[0].length;
		const cierre = m[0].startsWith('</');
		const nombre = EQUIVALE[m[1].toLowerCase()] ?? m[1].toLowerCase();
		if (!PERMITIDAS.has(nombre)) continue;
		if (nombre === 'br') {
			if (!cierre) salida += '<br>';
		} else if (nombre === 'a') {
			if (cierre) {
				if (enlaces.pop()) salida += '</a>';
			} else {
				const href = enlace(m[2]);
				enlaces.push(!!href);
				if (href) salida += `<a href="${href}" target="_blank" rel="noopener nofollow">`;
			}
		} else salida += cierre ? `</${nombre}>` : `<${nombre}>`;
	}
	salida += escapar(sinPeligro.slice(desde));
	while (enlaces.pop()) salida += '</a>';
	// Párrafos vacíos que deja el editor.
	return salida.replace(/<p>(\s|<br>)*<\/p>/g, '').trim();
}

const VINETA = /^\s*(?:[•●▪◦‣✔✓➤►*·]|[-–—](?=\s))\s*/;

/** Texto plano (el de ML, o una descripción vieja) → párrafos y listas. */
export function textoAHtml(plano: string): string {
	const bloques: string[] = [];
	let parrafo: string[] = [];
	let lista: string[] = [];
	const cerrar = () => {
		if (parrafo.length) bloques.push(`<p>${parrafo.join('<br>')}</p>`);
		if (lista.length) bloques.push(`<ul>${lista.map((l) => `<li>${l}</li>`).join('')}</ul>`);
		parrafo = [];
		lista = [];
	};
	for (const cruda of plano.replace(/\r\n?/g, '\n').split('\n')) {
		const linea = cruda.trim();
		if (!linea) {
			cerrar();
			continue;
		}
		if (VINETA.test(linea)) {
			if (parrafo.length) cerrar();
			const item = escaparTodo(linea.replace(VINETA, '').trim());
			if (item) lista.push(item);
		} else {
			if (lista.length) cerrar();
			parrafo.push(escaparTodo(linea));
		}
	}
	cerrar();
	return bloques.join('');
}

/** La descripción lista para mostrar o para abrir en el editor, venga como venga. */
export function descripcionHtml(texto: string | null | undefined): string {
	const t = (texto ?? '').trim();
	if (!t) return '';
	return esHtml(t) ? limpiarHtml(t) : textoAHtml(t);
}

/** El texto sin formato: para buscar, para el resumen y para saber si está vacía. */
export function textoPlano(texto: string | null | undefined): string {
	return (texto ?? '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(CON_CONTENIDO, '')
		.replace(/<\/(p|li|h[1-6]|div|ul|ol)\s*>|<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/&nbsp;/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/[ \t]+/g, ' ')
		.replace(/\n\s*\n+/g, '\n')
		.trim();
}
