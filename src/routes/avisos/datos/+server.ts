// «Avisame cuando ingrese»: el navegador le pide al sitio y el sitio a HL, con la clave del sitio
// y, si la persona entró, su sesión (la cookie no la puede leer el navegador).
//   GET: las publicaciones por las que la cuenta espera un aviso (sin sesión, 401).
//   POST {slug, email?}: pedir el aviso. POST {slug, quitar: true}: dejar de esperarlo (con sesión).
import { json } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import { borrarSesion, cabecerasDeCuenta, leerSesion } from '$lib/server/cuenta';
import type { RequestEvent, RequestHandler } from './$types';

const sinCache = { 'cache-control': 'no-store' };

function contestar(evento: RequestEvent, r: { status: number; cuerpo: any }) {
	// La sesión venció en HL: se va de este navegador y el sitio sigue como invitado.
	if (r.status === 401) borrarSesion(evento.cookies, evento.url);
	return json(r.cuerpo ?? { ok: false, motivo: r.status === 401 ? 'sesion' : 'error' }, {
		status: r.status,
		headers: sinCache
	});
}

export const GET: RequestHandler = async (evento) => {
	if (!leerSesion(evento.cookies, evento.url))
		return json({ ok: false, motivo: 'sesion' }, { status: 401, headers: sinCache });
	return contestar(evento, await hl('/api/tienda/avisos', { headers: cabecerasDeCuenta(evento) }));
};

export const POST: RequestHandler = async (evento) => {
	const e = await evento.request.json().catch(() => null);
	if (!e || typeof e.slug !== 'string')
		return json({ ok: false, motivo: 'datos' }, { status: 400, headers: sinCache });
	const sesion = !!leerSesion(evento.cookies, evento.url);
	if (e.quitar && !sesion)
		return json({ ok: false, motivo: 'sesion' }, { status: 401, headers: sinCache });
	const body = e.quitar
		? { slug: e.slug, quitar: true }
		: { slug: e.slug, ...(sesion ? {} : { email: String(e.email ?? '').slice(0, 254) }) };
	return contestar(
		evento,
		await hl('/api/tienda/avisos', { method: 'POST', body, headers: cabecerasDeCuenta(evento) })
	);
};
