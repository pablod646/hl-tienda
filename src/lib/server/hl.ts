// ─── El servidor de HL: quien crea y cobra los pedidos ───
//
// El sitio no guarda pedidos ni tiene las credenciales de Mercado Pago: le pide a HL que cree
// el pedido (HL vuelve a calcular los precios, reserva el stock y arma el cobro) y le pregunta
// por su estado. Se identifica con la misma clave con la que lee el catálogo (`TIENDA_CLAVE`),
// que nunca llega al navegador. `HL_URL` es la dirección de HL de ESTE entorno.
import { env } from '$env/dynamic/private';

export const hlConfigurado = () => !!env.HL_URL && !!env.TIENDA_CLAVE;

export async function hl<T = any>(
	ruta: string,
	init?: { method?: 'GET' | 'POST'; body?: unknown }
): Promise<{ status: number; cuerpo: T | null }> {
	if (!hlConfigurado()) return { status: 503, cuerpo: null };
	try {
		const res = await fetch(`${env.HL_URL!.replace(/\/$/, '')}${ruta}`, {
			method: init?.method ?? 'GET',
			headers: {
				accept: 'application/json',
				'x-tienda-clave': env.TIENDA_CLAVE!,
				...(init?.body ? { 'content-type': 'application/json' } : {})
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

export type Envios = { disponible: boolean; gratisDesde: number };
const SIN_ENVIOS: Envios = { disponible: false, gratisDesde: 0 };
let enviosGuardados: { hasta: number; valor: Envios } | null = null;

/**
 * Si HL hace envíos hoy (hay una cuenta de Andreani conectada) y desde qué monto de productos
 * el envío es gratis (0 = no hay envío gratis). Se guarda un minuto, como el catálogo. Sin HL,
 * o si no contesta, no se ofrecen envíos: sólo retiro.
 */
export async function enviosDeHl(): Promise<Envios> {
	if (enviosGuardados && enviosGuardados.hasta > Date.now()) return enviosGuardados.valor;
	const r = await hl<{ envios?: Partial<Envios> }>('/api/tienda/pedidos');
	const e = r.status === 200 ? r.cuerpo?.envios : null;
	const valor: Envios = e
		? {
				disponible: !!e.disponible,
				gratisDesde: Number(e.gratisDesde) > 0 ? Number(e.gratisDesde) : 0
			}
		: SIN_ENVIOS;
	// Un fallo no se guarda: se vuelve a preguntar en la visita siguiente.
	if (r.status === 200) enviosGuardados = { hasta: Date.now() + 60_000, valor };
	return valor;
}
