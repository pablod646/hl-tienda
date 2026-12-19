// ─── El botón de arrepentimiento ───
//
// El pedido de arrepentimiento lo registra HL (queda en Pedidos). El sitio valida, le pasa los
// datos y muestra el código de trámite. HL contesta igual exista o no el pedido: acá NUNCA se
// dice «no encontramos ese pedido», porque eso dejaría averiguar qué números existen.
import { fail } from '@sveltejs/kit';
import { esMail } from '$lib/contacto';
import { hl } from '$lib/server/hl';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Campo = 'numero' | 'email' | 'nombre' | 'telefono' | 'motivo';
type Errores = Partial<Record<Campo, string>>;

/** Lo que se le dice al cliente de cada campo (lo mismo si lo detecta el sitio o HL). */
const ERROR: Record<Campo, string> = {
	numero: 'Escribí el número de tu pedido. Está en el mail que te mandamos al comprar.',
	email: 'Escribí el mail completo, por ejemplo nombre@mail.com.',
	nombre: 'Escribí tu nombre y apellido.',
	telefono: 'El teléfono puede tener hasta 40 caracteres.',
	motivo: 'El motivo puede tener hasta 2000 caracteres.'
};
const esCampo = (c: unknown): c is Campo => typeof c === 'string' && c in ERROR;

export const load: PageServerLoad = ({ url }) => ({
	// Identifica ESTE formulario: si se envía dos veces, HL devuelve el mismo código.
	clave: crypto.randomUUID(),
	// Desde la página de un pedido el número ya viene puesto.
	pedido: (url.searchParams.get('pedido') ?? '').trim().slice(0, 40)
});

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const f = await request.formData();
		const dato = (nombre: string) => String(f.get(nombre) ?? '').trim();
		const enviada = dato('clave');
		// La misma clave vuelve con el formulario: un reintento no abre otro trámite.
		const clave = UUID.test(enviada) ? enviada : crypto.randomUUID();
		const valores = {
			numero: dato('numero'),
			email: dato('email'),
			nombre: dato('nombre'),
			telefono: dato('telefono'),
			motivo: dato('motivo')
		};
		const volver = (
			status: number,
			resto: { errores?: Errores; aviso?: 'limite' | 'error' | 'datos' }
		) =>
			fail(status, { ...valores, clave, errores: resto.errores ?? {}, aviso: resto.aviso ?? null });

		// Los mismos límites que controla HL.
		const errores: Errores = {};
		if (!valores.numero || valores.numero.length > 40) errores.numero = ERROR.numero;
		if (!esMail(valores.email)) errores.email = ERROR.email;
		if (!valores.nombre || valores.nombre.length > 120) errores.nombre = ERROR.nombre;
		if (valores.telefono.length > 40) errores.telefono = ERROR.telefono;
		if (valores.motivo.length > 2000) errores.motivo = ERROR.motivo;
		if (Object.keys(errores).length) return volver(400, { errores });

		let ip: string | null = null;
		try {
			ip = getClientAddress();
		} catch {
			// Sin dirección (pasa en algunas vistas previas): HL lo registra igual.
		}

		const r = await hl<{ ok?: boolean; codigo?: unknown; motivo?: string; campo?: unknown }>(
			'/api/tienda/arrepentimiento',
			{ method: 'POST', body: { clave, ...valores, ip } }
		);
		const c = r.cuerpo;
		if (r.status === 200 && c?.ok === true && typeof c.codigo === 'string' && c.codigo.trim())
			return { ok: true as const, codigo: c.codigo.trim().slice(0, 40) };
		if (r.status === 400 && c?.motivo === 'datos')
			return volver(
				400,
				esCampo(c.campo) ? { errores: { [c.campo]: ERROR[c.campo] } } : { aviso: 'datos' }
			);
		if (r.status === 429) return volver(429, { aviso: 'limite' });
		// Un error de HL, un HL que todavía no tiene el botón (404) o que no contesta.
		return volver(502, { aviso: 'error' });
	}
};
