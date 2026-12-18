import { leerCatalogo } from '$lib/server/catalogo';
import { datosDeHl } from '$lib/server/hl';
import { clienteDeCookies } from '$lib/server/cuenta';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends, locals, cookies, url }) => {
	// El navegador vuelve a pedirlo (`invalidate`) cuando lo que tiene quedó viejo: ver +layout.svelte.
	depends('tienda:catalogo');
	const [catalogo, { envios, cuotas, apariencia, cuentas, datosCuenta }] = await Promise.all([
		leerCatalogo(),
		datosDeHl()
	]);
	// Para que `hooks.server.ts` conteste 503: la página se dibuja igual, con el aviso.
	locals.catalogoCaido = catalogo.caido;
	// `ahora`: la hora de la tienda, para que las ofertas no dependan del reloj del dispositivo.
	// `cuentas`: si se pueden crear cuentas y entrar; `cliente`: quién entró (su nombre, para el
	// encabezado: la sesión la valida HL en cada página de la cuenta).
	return {
		...catalogo,
		envios,
		cuotas,
		apariencia,
		cuentas,
		// Direcciones guardadas y factura con CUIT (HL con la migración de la etapa 3).
		datosCuenta,
		cliente: clienteDeCookies(cookies, url),
		ahora: Date.now()
	};
};
