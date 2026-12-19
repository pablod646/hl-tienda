// Datos de facturación: razón social, CUIT y condición frente al IVA. Con ellos el pago arranca
// en «Factura con CUIT». HL no emite facturas: el pedido guarda estos datos para facturar.
import { fail } from '@sveltejs/kit';
import { hlCuenta, pedirIngreso, SIN_RESPUESTA } from '$lib/server/cuenta';
import type { Facturacion, ParaPagar } from '$lib/cuentaDatos';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean } & ParaPagar>(evento, 'pagar');
	if (r.status === 401) pedirIngreso(evento);
	return {
		cargada: r.status === 200 && !!r.cuerpo?.ok,
		facturacion: r.cuerpo?.ok ? r.cuerpo.facturacion : null
	};
};

type Respuesta = {
	ok: boolean;
	motivo?: string;
	errores?: Record<string, string>;
	facturacion?: Facturacion | null;
};

export const actions: Actions = {
	guardar: async (evento) => {
		const f = await evento.request.formData();
		const valores = {
			razon_social: String(f.get('razon_social') ?? '').trim(),
			cuit: String(f.get('cuit') ?? '').trim(),
			iva: String(f.get('iva') ?? '')
		};
		const r = await hlCuenta<Respuesta>(evento, 'facturacion', valores);
		if (r.status === 401) pedirIngreso(evento);
		if (r.cuerpo?.ok)
			return { hecho: 'guardada' as const, valores: r.cuerpo.facturacion ?? valores };
		const c = r.cuerpo;
		return fail(c ? r.status : 502, {
			valores,
			errores: c?.errores ?? {},
			mensaje: c?.motivo === 'datos' ? null : SIN_RESPUESTA
		});
	},
	borrar: async (evento) => {
		const r = await hlCuenta<Respuesta>(evento, 'facturacion', { borrar: true });
		if (r.status === 401) pedirIngreso(evento);
		if (r.cuerpo?.ok) return { hecho: 'borrada' as const, valores: null };
		return fail(r.cuerpo ? r.status : 502, { valores: null, errores: {}, mensaje: SIN_RESPUESTA });
	}
};
