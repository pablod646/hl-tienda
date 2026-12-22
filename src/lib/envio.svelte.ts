// ─── El envío, del lado del navegador ───
// El costo lo dice HL (que lo cotiza con el transportista): acá sólo se pregunta y se guarda la
// respuesta. Nada se calcula en el sitio.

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

/** Un punto de retiro cotizado (con Zipnova): cada uno es de un correo y tiene su precio. */
export type Punto = {
	id: string;
	transportista: string;
	nombre: string;
	direccion: string;
	localidad: string;
	horario: string;
	distancia_m: number | null;
	costo: number;
	gratis: boolean;
	llega: string | null;
};

/** Una forma de mandarlo a domicilio: un correo con su precio. HL las da de la más barata a la más cara. */
export type Opcion = {
	id: string;
	transportista: string;
	/** El servicio del correo («Estándar», «Express»); un HL anterior no lo manda. */
	servicio?: string;
	costo: number;
	gratis: boolean;
	llega: string | null;
};

/** «Llega el martes 22», si el correo lo dice. */
export function textoLlega(iso: string | null): string {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	return (
		'Llega el ' +
		d.toLocaleDateString('es-AR', {
			weekday: 'long',
			day: 'numeric',
			timeZone: 'America/Argentina/Buenos_Aires'
		})
	);
}

type Item = { slug: string; cantidad: number };

/**
 * Una cotización: se pide con `pedir` y queda en `costo` (null = todavía no hay). Si mientras
 * tanto se pidió otra, la respuesta vieja se descarta.
 */
/** Lo ya cotizado en esta visita, por pedido y destino (sólo con `recordar`). */
const cotizadas = new Map<string, { hasta: number; r: unknown }>();

export class Cotizacion {
	costo = $state<number | null>(null);
	gratis = $state(false);
	/** Quién lo lleva a domicilio (con Zipnova), si HL lo dice. */
	transportista = $state<string | null>(null);
	/** A domicilio, las opciones de todos los correos; null = no vinieron. */
	opciones = $state<Opcion[] | null>(null);
	/** La opción a domicilio elegida (de entrada, la más barata). */
	opcionId = $state('');
	/** Los puntos de retiro cotizados; null = no vinieron. */
	puntos = $state<Punto[] | null>(null);
	cargando = $state(false);
	error = $state('');
	#turno = 0;

	limpiar() {
		this.#turno += 1;
		this.costo = null;
		this.gratis = false;
		this.transportista = null;
		this.puntos = null;
		this.opciones = null;
		this.cargando = false;
		this.error = '';
	}

	/** A domicilio: el costo es el de la opción elegida. */
	elegirOpcion(id: string) {
		const o = this.opciones?.find((x) => x.id === id) ?? this.opciones?.[0] ?? null;
		this.opcionId = o?.id ?? '';
		this.costo = o ? o.costo : null;
		this.gratis = !!o?.gratis;
		this.transportista = o?.transportista ?? null;
	}

	/** Con los puntos cotizados: el costo es el del punto elegido (null = todavía ninguno). */
	elegir(id: string) {
		const p = this.puntos?.find((x) => x.id === id) ?? null;
		this.costo = p ? p.costo : null;
		this.gratis = !!p?.gratis;
		this.transportista = p?.transportista ?? null;
	}

	/**
	 * `recordar`: la respuesta buena se guarda diez minutos (la calculadora de la ficha, que con
	 * el código postal recordado pregunta sola en cada ficha). El pago no lo usa: cotiza siempre.
	 */
	async pedir(
		items: Item[],
		entrega: Exclude<Entrega, 'retiro'>,
		destino: object,
		recordar = false
	) {
		const turno = ++this.#turno;
		this.cargando = true;
		this.error = '';
		this.costo = null;
		this.puntos = null;
		this.opciones = null;
		this.transportista = null;
		const clave = JSON.stringify({ items, entrega, destino });
		const guardada = recordar ? cotizadas.get(clave) : undefined;
		let r: any = guardada && guardada.hasta > Date.now() ? guardada.r : null;
		if (!r) {
			try {
				const res = await fetch('/envio/cotizar', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: clave
				});
				r = await res.json().catch(() => null);
			} catch {
				// Sin conexión: se dice abajo.
			}
			if (recordar && r?.ok) cotizadas.set(clave, { hasta: Date.now() + 10 * 60_000, r });
		}
		if (turno !== this.#turno) return;
		this.cargando = false;
		if (r?.ok && Array.isArray(r.opciones) && r.opciones.length > 0) {
			// Si la que tenía elegida sigue estando, se queda con ésa; si no, la más barata.
			this.opciones = r.opciones as Opcion[];
			this.elegirOpcion(this.opcionId);
		} else if (r?.ok && Array.isArray(r.puntos)) {
			// Puntos de retiro: el costo depende del que se elija.
			this.puntos = r.puntos as Punto[];
		} else if (r?.ok) {
			this.costo = Number(r.costo);
			this.gratis = !!r.gratis;
			this.transportista = r.transportista ?? null;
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
