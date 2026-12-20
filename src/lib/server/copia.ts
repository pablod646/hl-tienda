// ─── La última lectura del catálogo, compartida entre los servidores del sitio ───
//
// Vercel atiende con varios servidores a la vez y cada uno tiene su propia memoria: sin esto, al
// llegar visitas juntas cada servidor nuevo le pide el catálogo entero a la base, las consultas se
// frenan entre sí y la base las corta por tiempo (`57014`): el sitio se quedaba sin productos.
//
// La copia va en la Runtime Cache de Vercel: la leen sólo los servidores del sitio (no tiene una
// dirección pública) y sobrevive a los despliegues. Puede faltar en cualquier momento y sus
// funciones nunca fallan: sin copia, se lee de la base. Fuera de Vercel vive en la memoria.
import { gunzipSync, gzipSync } from 'node:zlib';
import { getCache, waitUntil } from '@vercel/functions';

/** Las filas de las dos vistas, como las devuelve la base. */
export type Filas = { en: number; filas: any[]; cats: any[] };

// En el plan Hobby la caché es una sola para todos los proyectos del equipo: de ahí el nombre.
const cache = () => getCache({ namespace: 'hl-tienda' });
// Si cambia la forma de lo guardado, cambia la versión.
const CLAVE = 'catalogo:v1';
const CLAVE_LEYENDO = 'catalogo:v1:leyendo';
// Cuánto puede servir una copia si la base no contesta.
const DURA_S = 24 * 60 * 60;
// Vercel descarta sin avisar lo que pasa de 2 MB.
const MAX_BYTES = 1_900_000;

export async function leerCopia(): Promise<Filas | null> {
	try {
		const dato = await cache().get(CLAVE);
		if (typeof dato !== 'string') return null;
		const v = JSON.parse(gunzipSync(Buffer.from(dato, 'base64')).toString('utf8'));
		return typeof v?.en === 'number' && Array.isArray(v.filas) && Array.isArray(v.cats) ? v : null;
	} catch (err) {
		console.error('[catalogo] la copia compartida no se pudo leer:', err);
		return null;
	}
}

export async function guardarCopia(v: Filas): Promise<void> {
	try {
		const dato = gzipSync(JSON.stringify(v)).toString('base64');
		if (dato.length > MAX_BYTES) {
			console.error(`[catalogo] la copia compartida no entra en la caché: ${dato.length} bytes`);
			return;
		}
		await cache().set(CLAVE, dato, { ttl: DURA_S });
	} catch (err) {
		console.error('[catalogo] la copia compartida no se pudo guardar:', err);
	}
}

/** Si otro servidor ya le está pidiendo el catálogo a la base. */
export async function otroLeyendo(): Promise<boolean> {
	try {
		return !!(await cache().get(CLAVE_LEYENDO));
	} catch {
		return false;
	}
}

/** Avisa a los demás servidores que éste está leyendo (vence solo, por si se corta a la mitad). */
export async function avisarLeyendo(leyendo: boolean): Promise<void> {
	try {
		if (leyendo) await cache().set(CLAVE_LEYENDO, true, { ttl: 10 });
		else await cache().delete(CLAVE_LEYENDO);
	} catch {
		// Sin el aviso, a lo sumo leen dos a la vez.
	}
}

/** Sigue trabajando después de contestar la visita. */
export function despues(tarea: Promise<unknown>): void {
	waitUntil(tarea.catch((err) => console.error('[catalogo]', err)));
}
