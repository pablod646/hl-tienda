// Los favoritos de la cuenta: el navegador le pide al sitio y el sitio a HL, con la sesión del
// cliente (la cookie no la puede leer el navegador). Sin cuenta no se llama: viven en el navegador.
import { json } from '@sveltejs/kit';
import { borrarSesion, hlCuenta, leerSesion } from '$lib/server/cuenta';
import type { RequestEvent, RequestHandler } from './$types';

const sinCache = { 'cache-control': 'no-store' };
const ACCIONES: Record<string, string> = {
	guardar: 'favorito',
	quitar: 'favorito-borrar',
	unir: 'favoritos-unir'
};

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
	return contestar(evento, await hlCuenta(evento, 'favoritos'));
};

export const POST: RequestHandler = async (evento) => {
	if (!leerSesion(evento.cookies, evento.url))
		return json({ ok: false, motivo: 'sesion' }, { status: 401, headers: sinCache });
	const e = await evento.request.json().catch(() => null);
	const accion = ACCIONES[String(e?.accion)];
	if (!accion) return json({ ok: false, motivo: 'datos' }, { status: 400, headers: sinCache });
	const cuerpo =
		accion === 'favoritos-unir'
			? { slugs: Array.isArray(e.slugs) ? e.slugs.slice(0, 200) : [] }
			: { slug: e.slug };
	return contestar(evento, await hlCuenta(evento, accion, cuerpo));
};
