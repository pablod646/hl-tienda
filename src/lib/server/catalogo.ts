// ─── Lectura del catálogo desde la base de HL ───
//
// El sitio no tiene tablas propias ni sesión: lee, desde el SERVIDOR, las dos vistas del
// esquema `tienda` (`catalogo` y `catalogo_categorias`), que sólo traen lo publicado desde HL.
//
// Esas vistas no le devuelven nada a nadie que no mande la CLAVE DEL SITIO (encabezado
// `x-tienda-clave`): la genera un superadmin en GodMode de HL y va en la variable de entorno
// `TIENDA_CLAVE`. Es un secreto: sólo se usa acá, del lado del servidor, y nunca llega al
// navegador. Si falta alguna variable (desarrollo sin base), el sitio muestra los productos de
// ejemplo y lo dice. Si la base no responde, sirve el último catálogo leído y, si no hay
// ninguno, devuelve `caido`: nunca productos inventados en una tienda configurada.
import { descripcionHtml, textoPlano } from '$lib/descripcion';
import { env } from '$env/dynamic/private';
import {
	CATEGORIAS_DEMO,
	PRODUCTOS_DEMO,
	iconoDeCategoria,
	type Categoria,
	type Nivel,
	type Producto
} from '$lib/datos';

export type Catalogo = {
	productos: Producto[];
	categorias: Categoria[];
	demo: boolean;
	/**
	 * La base no contestó y no había un catálogo leído antes: no hay nada para mostrar. El sitio
	 * dice que está con un problema (y contesta 503), en vez de mostrar productos inventados.
	 */
	caido: boolean;
	/** % del cargo por pagar con Mercado Pago: lo que se ahorra quien transfiere. */
	pagoMpPct: number;
};

// El catálogo cambia poco: se guarda un minuto para no pedirlo en cada pantalla.
const DURA_MS = 60_000;
let guardado: { hasta: number; valor: Catalogo } | null = null;

const DEMO: Catalogo = {
	productos: PRODUCTOS_DEMO,
	categorias: CATEGORIAS_DEMO,
	demo: true,
	caido: false,
	pagoMpPct: 0
};

const CAIDO: Catalogo = { productos: [], categorias: [], demo: false, caido: true, pagoMpPct: 0 };

async function leer<T>(
	base: string,
	clave: string,
	sitio: string,
	vista: string,
	consulta: string
): Promise<T[]> {
	const res = await fetch(`${base}/rest/v1/${vista}?${consulta}`, {
		headers: {
			apikey: clave,
			authorization: `Bearer ${clave}`,
			'accept-profile': 'tienda',
			'x-tienda-clave': sitio
		},
		signal: AbortSignal.timeout(8_000)
	});
	if (!res.ok) throw new Error(`${vista}: ${res.status} ${(await res.text()).slice(0, 200)}`);
	return res.json();
}

export async function leerCatalogo(): Promise<Catalogo> {
	const base = env.SUPABASE_URL?.replace(/\/$/, '');
	const clave = env.SUPABASE_ANON_KEY;
	const sitio = env.TIENDA_CLAVE;
	if (!base || !clave || !sitio) return DEMO;
	if (guardado && guardado.hasta > Date.now()) return guardado.valor;

	try {
		const [filas, cats] = await Promise.all([
			leer<any>(base, clave, sitio, 'catalogo', 'select=*&order=publicada_en.desc'),
			leer<any>(base, clave, sitio, 'catalogo_categorias', 'select=*&order=orden,nombre')
		]);
		const foto = (ruta: string) =>
			`${base}/storage/v1/object/public/tienda/${ruta.split('/').map(encodeURIComponent).join('/')}`;

		const categorias: Categoria[] = cats
			.filter((c) => !c.padre_id)
			.map((m) => ({
				slug: m.slug,
				nombre: m.nombre,
				icono: iconoDeCategoria(m.nombre),
				subs: cats
					.filter((h) => h.padre_id === m.id)
					.map((h) => ({ slug: h.slug, nombre: h.nombre }))
			}));

		// En HL se carga el precio LIMPIO (contado o transferencia). El precio principal del sitio
		// es el de pagar con Mercado Pago: el limpio más ese cargo, calculado para que a HL le
		// quede el limpio. Es la misma cuenta que `precioConMercadoPago` de HL.
		const pagoMpPct = Number(filas[0]?.pago_mp_pct ?? 0) || 0;
		const queda = 1 - pagoMpPct / 100;
		const conMp = (limpio: number) => (queda > 0.01 ? Math.round(limpio / queda) : limpio);

		const productos: Producto[] = filas.map((f) => {
			const precio = conMp(Number(f.precio));
			// A cuánto se ve hoy en Mercado Libre (nuestra publicación Clásica activa más barata).
			// Hasta que la base tenga esa columna (migración de ofertas), vale la referencia anterior.
			const ml = Number(('precio_ml_hoy' in f ? f.precio_ml_hoy : f.precio_ml) ?? 0);
			// La oferta vigente: HL manda el % y el precio limpio ya rebajado; el del sitio sale de
			// ése con la misma cuenta que el precio normal.
			const o = f.oferta as { pct: number; hasta: string; precio: number } | null | undefined;
			const enOferta = o ? conMp(Number(o.precio)) : 0;
			return {
				...producto(f),
				precio,
				oferta:
					o && enOferta > 0 && enOferta < precio
						? { pct: Number(o.pct), precio: enOferta, hasta: o.hasta }
						: undefined,
				precioMl: ml > 0 ? ml : undefined,
				niveles: (f.niveles as any[]).map((n): Nivel =>
					n.tipo === 'precio'
						? { desde: n.desde, precio: conMp(Number(n.valor)) }
						: { desde: n.desde, pct: Number(n.valor) }
				)
			};
		});

		const valor: Catalogo = { productos, categorias, demo: false, caido: false, pagoMpPct };
		guardado = { hasta: Date.now() + DURA_MS, valor };
		return valor;

		function producto(f: any): Producto {
			return {
				slug: f.slug,
				sku: f.codigo ?? '',
				marca: f.marca ?? '',
				titulo: f.titulo,
				// Una publicación puede estar en una categoría o en una subcategoría.
				categoria: f.categoria_madre_slug ?? f.categoria_slug ?? '',
				sub: f.categoria_madre_slug ? f.categoria_slug : undefined,
				precio: Number(f.precio),
				niveles: (f.niveles as any[]).map((n): Nivel =>
					n.tipo === 'precio'
						? { desde: n.desde, precio: Number(n.valor) }
						: { desde: n.desde, pct: Number(n.valor) }
				),
				stock: f.stock ?? 0,
				peso: Number(f.peso_kg ?? 1),
				resumen: f.resumen ?? '',
				// Con formato para la ficha (siempre limpia acá, venga como venga de la base) y en
				// renglones de texto para Google y para compartir.
				descripcion: textoPlano(f.descripcion).split('\n').filter(Boolean),
				descripcionHtml: descripcionHtml(f.descripcion),
				specs: (f.ficha ?? []) as [string, string][],
				imagenes: (f.fotos as any[]).map((m) => foto(m.ruta)),
				// La clave `ajuste` llega desde la migración 20261202000003 de HL; antes, no viene.
				ajustes: Object.fromEntries(
					(f.fotos as any[])
						.filter((m) => m.ajuste === 'contener' || m.ajuste === 'cubrir')
						.map((m) => [foto(m.ruta), m.ajuste])
				),
				videos: (f.videos as string[]).map(foto),
				garantia: f.garantia ?? undefined,
				liquidacion: !!f.liquidacion,
				outlet:
					f.tipo === 'outlet' && f.outlet_estado
						? {
								estado: f.outlet_estado,
								detalle: f.outlet_detalle ?? '',
								garantia: f.garantia ?? ''
							}
						: undefined,
				vendidos: 0
			};
		}
	} catch (err) {
		console.error('[catalogo] no se pudo leer de la base:', err);
		// Si ya había uno leído, sirve aunque esté viejo. Si no, la tienda está caída: los productos
		// de ejemplo no (un cliente los tomaría por reales y Google borraría los verdaderos).
		return guardado?.valor ?? CAIDO;
	}
}
