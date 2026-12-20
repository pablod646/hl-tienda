// ─── Vercel Web Analytics: visitas y páginas vistas ───
//
// Vercel recibe la dirección de cada página. Algunas llevan secretos o datos de una persona (el
// código de un pedido alcanza para verlo, el mail de la cuenta trae un código en `?t=`): antes
// de salir del navegador se reemplazan, y de los parámetros quedan sólo los de la lista.
const PARAMETROS = ['cat', 'sub', 'marca'];

/** La dirección que se le manda a Vercel, sin nada que identifique un pedido ni a una persona. */
export function limpiarUrl(url: string): string {
	const u = new URL(url);
	u.pathname = u.pathname
		.replace(/^\/pedido\/.+/, '/pedido/codigo')
		.replace(/^\/cuenta\/direcciones\/.+/, '/cuenta/direcciones/id');
	for (const clave of [...u.searchParams.keys()])
		if (!PARAMETROS.includes(clave) && !clave.startsWith('utm_')) u.searchParams.delete(clave);
	u.hash = '';
	return u.href;
}

let ultima = '';

/**
 * El `beforeSend` de Vercel. Una visita repetida a la misma dirección no se manda: el paquete
 * avisa también cuando la página sólo relee sus datos (el catálogo, cada minuto), y contaría
 * visitas que no hubo.
 */
export function antesDeEnviar<T extends { type: string; url: string }>(evento: T): T | null {
	const url = limpiarUrl(evento.url);
	if (evento.type === 'pageview') {
		if (url === ultima) return null;
		ultima = url;
	}
	return { ...evento, url };
}
