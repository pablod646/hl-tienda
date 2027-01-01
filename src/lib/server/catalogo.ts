// ─── Lectura del catálogo desde la base de HL ───
//
// El sitio no tiene tablas propias ni sesión: lee, desde el SERVIDOR, las dos vistas del
// esquema `tienda` (`catalogo` y `catalogo_categorias`), que sólo traen lo publicado desde HL.
//
// Esas vistas no le devuelven nada a nadie que no mande la CLAVE DEL SITIO (encabezado
// `x-tienda-clave`): la genera un superadmin en GodMode de HL y va en la variable de entorno
// `TIENDA_CLAVE`. Es un secreto: sólo se usa acá, del lado del servidor, y nunca llega al
// navegador. Si falta alguna variable (desarrollo sin base), el sitio muestra los productos de
// ejemplo y lo dice. Si la base no responde, sirve el último catálogo leído (por este servidor o
// por otro: `./copia`) y, si no hay ninguno, devuelve `caido`: nunca productos inventados en una
// tienda configurada.
//
// Leer las vistas es caro (segundos: la base calcula stock y precios producto por producto), así
// que una visita casi nunca lo espera: con una copia de hasta cinco minutos se contesta con ella y
// se relee después. El precio y el stock los vuelve a controlar HL al crear el pedido.
import { descripcionHtml, textoPlano } from '$lib/descripcion';
import { env } from '$env/dynamic/private';
import { fijarCategorias } from '$lib/rutas';
import {
	CATEGORIAS_DEMO,
	PRODUCTOS_DEMO,
	iconoDeCategoria,
	type Categoria,
	type Nivel,
	type Producto
} from '$lib/datos';
import { avisarLeyendo, despues, guardarCopia, leerCopia, otroLeyendo, type Filas } from './copia';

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

// El catálogo cambia poco: durante un minuto no se vuelve a pedir.
const DURA_MS = 60_000;
// Hasta esta edad se contesta con lo que hay y se relee después; más viejo, la visita espera.
const SIN_ESPERAR_MS = 5 * 60_000;
// Después de una lectura que falló, cuánto se deja descansar a la base si hay algo que mostrar.
const DESCANSO_MS = 15_000;

/** Lo último que leyó este servidor. `en`: cuándo se leyó de la base. */
let guardado: { en: number; valor: Catalogo } | null = null;
let descansaHasta = 0;
/** La actualización en curso: las visitas que llegan mientras tanto esperan la misma. */
let actualizando: Promise<void> | null = null;
/** La relectura de la base que sigue después de contestar. */
let releyendo: Promise<void> | null = null;

const edad = () => (guardado ? Date.now() - guardado.en : Infinity);
const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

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

// La base entrega como mucho mil filas por pedido (`max_rows`): el catálogo se pide de a tandas
// hasta que una viene incompleta. Sin esto, el sitio mostraba sólo las mil publicaciones más
// nuevas. Una tras otra, no a la vez: la vista es cara y dos lecturas juntas se frenan entre sí.
const TANDA = 1000;
const MAX_TANDAS = 20;

async function leerTodo<T>(
	base: string,
	clave: string,
	sitio: string,
	vista: string,
	consulta: string
): Promise<T[]> {
	const todo: T[] = [];
	for (let i = 0; i < MAX_TANDAS; i++) {
		const tanda = await leer<T>(
			base,
			clave,
			sitio,
			vista,
			`${consulta}&limit=${TANDA}&offset=${i * TANDA}`
		);
		todo.push(...tanda);
		if (tanda.length < TANDA) break;
	}
	return todo;
}

type Conexion = { base: string; clave: string; sitio: string };

function conexion(): Conexion | null {
	const base = env.SUPABASE_URL?.replace(/\/$/, '');
	const clave = env.SUPABASE_ANON_KEY;
	const sitio = env.TIENDA_CLAVE;
	return base && clave && sitio ? { base, clave, sitio } : null;
}

export async function leerCatalogo(): Promise<Catalogo> {
	const con = conexion();
	if (!con) {
		fijarCategorias(DEMO.categorias);
		return DEMO;
	}
	if (edad() < DURA_MS) return guardado!.valor;

	// Una sola actualización a la vez por servidor.
	actualizando ??= actualizar(con).finally(() => (actualizando = null));
	if (edad() < SIN_ESPERAR_MS) despues(actualizando);
	else await actualizando;
	// Lo último que se leyó sirve aunque esté viejo. Sin nada, la tienda está caída: los productos
	// de ejemplo no (un cliente los tomaría por reales y Google borraría los verdaderos).
	return guardado?.valor ?? CAIDO;
}

/** Se queda con esa lectura si es más nueva que la que hay. */
function usar(con: Conexion, v: Filas | null) {
	if (v && v.en > (guardado?.en ?? 0)) guardado = { en: v.en, valor: armar(con.base, v) };
}

/** Trae el catálogo: de la copia que dejó otro servidor o, si está vieja, de la base. Nunca falla. */
async function actualizar(con: Conexion): Promise<void> {
	usar(con, await leerCopia());
	if (edad() < DURA_MS) return;

	if (edad() < SIN_ESPERAR_MS) {
		// La visita no tiene por qué esperar a la base: se relee después de contestarle.
		releyendo ??= releer(con).finally(() => (releyendo = null));
		despues(releyendo);
		return;
	}
	// Con algo para mostrar, la base descansa un rato después de fallar.
	if (guardado && Date.now() < descansaHasta) return;

	// Si otro servidor ya está leyendo, se espera lo suyo en vez de pedir lo mismo.
	// Con una copia vieja a mano se espera poco: dos segundos, y se muestra ésa.
	for (let i = 0; await otroLeyendo(); i++) {
		if (guardado && i >= 4) return;
		if (i >= 12) break;
		await esperar(500);
		usar(con, await leerCopia());
		if (edad() < SIN_ESPERAR_MS) return;
	}
	await leerBase(con);
	if (guardado) return;
	// Falló y no hay nada que mostrar, quizá porque varios servidores arrancaron juntos: alguno
	// pudo haber terminado. Si no, un intento más, cada uno en su momento.
	await esperar(300 + Math.random() * 1200);
	usar(con, await leerCopia());
	if (!guardado) await leerBase(con);
}

/** Relee sólo si nadie lo está haciendo y la base no acaba de fallar. */
async function releer(con: Conexion): Promise<void> {
	if (Date.now() < descansaHasta || (await otroLeyendo())) return;
	await leerBase(con);
}

async function leerBase(con: Conexion): Promise<void> {
	const { base, clave, sitio } = con;
	const en = Date.now();
	await avisarLeyendo(true);
	try {
		const [filas, cats] = await Promise.all([
			leerTodo<any>(base, clave, sitio, 'catalogo', 'select=*&order=publicada_en.desc,id'),
			leer<any>(base, clave, sitio, 'catalogo_categorias', 'select=*&order=orden,nombre')
		]);
		const v = { en, filas, cats };
		usar(con, v);
		await guardarCopia(v);
	} catch (err) {
		descansaHasta = Date.now() + DESCANSO_MS;
		console.error('[catalogo] no se pudo leer de la base:', err);
	} finally {
		await avisarLeyendo(false);
	}
}

/** Las filas de la base, como las usa el sitio. */
function armar(base: string, { filas, cats }: Filas): Catalogo {
	const foto = (ruta: string) =>
		`${base}/storage/v1/object/public/tienda/${ruta.split('/').map(encodeURIComponent).join('/')}`;

	const categorias: Categoria[] = cats
		.filter((c) => !c.padre_id)
		.map((m) => ({
			slug: m.slug,
			nombre: m.nombre,
			icono: iconoDeCategoria(m.nombre),
			subs: cats.filter((h) => h.padre_id === m.id).map((h) => ({ slug: h.slug, nombre: h.nombre }))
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

	fijarCategorias(categorias);
	return { productos, categorias, demo: false, caido: false, pagoMpPct };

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
			// Llega desde la migración 20261231000036 de HL; antes, no viene (y no se supone).
			iva: f.iva_pct == null ? undefined : Number(f.iva_pct),
			// Llega desde la migración 20261231000039 de HL; antes, no viene.
			gtin: typeof f.gtin === 'string' && f.gtin ? f.gtin : undefined,
			stock: f.stock ?? 0,
			peso: Number(f.peso_kg ?? 1),
			resumen: f.resumen ?? '',
			// Con formato para la ficha (siempre limpia acá, venga como venga de la base) y en
			// renglones de texto para Google y para compartir.
			descripcion: textoPlano(f.descripcion).split('\n').filter(Boolean),
			descripcionHtml: descripcionHtml(f.descripcion),
			specs: (f.ficha ?? []) as [string, string][],
			imagenes: (f.fotos as any[]).map((m) => foto(m.ruta)),
			// `chica` y `grande` llegan desde la migración 20261231000021 de HL; antes, no vienen.
			avif: (f.fotos as any[]).map((m) => !!m.chica && !!m.grande),
			// La clave `ajuste` llega desde la migración 20261202000003 de HL; antes, no viene.
			ajustes: Object.fromEntries(
				(f.fotos as any[])
					.filter((m) => m.ajuste === 'contener' || m.ajuste === 'cubrir')
					.map((m) => [foto(m.ruta), m.ajuste])
			),
			videos: (f.videos as string[]).map(foto),
			garantia: f.garantia ?? undefined,
			// Llega desde la migración 20261231000019 de HL; antes, no viene.
			actualizada: f.actualizada_en ?? undefined,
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
}
