// ─── Los slides de la portada (el carrusel de la home) ───
//
// Se arman en HL (Tienda Online → Portada) y se leen de la vista `tienda.portada`, que, como
// el catálogo, sólo contesta con la clave del sitio y sólo trae los que se ven ahora (activos,
// en su vigencia y con un destino que existe). Si la base no contesta, o la vista todavía no
// existe, no hay slides y la home muestra el bloque fijo de siempre: nunca se cae por esto.
import { env } from '$env/dynamic/private';
import { chica, grande } from '$lib/foto';
import type { SlidePortada } from '$lib/portada';
import { direccionLimpia } from '$lib/rutas';
import { leerVigente } from './busqueda';

const DURA_MS = 60_000;
let guardado: { hasta: number; valor: SlidePortada[] } | null = null;

/** Dirección pública de un archivo del bucket `tienda`. */
const urlMedio = (base: string, ruta: string | null) =>
	ruta
		? `${base}/storage/v1/object/public/tienda/${ruta.split('/').map(encodeURIComponent).join('/')}`
		: null;

export async function leerPortada(): Promise<SlidePortada[]> {
	if (guardado && guardado.hasta > Date.now()) return guardado.valor;
	const base = env.SUPABASE_URL?.replace(/\/$/, '');
	const clave = env.SUPABASE_ANON_KEY;
	const sitio = env.TIENDA_CLAVE;
	if (!base || !clave || !sitio) return [];
	try {
		const res = await fetch(`${base}/rest/v1/portada?select=*&order=orden`, {
			headers: {
				apikey: clave,
				authorization: `Bearer ${clave}`,
				'accept-profile': 'tienda',
				'x-tienda-clave': sitio
			},
			signal: AbortSignal.timeout(8_000)
		});
		if (!res.ok) throw new Error(`portada: ${res.status} ${(await res.text()).slice(0, 200)}`);
		const filas = (await res.json()) as any[];
		const { porSlug } = await leerVigente();
		// La copia en AVIF, si HL ya la hizo (`avif` llega desde su migración 20261231000035; por eso
		// se piden todas las columnas); si no, la original.
		const imagen = (f: any, ruta: string | null) => {
			const url = urlMedio(base, ruta);
			return url && f.avif?.includes(ruta) ? grande(url) : url;
		};
		const valor: SlidePortada[] = filas.map((f) => ({
			id: f.id,
			tipo: f.tipo,
			imagen: imagen(f, f.imagen_ruta),
			imagenCelular: imagen(f, f.imagen_celular_ruta),
			// HL anota la copia chica de la del celular como `chica:<ruta>` en la misma lista.
			imagenCelularChica:
				f.imagen_celular_ruta && f.avif?.includes(`chica:${f.imagen_celular_ruta}`)
					? chica(urlMedio(base, f.imagen_celular_ruta)!)
					: null,
			video: urlMedio(base, f.video_ruta),
			poster: imagen(f, f.poster_ruta),
			titulo: f.titulo ?? '',
			bajada: f.bajada ?? '',
			boton: f.boton_texto ?? '',
			// HL arma el enlace con la forma anterior (`/p/…`, `/buscar?cat=…`): acá pasa a la de hoy.
			enlace: f.enlace ? direccionLimpia(f.enlace, (slug) => porSlug.get(slug)) : null,
			dispositivo: f.dispositivo
		}));
		guardado = { hasta: Date.now() + DURA_MS, valor };
		return valor;
	} catch (e) {
		console.error('[portada] no se pudo leer', e);
		// Lo último que se leyó sigue sirviendo mientras la base no conteste, y no se vuelve a
		// preguntar hasta dentro de un minuto (si la vista todavía no existe, no repetir el error).
		const valor = guardado?.valor ?? [];
		guardado = { hasta: Date.now() + DURA_MS, valor };
		return valor;
	}
}
