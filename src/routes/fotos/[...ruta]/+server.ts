import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

// Las copias en AVIF de las fotos (`chicas/…` y `grandes/…`), servidas desde el dominio de la
// tienda. Están en el almacenamiento de la base, que es otro dominio: el celular tenía que abrir
// otra conexión y esperar a ese servidor antes de ver la primera foto. Acá la primera vez se va
// a buscar y después la guarda la red de Vercel (un año: una ruta nunca cambia de contenido).
//
// Sólo esas dos carpetas y sólo `.avif`: no es una puerta a todo el almacenamiento. Las fotos
// originales (compartir, Google, un navegador sin AVIF) y los videos se siguen pidiendo allá.
const RUTA = /^(chicas|grandes)\/[^?#\\]+\.avif$/;
const UN_ANIO = 31_536_000;

export const GET: RequestHandler = async ({ params }) => {
	const ruta = params.ruta;
	const base = env.SUPABASE_URL?.replace(/\/$/, '');
	if (!base || !RUTA.test(ruta) || ruta.split('/').some((p) => p === '..' || p === '.' || !p))
		throw error(404, 'No existe');

	let res: Response;
	try {
		res = await fetch(
			`${base}/storage/v1/object/public/tienda/${ruta.split('/').map(encodeURIComponent).join('/')}`,
			{ signal: AbortSignal.timeout(10_000) }
		);
	} catch {
		// El almacenamiento no contestó: que no quede guardado como «no existe».
		return new Response('No disponible', {
			status: 503,
			headers: { 'cache-control': 'no-store', 'retry-after': '30' }
		});
	}
	const tipo = res.headers.get('content-type') ?? '';
	if (!res.ok || !tipo.startsWith('image/')) {
		await res.body?.cancel();
		// Una foto recién subida puede tardar en tener su copia: se vuelve a preguntar pronto.
		return new Response('No existe', {
			status: 404,
			headers: { 'cache-control': 'public, max-age=60, s-maxage=60' }
		});
	}
	const cabeceras = new Headers({
		'content-type': tipo,
		// El navegador y la red de Vercel la guardan un año.
		'cache-control': `public, max-age=${UN_ANIO}, immutable`,
		'cdn-cache-control': `public, s-maxage=${UN_ANIO}`,
		'x-content-type-options': 'nosniff'
	});
	const largo = res.headers.get('content-length');
	if (largo) cabeceras.set('content-length', largo);
	return new Response(res.body, { headers: cabeceras });
};
