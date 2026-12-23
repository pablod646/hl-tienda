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

import {
	hayQueEscribir,
	partir,
	unir,
	type Contenido,
	type Filas,
	type Marca
} from './copiaPartes';

export type { Filas };

// En el plan Hobby la caché es una sola para todos los proyectos del equipo: de ahí el nombre.
const cache = () => getCache({ namespace: 'hl-tienda' });
// Va en dos partes (ver `./copiaPartes`). Si cambia la forma de lo guardado, cambia la versión.
const CLAVE_MARCA = 'catalogo:v2:marca';
const CLAVE = 'catalogo:v2';
const CLAVE_LEYENDO = 'catalogo:v1:leyendo';
// Cuánto puede servir una copia si la base no contesta.
const DURA_S = 24 * 60 * 60;
// Vercel descarta sin avisar lo que pasa de 2 MB.
const MAX_BYTES = 1_900_000;

/** El último contenido que vio este servidor: si no cambió, no se vuelve a bajar. */
let visto: Contenido | null = null;
/** La marca apunta a un contenido que no está (Vercel puede descartarlo): hay que reescribirlo. */
let seDescarto = false;

async function leerMarca(): Promise<Marca | null> {
	const m = (await cache().get(CLAVE_MARCA)) as Marca | null | undefined;
	return typeof m?.en === 'number' && typeof m.huella === 'string' && Array.isArray(m.stock)
		? m
		: null;
}

export async function leerCopia(): Promise<Filas | null> {
	try {
		const marca = await leerMarca();
		if (!marca) return null;
		if (visto?.huella !== marca.huella) {
			const dato = await cache().get(CLAVE);
			if (typeof dato !== 'string') {
				seDescarto = true;
				return null;
			}
			const c = JSON.parse(gunzipSync(Buffer.from(dato, 'base64')).toString('utf8'));
			if (!Array.isArray(c?.filas) || !Array.isArray(c.cats)) return null;
			visto = c;
		}
		const v = unir(marca, visto!);
		seDescarto = !v;
		return v;
	} catch (err) {
		console.error('[catalogo] la copia compartida no se pudo leer:', err);
		return null;
	}
}

export async function guardarCopia(v: Filas): Promise<void> {
	try {
		const { contenido, stock } = partir(v);
		const { huella } = contenido;
		const antes = await leerMarca();
		const ahora = Date.now();
		let escrito = antes?.escrito ?? ahora;
		if (seDescarto || hayQueEscribir(antes, huella, ahora, DURA_S * 1000)) {
			const dato = gzipSync(JSON.stringify(contenido)).toString('base64');
			if (dato.length > MAX_BYTES) {
				console.error(`[catalogo] la copia compartida no entra en la caché: ${dato.length} bytes`);
				return;
			}
			// Primero el contenido: la marca nunca apunta a algo que todavía no está.
			await cache().set(CLAVE, dato, { ttl: DURA_S });
			escrito = ahora;
			seDescarto = false;
		}
		visto = contenido;
		await cache().set(CLAVE_MARCA, { en: v.en, escrito, huella, stock }, { ttl: DURA_S });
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
