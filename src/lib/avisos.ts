// ─── «Avisame cuando ingrese»: lo puro ───
// Qué publicaciones tienen el aviso pedido. Con cuenta lo dice HL; sin cuenta, este navegador
// recuerda sólo la dirección de la publicación (el mail no se guarda acá).
import { slugValido } from './favoritos';

/** Hasta cuántas recuerda un navegador sin cuenta. */
export const TOPE_RECORDADOS = 50;

/** Lo guardado en el navegador: direcciones válidas, sin repetir. Cualquier otra cosa, nada. */
export function leerRecordados(crudo: string | null): string[] {
	if (!crudo) return [];
	try {
		const v = JSON.parse(crudo);
		if (!Array.isArray(v)) return [];
		return [...new Set(v.filter(slugValido))].slice(0, TOPE_RECORDADOS);
	} catch {
		return [];
	}
}

/** Lo que manda HL de una cuenta. */
export const slugsDeHl = (v: unknown): string[] =>
	Array.isArray(v) ? [...new Set(v.filter(slugValido))] : [];

/** Con una más, la más nueva primero. */
export const conAviso = (lista: string[], slug: string): string[] =>
	[slug, ...lista.filter((s) => s !== slug)].slice(0, TOPE_RECORDADOS);

export const sinAviso = (lista: string[], slug: string): string[] =>
	lista.filter((s) => s !== slug);

/** Cómo terminó un pedido de aviso, para la ficha. */
export type ResultadoAviso =
	'ok' | 'datos' | 'con_stock' | 'no_existe' | 'espera' | 'limite' | 'sesion' | 'error';

const MOTIVOS = ['datos', 'con_stock', 'no_existe', 'espera', 'limite', 'sesion'];

/** Lo que contestó el sitio (que repite lo de HL) llevado a un resultado conocido. */
export function resultadoDe(status: number, r: { ok?: unknown; motivo?: unknown }): ResultadoAviso {
	if (status === 200 && r.ok === true) return 'ok';
	return MOTIVOS.includes(String(r.motivo)) ? (r.motivo as ResultadoAviso) : 'error';
}
