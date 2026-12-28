// ─── Favoritos: lo que no depende del navegador ───
// Las publicaciones que guardó esta persona. Sin cuenta viven en su navegador; con cuenta, en HL
// (ver `favoritos.svelte.ts`). Acá está lo puro: leer lo guardado, sumar y quitar.

export type Favorito = {
	slug: string;
	/** El título de cuando se guardó: es lo que se muestra si la publicación ya no está. */
	titulo: string;
	/** Cuándo se guardó (ISO). */
	guardado: string;
	/** Sólo los de la cuenta: HL dice si hoy está publicada. */
	disponible?: boolean;
};

/** Cuántos se pueden guardar (el mismo tope que pone HL a una cuenta). */
export const TOPE_FAVORITOS = 200;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const slugValido = (v: unknown): v is string =>
	typeof v === 'string' && v.length <= 200 && SLUG.test(v);

/** Lo guardado en el navegador, sin lo que no sirve, sin repetidos y hasta el tope. */
export function leerGuardados(texto: string | null): Favorito[] {
	let v: unknown;
	try {
		v = JSON.parse(texto ?? '[]');
	} catch {
		return [];
	}
	if (!Array.isArray(v)) return [];
	const vistos = new Set<string>();
	const lista: Favorito[] = [];
	for (const f of v) {
		if (!slugValido(f?.slug) || vistos.has(f.slug)) continue;
		vistos.add(f.slug);
		lista.push({
			slug: f.slug,
			titulo: typeof f.titulo === 'string' ? f.titulo.slice(0, 200) : '',
			guardado: typeof f.guardado === 'string' ? f.guardado : ''
		});
		if (lista.length === TOPE_FAVORITOS) break;
	}
	return lista;
}

/** Los de la cuenta, como los manda HL (el más nuevo primero). */
export function deHl(v: unknown): Favorito[] {
	if (!Array.isArray(v)) return [];
	return v
		.filter((f) => slugValido(f?.slug))
		.map((f) => ({
			slug: f.slug as string,
			titulo: typeof f.titulo === 'string' ? f.titulo : '',
			guardado: typeof f.guardado_en === 'string' ? f.guardado_en : '',
			disponible: f.disponible !== false
		}));
}

/** Con ése guardado, primero. null si ya no entra (tope); la misma lista si ya estaba. */
export function conFavorito(lista: Favorito[], nuevo: Favorito): Favorito[] | null {
	if (lista.some((f) => f.slug === nuevo.slug)) return lista;
	if (lista.length >= TOPE_FAVORITOS) return null;
	return [nuevo, ...lista];
}

export const sinFavorito = (lista: Favorito[], slug: string) =>
	lista.some((f) => f.slug === slug) ? lista.filter((f) => f.slug !== slug) : lista;

/** «1 favorito», «12 favoritos». */
export const favoritosTexto = (n: number) => `${n} ${n === 1 ? 'favorito' : 'favoritos'}`;

/** El aviso cuando, al entrar, no todos los del navegador entraron en la cuenta. */
export function avisoDeUnion(agregados: number, fuera: number): string | null {
	if (fuera <= 0) return null;
	const entraron = agregados === 1 ? 'Sumamos 1 favorito' : `Sumamos ${agregados} favoritos`;
	const no = fuera === 1 ? '1 no entró' : `${fuera} no entraron`;
	return `${entraron} a tu cuenta. ${no}: el máximo es ${TOPE_FAVORITOS}.`;
}
