// ─── El catálogo que muestra el sitio ───
// Lo carga el servidor (src/lib/server/catalogo.ts) y el layout lo pone acá: todas las
// pantallas y el carrito leen de este mismo lugar. Es el mismo para todos los visitantes
// (publicaciones públicas), por eso puede vivir en un módulo.
import type { Categoria, Producto } from './datos';

class Catalogo {
	productos = $state.raw<Producto[]>([]);
	categorias = $state.raw<Categoria[]>([]);
	/** Se están mostrando los datos inventados (no hay base conectada). */
	demo = $state(false);

	/**
	 * Lo que se lista (inicio, búsqueda, categorías, relacionados): sólo lo que tiene stock. Sin
	 * stock no se muestra en ningún listado; quien entra directo a la ficha la ve como pausada.
	 */
	visibles = $derived(this.productos.filter((p) => p.stock > 0));

	marcas = $derived([...new Set(this.visibles.map((p) => p.marca).filter(Boolean))].sort());

	/** % que se ahorra pagando al contado o por transferencia (el cargo de Mercado Pago). */
	pagoMpPct = $state(0);

	/** Si hoy se hacen envíos (lo dice HL: hay cuenta de Andreani conectada). */
	hayEnvios = $state(false);
	/** Desde qué monto de productos el envío es gratis. 0 = no hay envío gratis. */
	envioGratisDesde = $state(0);

	poner(d: {
		productos: Producto[];
		categorias: Categoria[];
		demo: boolean;
		pagoMpPct?: number;
		envios?: { disponible: boolean; gratisDesde: number };
	}) {
		this.hayEnvios = !!d.envios?.disponible;
		this.envioGratisDesde = this.hayEnvios ? (d.envios?.gratisDesde ?? 0) : 0;
		this.pagoMpPct = d.pagoMpPct ?? 0;
		this.productos = d.productos;
		this.categorias = d.categorias;
		this.demo = d.demo;
	}

	porSlug(slug: string) {
		return this.productos.find((p) => p.slug === slug);
	}
	categoria(slug: string) {
		return this.categorias.find((c) => c.slug === slug);
	}
	sub(cat: string, slug: string) {
		return this.categoria(cat)?.subs.find((s) => s.slug === slug);
	}
}

export const catalogo = new Catalogo();

/** Las fotos de un producto: las reales, o los dibujos del prototipo si no tiene. */
export const imagenes = (p: Producto) =>
	p.imagenes?.length ? p.imagenes : [1, 2, 3].map((n) => `/img/demo/${p.slug}-${n}.svg`);
