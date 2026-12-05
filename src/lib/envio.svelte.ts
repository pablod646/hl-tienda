// ─── El envío, del lado del navegador ───
// El costo lo dice HL (que lo cotiza en Andreani): acá sólo se pregunta y se guarda la respuesta.
// Nada se calcula en el sitio.

export type Entrega = 'retiro' | 'domicilio' | 'sucursal';

export type Sucursal = {
	id: string;
	nombre: string;
	direccion: string;
	localidad: string;
	provincia: string;
	cp: string;
	horario: string;
};

export const PROVINCIAS = [
	'Buenos Aires',
	'Ciudad Autónoma de Buenos Aires',
	'Catamarca',
	'Chaco',
	'Chubut',
	'Córdoba',
	'Corrientes',
	'Entre Ríos',
	'Formosa',
	'Jujuy',
	'La Pampa',
	'La Rioja',
	'Mendoza',
	'Misiones',
	'Neuquén',
	'Río Negro',
	'Salta',
	'San Juan',
	'San Luis',
	'Santa Cruz',
	'Santa Fe',
	'Santiago del Estero',
	'Tierra del Fuego',
	'Tucumán'
];

export const cpOk = (cp: string) => /^[0-9]{4}$/.test(cp.trim());

type Item = { slug: string; cantidad: number };

/**
 * Una cotización: se pide con `pedir` y queda en `costo` (null = todavía no hay). Si mientras
 * tanto se pidió otra, la respuesta vieja se descarta.
 */
export class Cotizacion {
	costo = $state<number | null>(null);
	gratis = $state(false);
	cargando = $state(false);
	error = $state('');
	#turno = 0;

	limpiar() {
		this.#turno += 1;
		this.costo = null;
		this.gratis = false;
		this.cargando = false;
		this.error = '';
	}

	async pedir(items: Item[], entrega: Exclude<Entrega, 'retiro'>, destino: object) {
		const turno = ++this.#turno;
		this.cargando = true;
		this.error = '';
		this.costo = null;
		let r: any = null;
		try {
			const res = await fetch('/envio/cotizar', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ items, entrega, destino })
			});
			r = await res.json().catch(() => null);
		} catch {
			// Sin conexión: se dice abajo.
		}
		if (turno !== this.#turno) return;
		this.cargando = false;
		if (r?.ok) {
			this.costo = Number(r.costo);
			this.gratis = !!r.gratis;
		} else {
			this.error = r?.mensaje ?? 'No pudimos calcular el envío. Probá de nuevo en un momento.';
		}
	}
}

export async function buscarSucursales(
	cp: string
): Promise<{ ok: true; sucursales: Sucursal[] } | { ok: false; mensaje: string }> {
	try {
		const res = await fetch(`/envio/sucursales?cp=${encodeURIComponent(cp)}`);
		const r = await res.json().catch(() => null);
		if (r?.ok) return { ok: true, sucursales: r.sucursales ?? [] };
		return { ok: false, mensaje: r?.mensaje ?? 'No pudimos buscar las sucursales.' };
	} catch {
		return { ok: false, mensaje: 'Revisá tu conexión y probá de nuevo.' };
	}
}
