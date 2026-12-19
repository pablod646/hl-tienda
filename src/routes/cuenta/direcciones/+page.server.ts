// Mis direcciones: las direcciones de envío guardadas en la cuenta (hasta 10).
import { hlCuenta, pedirIngreso } from '$lib/server/cuenta';
import type { ParaPagar } from '$lib/cuentaDatos';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (evento) => {
	const { cliente } = await evento.parent();
	if (!cliente) pedirIngreso(evento);
	const r = await hlCuenta<{ ok: boolean } & ParaPagar>(evento, 'pagar');
	if (r.status === 401) pedirIngreso(evento);
	return {
		direcciones: r.status === 200 && r.cuerpo?.ok ? r.cuerpo.direcciones : null,
		// Se viene de guardar o borrar una: se avisa una vez.
		hecho: evento.url.searchParams.get('hecho')
	};
};
