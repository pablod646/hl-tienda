// ─── El servidor de HL: quien crea y cobra los pedidos ───
//
// El sitio no guarda pedidos ni tiene las credenciales de Mercado Pago: le pide a HL que cree
// el pedido (HL vuelve a calcular los precios, reserva el stock y arma el cobro) y le pregunta
// por su estado. Se identifica con la misma clave con la que lee el catálogo (`TIENDA_CLAVE`),
// que nunca llega al navegador. `HL_URL` es la dirección de HL de ESTE entorno.
import { env } from '$env/dynamic/private';

export const hlConfigurado = () => !!env.HL_URL && !!env.TIENDA_CLAVE;

import { leerApariencia, type Apariencia } from '$lib/apariencia';
import { leerContacto, SIN_CONTACTO, type Contacto } from '$lib/contacto';
import type { OpcionCuotas } from '$lib/precio';

export async function hl<T = any>(
	ruta: string,
	init?: { method?: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> }
): Promise<{ status: number; cuerpo: T | null }> {
	if (!hlConfigurado()) return { status: 503, cuerpo: null };
	try {
		const res = await fetch(`${env.HL_URL!.replace(/\/$/, '')}${ruta}`, {
			method: init?.method ?? 'GET',
			headers: {
				accept: 'application/json',
				'x-tienda-clave': env.TIENDA_CLAVE!,
				...(init?.body ? { 'content-type': 'application/json' } : {}),
				...init?.headers
			},
			body: init?.body ? JSON.stringify(init.body) : undefined,
			signal: AbortSignal.timeout(28_000)
		});
		return { status: res.status, cuerpo: (await res.json().catch(() => null)) as T | null };
	} catch (err) {
		console.error('[hl]', ruta, err);
		return { status: 502, cuerpo: null };
	}
}

/**
 * Si HL hace envíos hoy y cómo se eligen las sucursales: `cotizacion` = vienen con la cotización,
 * cada una con su precio (Zipnova); `sucursales` = se buscan por código postal (Andreani).
 */
/** Qué formas de entrega se ofrecen hoy (las prende el Jefe en HL). */
export type Entregas = { retiro: boolean; domicilio: boolean; sucursal: boolean };
export type Envios = {
	disponible: boolean;
	gratisDesde: number;
	/** Días hábiles que tarda HL en preparar un pedido; sin el dato, no se dice. */
	preparacionDias?: number;
	puntos: 'cotizacion' | 'sucursales';
	entregas: Entregas;
};
const SIN_ENVIOS: Envios = {
	disponible: false,
	gratisDesde: 0,
	puntos: 'sucursales',
	entregas: { retiro: true, domicilio: false, sucursal: false }
};

/** Los días de preparación que manda HL, si son un número razonable. */
const diasDe = (v: unknown) =>
	typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 30 ? v : undefined;

/** Lo que dice HL de las formas de entrega; un HL anterior no lo dice: todas, si hay envíos. */
function leerEntregas(e: any, disponible: boolean): Entregas {
	const domicilio = disponible && e?.domicilio !== false;
	const sucursal = disponible && e?.sucursal !== false;
	// Si no queda ninguna, el retiro se ofrece igual (lo mismo decide HL).
	return { retiro: e?.retiro !== false || (!domicilio && !sucursal), domicilio, sucursal };
}
/**
 * Lo que HL dice de los envíos, de las cuotas con Mercado Pago y de cómo se ve el sitio
 * (ambilight y carruseles), en una sola consulta.
 */
export type DeHl = {
	envios: Envios;
	cuotas: OpcionCuotas[];
	apariencia: Apariencia;
	/** Si se pueden crear cuentas y entrar (HL tiene que poder mandar mails). */
	cuentas: boolean;
	/** Si hoy se puede pagar por transferencia (en HL están cargados los datos de la cuenta). */
	transferencia: boolean;
	/** WhatsApp y mail de la tienda (se cargan en HL). Lo que falta viene en null. */
	contacto: Contacto;
	/** Si HL ya guarda direcciones y toma la factura con CUIT (si no, el pago no los ofrece). */
	datosCuenta: boolean;
	/** Si HL ya guarda los favoritos de una cuenta (si no, el sitio no ofrece favoritos). */
	favoritos: boolean;
	/** Si HL manda avisos de stock («Avisame cuando ingrese»). */
	avisos: boolean;
};
let guardadoDeHl: { hasta: number; valor: DeHl } | null = null;
// La última apariencia que mandó HL: si un día no contesta, el sitio no cambia de aspecto.
let ultimaApariencia: Apariencia | null = null;
// Lo mismo con el contacto: que no desaparezca del pie por un fallo de un momento.
let ultimoContacto: Contacto | null = null;
// Y con la transferencia: que los precios no cambien por un fallo de un momento.
let ultimaTransferencia = true;
// Y con los favoritos.
let ultimosFavoritos = false;
// Y con los avisos de stock.
let ultimosAvisos = false;

/**
 * Si HL hace envíos hoy (tiene conectado un transportista) y desde qué monto de productos
 * el envío es gratis (0 = no hay envío gratis). Se guarda un minuto, como el catálogo. Sin HL,
 * o si no contesta, no se ofrecen envíos: sólo retiro.
 */
export async function enviosDeHl(): Promise<Envios> {
	return (await datosDeHl()).envios;
}

/**
 * Lo mismo, más en cuántas cuotas se puede pagar con Mercado Pago (las prende HL en Cargos;
 * sin cuotas, la lista viene vacía y se paga en un pago).
 */
/** Se olvida lo guardado: la próxima visita le vuelve a preguntar a HL. */
export function olvidarDatosDeHl() {
	guardadoDeHl = null;
}

export async function datosDeHl(): Promise<DeHl> {
	if (guardadoDeHl && guardadoDeHl.hasta > Date.now()) return guardadoDeHl.valor;
	const r = await hl<{
		envios?: Partial<Envios>;
		cuotas?: unknown;
		apariencia?: unknown;
		medios?: { transferencia?: unknown } | null;
		cuentas?: { disponible?: unknown; datos?: unknown; favoritos?: unknown };
		contacto?: unknown;
		avisos?: { disponible?: unknown };
	}>('/api/tienda/pedidos');
	const e = r.status === 200 ? r.cuerpo?.envios : null;
	const envios: Envios = e
		? {
				disponible: !!e.disponible,
				gratisDesde: Number(e.gratisDesde) > 0 ? Number(e.gratisDesde) : 0,
				preparacionDias: diasDe(e.preparacionDias),
				puntos: e.puntos === 'cotizacion' ? 'cotizacion' : 'sucursales',
				entregas: leerEntregas(e.entregas, !!e.disponible)
			}
		: SIN_ENVIOS;
	const cuotas = (Array.isArray(r.cuerpo?.cuotas) ? (r.cuerpo.cuotas as any[]) : [])
		.map((c) => ({ cuotas: Number(c?.cuotas), costo_pct: Number(c?.costo_pct) }))
		.filter((c) => c.cuotas > 1 && c.costo_pct > 0)
		.sort((a, b) => a.cuotas - b.cuotas);
	// Si HL no contesta, la última que mandó; un HL anterior no la manda: el sitio se ve como antes.
	const apariencia =
		r.status === 200
			? (ultimaApariencia = leerApariencia(r.cuerpo?.apariencia))
			: (ultimaApariencia ?? leerApariencia(null));
	// Un HL anterior no lo manda: sin cuentas.
	const cuentas = r.status === 200 && r.cuerpo?.cuentas?.disponible === true;
	// Un HL anterior no lo manda: sin contacto. Si no contesta, el último que mandó.
	const contacto =
		r.status === 200
			? (ultimoContacto = leerContacto(r.cuerpo?.contacto))
			: (ultimoContacto ?? SIN_CONTACTO);
	// Sólo si HL dice que no la ofrece: el precio destacado del sitio es el de transferencia.
	if (r.status === 200) ultimaTransferencia = r.cuerpo?.medios?.transferencia !== false;
	const transferencia = ultimaTransferencia;
	const datosCuenta = r.status === 200 && r.cuerpo?.cuentas?.datos === true;
	// Si HL no contesta, lo último que dijo: el corazón no aparece y desaparece por un fallo de un
	// momento. Sin HL (el sitio de ejemplo) se ofrecen igual: sin cuenta viven en el navegador.
	if (r.status === 200) ultimosFavoritos = r.cuerpo?.cuentas?.favoritos === true;
	const favoritos = hlConfigurado() ? ultimosFavoritos : true;
	// Los avisos de stock los manda HL: sin HL no se ofrecen.
	if (r.status === 200) ultimosAvisos = r.cuerpo?.avisos?.disponible === true;
	const avisos = ultimosAvisos;
	const valor = {
		envios,
		cuotas,
		apariencia,
		cuentas,
		transferencia,
		contacto,
		datosCuenta,
		favoritos,
		avisos
	};
	// Un fallo no se guarda: se vuelve a preguntar en la visita siguiente.
	if (r.status === 200) guardadoDeHl = { hasta: Date.now() + 60_000, valor };
	return valor;
}
