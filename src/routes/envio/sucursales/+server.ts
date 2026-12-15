// Las sucursales de un código postal (Andreani; con Zipnova vienen con la cotización), para elegir dónde se retira. Las da HL.
import { json } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const cp = (url.searchParams.get('cp') ?? '').replace(/\D/g, '').slice(0, 4);
	if (cp.length !== 4) return json({ ok: false, mensaje: 'Escribí el código postal.' });
	const r = await hl(`/api/tienda/envio/sucursales?cp=${cp}`);
	return json(
		r.cuerpo ?? { ok: false, mensaje: 'No pudimos buscar las sucursales. Probá de nuevo.' }
	);
};
