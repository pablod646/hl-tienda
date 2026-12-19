// Una dirección guardada: agregar («nueva»), editar, hacerla principal o borrarla.
import { error, fail, redirect } from '@sveltejs/kit';
import { hlCuenta, pedirIngreso, SIN_RESPUESTA } from '$lib/server/cuenta';
import type { ParaPagar } from '$lib/cuentaDatos';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean } & ParaPagar>(evento, 'pagar');
	if (r.status === 401) pedirIngreso(evento);
	const lista = r.status === 200 && r.cuerpo?.ok ? r.cuerpo.direcciones : null;
	const nueva = evento.params.id === 'nueva';
	const direccion = !nueva && lista ? (lista.find((d) => d.id === evento.params.id) ?? null) : null;
	if (!nueva && lista && !direccion) error(404, 'Esa dirección ya no está en tu cuenta.');
	return { nueva, direccion, cargada: !!lista, cantidad: lista?.length ?? 0 };
};

const CAMPOS = [
	'alias',
	'calle',
	'numero',
	'piso',
	'localidad',
	'provincia',
	'cp',
	'recibe_nombre',
	'recibe_telefono',
	'indicaciones'
] as const;

export const actions: Actions = {
	guardar: async (evento) => {
		const f = await evento.request.formData();
		const valores = Object.fromEntries(
			CAMPOS.map((c) => [c, String(f.get(c) ?? '').trim()])
		) as Record<(typeof CAMPOS)[number], string>;
		const nueva = evento.params.id === 'nueva';
		const r = await hlCuenta<{
			ok: boolean;
			motivo?: string;
			mensaje?: string;
			errores?: Record<string, string>;
		}>(evento, 'direccion', {
			...valores,
			...(nueva ? {} : { id: evento.params.id }),
			principal: f.get('principal') === 'on'
		});
		if (r.status === 401) pedirIngreso(evento);
		if (r.cuerpo?.ok) redirect(303, '/cuenta/direcciones?hecho=guardada');
		const c = r.cuerpo;
		return fail(c ? r.status : 502, {
			valores,
			errores: c?.errores ?? {},
			mensaje: c?.motivo === 'datos' ? null : (c?.mensaje ?? SIN_RESPUESTA)
		});
	},
	borrar: async (evento) => {
		const r = await hlCuenta<{ ok: boolean; mensaje?: string }>(evento, 'direccion-borrar', {
			id: evento.params.id
		});
		if (r.status === 401) pedirIngreso(evento);
		if (r.cuerpo?.ok) redirect(303, '/cuenta/direcciones?hecho=borrada');
		return fail(r.cuerpo ? r.status : 502, {
			valores: null,
			errores: {},
			mensaje: r.cuerpo?.mensaje ?? SIN_RESPUESTA
		});
	}
};
