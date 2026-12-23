// ─── En qué partes se guarda la copia compartida del catálogo ───
//
// Vercel cobra la Runtime Cache por cada 8 KB escritos, y el catálogo entero pesa cientos. Lo que
// cambia todo el tiempo es el stock y la hora de lectura: van en la MARCA, que es chica y se escribe
// en cada lectura de la base. Lo demás va en el CONTENIDO, que se escribe sólo cuando cambió.
import { createHash } from 'node:crypto';

/** Las filas de las dos vistas, como las devuelve la base. */
export type Filas = { en: number; filas: any[]; cats: any[] };

/** Todo menos el stock. `huella`: identifica este contenido. */
export type Contenido = { huella: string; filas: any[]; cats: any[] };

/** `en`: cuándo se leyó de la base. `escrito`: cuándo se guardó el contenido. */
export type Marca = { en: number; escrito: number; huella: string; stock: number[] };

export function partir(v: Filas): { contenido: Contenido; stock: number[] } {
	const stock = v.filas.map((f) => f.stock);
	const filas = v.filas.map(({ stock: _, ...resto }) => resto);
	const huella = createHash('sha256')
		.update(JSON.stringify([filas, v.cats]))
		.digest('base64url');
	return { contenido: { huella, filas, cats: v.cats }, stock };
}

/** Las junta. Null si no son la misma lectura: el stock va por posición. */
export function unir(marca: Marca, c: Contenido): Filas | null {
	if (marca.huella !== c.huella || marca.stock.length !== c.filas.length) return null;
	return {
		en: marca.en,
		filas: c.filas.map((f, i) => ({ ...f, stock: marca.stock[i] })),
		cats: c.cats
	};
}

/** Si hay que volver a escribir el contenido: cambió, o el guardado vence pronto. */
export function hayQueEscribir(
	marca: Marca | null,
	huella: string,
	ahora: number,
	duraMs: number
): boolean {
	return !marca || marca.huella !== huella || ahora - marca.escrito > duraMs / 2;
}
