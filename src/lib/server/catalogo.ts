// ─── Lectura del catálogo desde la base de HL ───
//
// El sitio no tiene tablas propias ni sesión: lee, desde el servidor, las dos vistas públicas
// del esquema `tienda` (`catalogo` y `catalogo_categorias`), que sólo traen lo publicado desde
// HL. Si no hay base configurada, o no responde, muestra los datos inventados del prototipo y
// lo dice: el sitio no se cae por eso.
import { env } from '$env/dynamic/private';
import {
	CATEGORIAS_DEMO,
	PRODUCTOS_DEMO,
	iconoDeCategoria,
	type Categoria,
	type Nivel,
	type Producto
} from '$lib/datos';

export type Catalogo = { productos: Producto[]; categorias: Categoria[]; demo: boolean };

// El catálogo cambia poco: se guarda un minuto para no pedirlo en cada pantalla.
const DURA_MS = 60_000;
let guardado: { hasta: number; valor: Catalogo } | null = null;

const DEMO: Catalogo = { productos: PRODUCTOS_DEMO, categorias: CATEGORIAS_DEMO, demo: true };

async function leer<T>(base: string, clave: string, vista: string, consulta: string): Promise<T[]> {
	const res = await fetch(`${base}/rest/v1/${vista}?${consulta}`, {
		headers: { apikey: clave, authorization: `Bearer ${clave}`, 'accept-profile': 'tienda' },
		signal: AbortSignal.timeout(8_000)
	});
	if (!res.ok) throw new Error(`${vista}: ${res.status} ${(await res.text()).slice(0, 200)}`);
	return res.json();
}

export async function leerCatalogo(): Promise<Catalogo> {
	const base = env.SUPABASE_URL?.replace(/\/$/, '');
	const clave = env.SUPABASE_ANON_KEY;
	if (!base || !clave) return DEMO;
	if (guardado && guardado.hasta > Date.now()) return guardado.valor;

	try {
		const [filas, cats] = await Promise.all([
			leer<any>(base, clave, 'catalogo', 'select=*&order=publicada_en.desc'),
			leer<any>(base, clave, 'catalogo_categorias', 'select=*&order=orden,nombre')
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

		const productos: Producto[] = filas.map((f) => ({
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
			descripcion: String(f.descripcion ?? '')
				.split(/\n{2,}/)
				.map((p) => p.trim())
				.filter(Boolean),
			specs: (f.ficha ?? []) as [string, string][],
			imagenes: (f.fotos as any[]).map((m) => foto(m.ruta)),
			videos: (f.videos as string[]).map(foto),
			garantia: f.garantia ?? undefined,
			liquidacion: !!f.liquidacion,
			outlet:
				f.tipo === 'outlet' && f.outlet_estado
					? { estado: f.outlet_estado, detalle: f.outlet_detalle ?? '', garantia: f.garantia ?? '' }
					: undefined,
			vendidos: 0
		}));

		guardado = { hasta: Date.now() + DURA_MS, valor: { productos, categorias, demo: false } };
		return guardado.valor;
	} catch (err) {
		console.error('[catalogo] no se pudo leer de la base:', err);
		// Si ya había uno leído, sirve aunque esté viejo: mejor que mostrar datos inventados.
		return guardado?.valor ?? DEMO;
	}
}
