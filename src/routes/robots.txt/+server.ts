import { RUTAS_PRIVADAS, sitioUrl } from '$lib/sitio';
import type { RequestHandler } from './$types';

// Sin dominio definitivo (o entrando por otro dominio) no se deja pasar a ningún buscador.
export const GET: RequestHandler = ({ url }) => {
	const sitio = sitioUrl();
	const abierto = !!sitio && new URL(sitio).host === url.host;
	const cuerpo = abierto
		? [
				'User-agent: *',
				...RUTAS_PRIVADAS.map((r) => `Disallow: ${r}`),
				'',
				`Sitemap: ${sitio}/sitemap.xml`
			]
		: ['User-agent: *', 'Disallow: /'];
	return new Response(cuerpo.join('\n') + '\n', {
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'max-age=3600' }
	});
};
