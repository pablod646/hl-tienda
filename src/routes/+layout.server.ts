import { leerVigente } from '$lib/server/busqueda';
import { datosDeHl } from '$lib/server/hl';
import { clienteDeCookies } from '$lib/server/cuenta';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends, locals, cookies, url }) => {
	// El navegador vuelve a pedirlo (`invalidate`) cuando lo que tiene quedó viejo: ver +layout.svelte.
	depends('tienda:catalogo');
	const [{ catalogo, resumen }, deHl] = await Promise.all([leerVigente(), datosDeHl()]);
	const {
		envios,
		cuotas,
		apariencia,
		cuentas,
		transferencia,
		contacto,
		datosCuenta,
		favoritos,
		avisos
	} = deHl;
	// Para que `hooks.server.ts` conteste 503: la página se dibuja igual, con el aviso.
	locals.catalogoCaido = catalogo.caido;
	// Los productos NO van acá: cada página trae los que muestra (ver `$lib/server/busqueda`).
	// `resumen`: lo que el encabezado, el menú y el pie necesitan saber del catálogo entero
	// (cuántos productos hay en cada categoría, si hay ofertas…), ya contado.
	// `ahora`: la hora de la tienda, para que las ofertas no dependan del reloj del dispositivo.
	// `cuentas`: si se pueden crear cuentas y entrar; `cliente`: quién entró (su nombre, para el
	// encabezado: la sesión la valida HL en cada página de la cuenta). `contacto`: el WhatsApp y
	// el mail de la tienda, para el pie y las páginas de ayuda.
	return {
		categorias: catalogo.categorias,
		demo: catalogo.demo,
		caido: catalogo.caido,
		pagoMpPct: catalogo.pagoMpPct,
		transferencia,
		resumen,
		envios,
		cuotas,
		apariencia,
		cuentas,
		contacto,
		// Direcciones guardadas y factura con CUIT (HL con la migración de la etapa 3).
		datosCuenta,
		// Se pueden guardar favoritos (HL con su migración): sin eso no se muestra el corazón.
		favoritos,
		// Se puede pedir el aviso de stock de una publicación agotada (HL con su migración y mails).
		avisos,
		cliente: clienteDeCookies(cookies, url),
		ahora: Date.now()
	};
};
