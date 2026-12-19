// ─── Las páginas de ayuda: envíos, cambios y garantía ───
//
// Los textos se escriben en HL y el sitio los pide a `/api/tienda/ayuda`. Se guardan un minuto,
// como el catálogo; si HL no contesta se muestra la última copia buena. El HTML se limpia ACÁ
// otra vez (`limpiarAyuda`), aunque HL ya lo haya limpiado: ésta es la barrera de verdad.
import { limpiarAyuda } from '$lib/ayuda';
import { textoPlano } from '$lib/descripcion';
import { hl } from './hl';

export const PAGINAS_AYUDA = ['envios', 'cambios', 'garantia'] as const;
export type ClaveAyuda = (typeof PAGINAS_AYUDA)[number];
export const esPaginaAyuda = (p: string): p is ClaveAyuda =>
	(PAGINAS_AYUDA as readonly string[]).includes(p);

export type PaginaAyuda = { titulo: string; bajada: string; html: string };
export type Ayuda = {
	/** Una página que HL no mandó, o que vino vacía, no está. */
	paginas: Partial<Record<ClaveAyuda, PaginaAyuda>>;
	/** Cuándo se tocaron los textos por última vez (fecha ISO), si HL lo dice. */
	actualizado: string | null;
};

let guardada: { hasta: number; valor: Ayuda } | null = null;
let ultimaBuena: Ayuda | null = null;

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function leerPagina(dato: unknown): PaginaAyuda | null {
	const d = (dato ?? {}) as Record<string, unknown>;
	const titulo = texto(d.titulo, 200);
	const html = typeof d.html === 'string' ? limpiarAyuda(d.html) : '';
	// Sin título o sin texto no hay página que mostrar.
	if (!titulo || !textoPlano(html)) return null;
	return { titulo, bajada: texto(d.bajada, 400), html };
}

function leerRespuesta(cuerpo: unknown): Ayuda | null {
	const c = (cuerpo ?? {}) as { paginas?: Record<string, unknown>; actualizado?: unknown };
	if (!c.paginas || typeof c.paginas !== 'object') return null;
	const paginas: Ayuda['paginas'] = {};
	for (const clave of PAGINAS_AYUDA) {
		const p = leerPagina(c.paginas[clave]);
		if (p) paginas[clave] = p;
	}
	if (!Object.keys(paginas).length) return null;
	const actualizado =
		typeof c.actualizado === 'string' && !Number.isNaN(Date.parse(c.actualizado))
			? c.actualizado
			: null;
	return { paginas, actualizado };
}

/**
 * Los textos de ayuda, o null si HL no los tiene (uno anterior contesta 404) o no contesta y
 * todavía no hay ninguna copia.
 */
export async function leerAyuda(): Promise<Ayuda | null> {
	if (guardada && guardada.hasta > Date.now()) return guardada.valor;
	const r = await hl('/api/tienda/ayuda');
	const valor = r.status === 200 ? leerRespuesta(r.cuerpo) : null;
	// Un fallo no se guarda: se vuelve a preguntar en la visita siguiente.
	if (!valor) return ultimaBuena;
	ultimaBuena = valor;
	guardada = { hasta: Date.now() + 60_000, valor };
	return valor;
}
