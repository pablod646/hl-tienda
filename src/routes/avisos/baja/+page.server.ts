// ─── «No quiero más avisos»: el enlace del mail de un aviso de stock ───
// Abrir el enlace no cancela nada (los antivirus de correo lo abren solos): la página muestra un
// botón, y recién ahí el sitio le pasa a HL el enlace firmado. HL cancela todos los avisos de
// stock que esperaba ese mail. Un enlace que no sirve contesta lo mismo sea cual sea el motivo.
import { fail } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { Actions, PageServerLoad } from './$types';

// `a`: la huella del mail (HL no manda el mail en el enlace); `t`: la firma de HL.
const HUELLA = /^[0-9a-f]{64}$/;
const FIRMA = /^[A-Za-z0-9_-]{20,100}$/;

const leer = (url: URL) => {
	const a = url.searchParams.get('a') ?? '';
	const t = url.searchParams.get('t') ?? '';
	return HUELLA.test(a) && FIRMA.test(t) ? { a, t } : null;
};

export const load: PageServerLoad = ({ url }) => ({ valido: !!leer(url) });

export const actions: Actions = {
	default: async ({ url }) => {
		const enlace = leer(url);
		if (!enlace) return fail(400, { resultado: 'invalido' as const });
		const r = await hl<{ ok?: boolean }>('/api/tienda/avisos/baja', {
			method: 'POST',
			body: enlace
		});
		if (r.status === 200 && r.cuerpo?.ok) return { resultado: 'hecho' as const };
		if (r.status === 400) return fail(400, { resultado: 'invalido' as const });
		return fail(502, { resultado: 'error' as const });
	}
};
