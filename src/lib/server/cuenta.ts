// ─── La cuenta del cliente: sesión y preguntas a HL ───
//
// El sitio no guarda cuentas: las tiene HL (`/api/tienda/clientes/…`). Lo único que guarda el
// sitio es el token de la sesión, en una cookie que el navegador no puede leer (HttpOnly), y lo
// reenvía a HL en cada pregunta. También guarda el nombre (para el encabezado, sin preguntarle a
// HL en cada página) y el mail que espera el código de verificación. Nada de esto pasa por la
// caché del catálogo.
import { redirect, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { hl } from '$lib/server/hl';
import type { PedidoDeCuenta } from '$lib/estadoPedido';

const NOVENTA_DIAS = 60 * 60 * 24 * 90;

// Con https, el prefijo `__Host-` obliga al navegador a que la cookie sea segura y de este
// dominio exacto. En `npm run dev` (http://localhost) no se puede usar.
const nombreCookie = (url: URL, base: string) =>
	url.protocol === 'https:' ? `__Host-${base}` : base;

const opciones = (url: URL, maxAge: number) =>
	({
		path: '/',
		httpOnly: true,
		secure: url.protocol === 'https:',
		sameSite: 'lax',
		maxAge
	}) as const;

export function leerSesion(cookies: Cookies, url: URL): string | null {
	const t = cookies.get(nombreCookie(url, 'tienda_sesion')) ?? '';
	return /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
}

/** El nombre que se guardó al entrar, para el encabezado. Sin sesión, null. */
export function clienteDeCookies(cookies: Cookies, url: URL): { nombre: string } | null {
	if (!leerSesion(cookies, url)) return null;
	return { nombre: cookies.get(nombreCookie(url, 'tienda_cliente')) ?? '' };
}

export function ponerSesion(cookies: Cookies, url: URL, token: string, nombre: string) {
	cookies.set(nombreCookie(url, 'tienda_sesion'), token, opciones(url, NOVENTA_DIAS));
	cookies.set(
		nombreCookie(url, 'tienda_cliente'),
		nombre.slice(0, 120),
		opciones(url, NOVENTA_DIAS)
	);
	cookies.delete(nombreCookie(url, 'tienda_verificar'), { path: '/' });
	cookies.delete(nombreCookie(url, 'tienda_prueba'), { path: '/' });
}

/** Después de cambiar los datos: el encabezado saluda con el nombre nuevo. */
export function ponerNombre(cookies: Cookies, url: URL, nombre: string) {
	cookies.set(
		nombreCookie(url, 'tienda_cliente'),
		nombre.slice(0, 120),
		opciones(url, NOVENTA_DIAS)
	);
}

export function borrarSesion(cookies: Cookies, url: URL) {
	cookies.delete(nombreCookie(url, 'tienda_sesion'), { path: '/' });
	cookies.delete(nombreCookie(url, 'tienda_cliente'), { path: '/' });
}

/** El mail que se registró y todavía no confirmó: así la página del código no lo vuelve a pedir. */
export function mailPorVerificar(cookies: Cookies, url: URL): string {
	return cookies.get(nombreCookie(url, 'tienda_verificar')) ?? '';
}

export function ponerMailPorVerificar(cookies: Cookies, url: URL, email: string) {
	cookies.set(nombreCookie(url, 'tienda_verificar'), email.slice(0, 254), opciones(url, 60 * 60));
}

/**
 * La prueba de que este navegador eligió la contraseña (al registrarse o al ingresar sin haber
 * confirmado el mail). HL la pide junto con el código para confirmar el mail: sin ella, pide la
 * contraseña. Dura lo que el mail por verificar.
 */
export function leerPrueba(cookies: Cookies, url: URL): string | null {
	const t = cookies.get(nombreCookie(url, 'tienda_prueba')) ?? '';
	return /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null;
}

export function ponerPrueba(cookies: Cookies, url: URL, prueba: string | undefined) {
	if (prueba) cookies.set(nombreCookie(url, 'tienda_prueba'), prueba, opciones(url, 60 * 60 * 24));
}

/**
 * Adónde volver después de entrar: sólo una página de este sitio (`/algo`, nunca `//otro.com`
 * ni una dirección completa). Si no, a la cuenta.
 */
export function volverSeguro(v: string | null | undefined, porDefecto = '/cuenta'): string {
	const s = String(v ?? '').slice(0, 500);
	// Un carácter de control o una barra invertida no tienen nada que hacer en una ruta propia, y
	// el navegador los saltea al leer la dirección: `/\t/otro.com` termina en `//otro.com`.
	if (!s.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(s)) return porDefecto;
	let u: URL;
	try {
		u = new URL(s, 'http://sitio.invalid');
	} catch {
		return porDefecto;
	}
	if (u.origin !== 'http://sitio.invalid') return porDefecto;
	if (u.pathname.startsWith('/cuenta/ingresar') || u.pathname.startsWith('/cuenta/registro'))
		return porDefecto;
	return u.pathname + u.search + u.hash;
}

/**
 * Sin sesión, o HL dice que venció: se borran las cookies y se pide entrar, para volver a esta
 * misma página después.
 */
export function pedirIngreso(evento: Pick<RequestEvent, 'cookies' | 'url'>): never {
	borrarSesion(evento.cookies, evento.url);
	const volver = evento.url.pathname;
	redirect(
		303,
		volver === '/cuenta'
			? '/cuenta/ingresar'
			: `/cuenta/ingresar?volver=${encodeURIComponent(volver)}`
	);
}

type EventoCuenta = Pick<RequestEvent, 'cookies' | 'url' | 'request' | 'getClientAddress'>;

/** Con qué se presenta el cliente ante HL: la sesión (si entró), la IP y el navegador. */
export function cabecerasDeCuenta(evento: EventoCuenta): Record<string, string> {
	const sesion = leerSesion(evento.cookies, evento.url);
	let ip = '';
	try {
		ip = evento.getClientAddress();
	} catch {
		// Sin dirección (pruebas): HL no cuenta el límite por IP.
	}
	return {
		...(sesion ? { 'x-tienda-sesion': sesion } : {}),
		...(ip ? { 'x-tienda-ip': ip } : {}),
		'x-tienda-ua': (evento.request.headers.get('user-agent') ?? '').slice(0, 300)
	};
}

/** Una pregunta a HL sobre la cuenta: con la sesión, la IP y el navegador del cliente. */
export function hlCuenta<T = any>(
	evento: EventoCuenta,
	accion: string,
	body?: Record<string, unknown>
) {
	return hl<T>(`/api/tienda/clientes/${accion}`, {
		method: body ? 'POST' : 'GET',
		body,
		headers: cabecerasDeCuenta(evento)
	});
}

/** Lo que contesta HL a una acción de la cuenta. */
export type RespuestaCuenta = {
	ok: boolean;
	motivo?:
		| 'datos'
		| 'espera'
		| 'codigo'
		| 'vencido'
		| 'intentos'
		| 'clave'
		| 'credenciales'
		| 'verificar'
		| 'sesion'
		| 'pedidos'
		| 'error';
	mensaje?: string;
	errores?: Record<string, string>;
	sesion?: string;
	prueba?: string;
	cliente?: { nombre: string; email: string };
	pedidos?: PedidoDeCuenta[];
};

/** El mensaje para mostrar cuando HL no contestó o algo falló. */
export const SIN_RESPUESTA = 'Tuvimos un problema. Probá de nuevo en un momento.';
