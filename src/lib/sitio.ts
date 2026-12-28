// ─── La dirección pública del sitio y qué puede leer Google ───
//
// `PUBLIC_SITIO_URL` es el dominio DEFINITIVO de la tienda (https://…, sin barra al final).
// Mientras no esté cargada, el sitio entero se sirve con «noindex»: una vista previa o un
// dominio de Vercel no tienen que aparecer en Google. El día que se abre la tienda se carga
// la variable (sólo en Production) y recién ahí se habilita la indexación, con las direcciones
// canónicas y el sitemap apuntando a ese dominio.
import { env } from '$env/dynamic/public';

/** El dominio definitivo, o '' si todavía no se cargó. */
export function sitioUrl(): string {
	const v = (env.PUBLIC_SITIO_URL ?? '').trim().replace(/\/+$/, '');
	return /^https?:\/\//.test(v) ? v : '';
}

/** Origen para armar direcciones completas: el dominio definitivo o, sin él, el que se visita. */
export const origenDe = (url: URL) => sitioUrl() || url.origin;

/** Carrito, pago, pedidos, cuenta y favoritos: nunca van a Google. */
export const RUTAS_PRIVADAS = [
	'/carrito',
	'/pago',
	'/pedido',
	'/cuenta',
	'/envio',
	'/favoritos',
	'/avisos'
];

export const esPrivada = (pathname: string) =>
	RUTAS_PRIVADAS.some((r) => pathname === r || pathname.startsWith(r + '/'));

/** La página de un pedido: no depende del catálogo (la consulta a HL). */
export const esPedido = (pathname: string) => pathname.startsWith('/pedido/');

/**
 * Las páginas que se dibujan sin el catálogo: el pedido, la cuenta, los textos legales, la ayuda,
 * el botón de arrepentimiento y la baja de los avisos de stock. Con el catálogo caído se puede
 * entrar a la cuenta igual.
 */
export const sinCatalogo = (pathname: string) =>
	esPedido(pathname) ||
	pathname === '/cuenta' ||
	pathname.startsWith('/cuenta/') ||
	pathname === '/terminos' ||
	pathname === '/privacidad' ||
	pathname === '/arrepentimiento' ||
	pathname === '/avisos/baja' ||
	pathname.startsWith('/ayuda/');

/**
 * Si este pedido puede indexarse: hay dominio definitivo, se entró por ese dominio (no por un
 * alias de Vercel) y la ruta no es privada. Los filtros del buscador los decide su página.
 */
export function seIndexa(url: URL): boolean {
	const sitio = sitioUrl();
	if (!sitio || esPrivada(url.pathname)) return false;
	return new URL(sitio).host === url.host;
}

/** La dirección de una categoría (o subcategoría): la única forma del buscador que se indexa. */
export const rutaCategoria = (cat: string, sub?: string) =>
	`/buscar?cat=${encodeURIComponent(cat)}${sub ? `&sub=${encodeURIComponent(sub)}` : ''}`;

/** La marca como va en una dirección: «Black & Decker» → `black-decker`. */
export const slugMarca = (marca: string) =>
	marca
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

/** La página de una marca: se indexa (los filtros de /buscar, no). '' si no hay con qué armarla. */
export const rutaMarca = (marca: string) => {
	const slug = slugMarca(marca);
	return slug ? `/marca/${slug}` : '';
};

/** JSON para un <script type="application/ld+json">: un «<» cerraría la etiqueta, se escapa. */
export const jsonLd = (dato: unknown) =>
	`<script type="application/ld+json">${JSON.stringify(dato).replace(/</g, '\\u003c')}</` +
	`script>`;
