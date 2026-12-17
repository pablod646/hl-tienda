// ─── Cómo se ve la tienda: ambilight y carruseles ───
//
// Pedido del user, 2026-12-17: el ambilight se prende y apaga por lugar, y cada carrusel del sitio
// tiene sus opciones. Se guarda en `app_settings.tienda_apariencia` (jsonb), lo cambia un
// superadmin en HL (Tienda Online → Apariencia) y el sitio lo recibe en `datosDeHl`.
// Lo que falta vale lo de antes: el sitio se ve igual hasta que alguien cambie algo.
//
// **Es una copia de `hl/src/lib/tienda/apariencia.ts`** (HL es el que la guarda): si cambia
// allá, se copia acá.

/** Dónde puede ir el ambilight. */
export type LugarAmbilight = 'portada' | 'tarjetas_producto' | 'galeria' | 'tarjetas_categoria';
export const LUGARES_AMBILIGHT: LugarAmbilight[] = [
	'portada',
	'tarjetas_producto',
	'galeria',
	'tarjetas_categoria'
];

/** Puntos (que el carrusel del DS pasa solo a contador «3 / 12» si no entran) o nada. */
export type Indicador = 'puntos' | 'ninguno';
export const INDICADORES: Indicador[] = ['puntos', 'ninguno'];

export type MiniaturasGaleria = 'costado' | 'abajo' | 'ninguna';
export const MINIATURAS: MiniaturasGaleria[] = ['costado', 'abajo', 'ninguna'];

/** Un carrusel del DS: el de las fotos de la tarjeta de producto y el de las categorías. */
export type CarruselDs = {
	indicador: Indicador;
	/** Al llegar al final, «siguiente» vuelve a la primera. */
	vuelta: boolean;
	/** Cada cuántos segundos pasa solo; 0 = no pasa solo. */
	pasa_solo: number;
};

export type Apariencia = {
	ambilight: Record<LugarAmbilight, boolean>;
	carruseles: {
		producto: CarruselDs;
		categorias: CarruselDs;
		/** La galería de la ficha es propia (zoom, video, miniaturas): no es el carrusel del DS. */
		galeria: { miniaturas: MiniaturasGaleria; vuelta: boolean };
	};
};

/** Por debajo de esto no da tiempo a leer (guía del Carousel del DS). */
export const PASA_SOLO_MIN = 5;
export const PASA_SOLO_MAX = 60;

/** Lo de antes de esta configuración: el sitio se ve igual. */
export const APARIENCIA_DE_ANTES: Apariencia = {
	ambilight: {
		portada: false,
		tarjetas_producto: true,
		galeria: true,
		tarjetas_categoria: false
	},
	carruseles: {
		producto: { indicador: 'puntos', vuelta: true, pasa_solo: 0 },
		categorias: { indicador: 'ninguno', vuelta: false, pasa_solo: 0 },
		galeria: { miniaturas: 'costado', vuelta: true }
	}
};

const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const uno = <T extends string>(v: unknown, lista: T[], def: T): T =>
	lista.includes(v as T) ? (v as T) : def;

/** Un número de segundos que se puede usar: 0, o entre el mínimo y el máximo. Si no, `def`. */
function segundos(v: unknown, def: number): number {
	const n = Number(v);
	if (!Number.isFinite(n)) return def;
	const s = Math.round(n);
	if (s === 0) return 0;
	return s >= PASA_SOLO_MIN && s <= PASA_SOLO_MAX ? s : def;
}

function carrusel(v: any, def: CarruselDs): CarruselDs {
	return {
		indicador: uno(v?.indicador, INDICADORES, def.indicador),
		vuelta: bool(v?.vuelta, def.vuelta),
		pasa_solo: segundos(v?.pasa_solo, def.pasa_solo)
	};
}

/** Lo guardado, completado con lo de antes donde falta o no se entiende. */
export function leerApariencia(raw: unknown): Apariencia {
	const v = (raw && typeof raw === 'object' ? raw : {}) as any;
	const d = APARIENCIA_DE_ANTES;
	const ambilight = {} as Record<LugarAmbilight, boolean>;
	for (const l of LUGARES_AMBILIGHT) ambilight[l] = bool(v.ambilight?.[l], d.ambilight[l]);
	const c = v.carruseles ?? {};
	return {
		ambilight,
		carruseles: {
			producto: carrusel(c.producto, d.carruseles.producto),
			categorias: carrusel(c.categorias, d.carruseles.categorias),
			galeria: {
				miniaturas: uno(c.galeria?.miniaturas, MINIATURAS, d.carruseles.galeria.miniaturas),
				vuelta: bool(c.galeria?.vuelta, d.carruseles.galeria.vuelta)
			}
		}
	};
}

/** Lo que no se puede guardar, dicho para la pantalla (vacío = se puede). */
export function erroresApariencia(raw: unknown): string[] {
	const v = (raw && typeof raw === 'object' ? raw : {}) as any;
	const errores: string[] = [];
	const nombres: Record<string, string> = {
		producto: 'las fotos de la tarjeta de producto',
		categorias: 'las categorías del inicio'
	};
	for (const k of ['producto', 'categorias']) {
		const n = Number(v.carruseles?.[k]?.pasa_solo ?? 0);
		const s = Math.round(n);
		if (!Number.isFinite(n) || (s !== 0 && (s < PASA_SOLO_MIN || s > PASA_SOLO_MAX)))
			errores.push(
				`El tiempo de ${nombres[k]} tiene que ser de ${PASA_SOLO_MIN} a ${PASA_SOLO_MAX} segundos.`
			);
	}
	return errores;
}

/** Qué cambió respecto de otra (para avisar cambios sin guardar). */
export const igualApariencia = (a: Apariencia, b: Apariencia) =>
	JSON.stringify(leerApariencia(a)) === JSON.stringify(leerApariencia(b));
