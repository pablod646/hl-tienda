// ─── El catálogo que muestra el sitio ───
// Lo carga el servidor (src/lib/server/catalogo.ts) y el layout lo pone acá: todas las
// pantallas y el carrito leen de este mismo lugar. Es el mismo para todos los visitantes
// (publicaciones públicas), por eso puede vivir en un módulo.
import type { Categoria, Producto } from './datos';
import { conOfertaVigente, type OpcionCuotas } from './precio';
import { reloj } from './reloj.svelte';

class Catalogo {
	/** Como llegan del servidor: precio normal y, si tiene, su oferta. */
	#crudos = $state.raw<Producto[]>([]);
	// Cuántas ofertas ya terminaron: cambia sólo en el momento en que una llega a su fin, y ahí
	// los productos vuelven solos a su precio normal (no se recalculan a cada segundo).
	#terminadas = $derived(
		this.#crudos.filter((p) => p.oferta && new Date(p.oferta.hasta).getTime() <= reloj.ahora).length
	);
	/** Los productos como se venden ahora: con el precio de su oferta mientras dura. */
	productos = $derived.by(() => {
		void this.#terminadas;
		const ahora = reloj.ya();
		return this.#crudos.map((p) => conOfertaVigente(p, ahora));
	});
	/**
	 * Las ofertas que terminaron con la página abierta (el servidor sólo manda las vigentes):
	 * por producto, el precio que tenía y el que tiene ahora. Para avisar en el carrito y el pago.
	 */
	vencidas = $derived.by(() => {
		void this.#terminadas;
		const ahora = reloj.ya();
		const m = new Map<string, { antes: number; ahora: number }>();
		for (const p of this.#crudos)
			if (p.oferta && new Date(p.oferta.hasta).getTime() <= ahora)
				m.set(p.slug, { antes: p.oferta.precio, ahora: p.precio });
		return m;
	});
	categorias = $state.raw<Categoria[]>([]);
	/** Se están mostrando los datos inventados (no hay base conectada). */
	demo = $state(false);
	/** La base no contestó y no hay catálogo para mostrar (ver `caido` en `$lib/server/catalogo`). */
	caido = $state(false);

	/**
	 * Lo que se lista (inicio, búsqueda, categorías, relacionados): sólo lo que tiene stock. Sin
	 * stock no se muestra en ningún listado; quien entra directo a la ficha la ve como pausada.
	 */
	visibles = $derived(this.productos.filter((p) => p.stock > 0));

	/** Hay al menos una oferta vigente para mostrar. */
	hayOfertas = $derived(this.visibles.some((p) => !!p.oferta && !p.outlet));
	/** Hay algo en outlet (unidades con detalle o liquidación): sin eso no se ofrece el enlace. */
	hayOutlet = $derived(this.visibles.some((p) => !!p.outlet || !!p.liquidacion));

	/** Cuántos productos que se listan hay en cada categoría (por slug de la categoría madre). */
	cuantosPorCategoria = $derived.by(() => {
		const m = new Map<string, number>();
		for (const p of this.visibles) m.set(p.categoria, (m.get(p.categoria) ?? 0) + 1);
		return m;
	});
	/** Cuántos productos que se listan hay en cada subcategoría, por `categoría/sub`. */
	cuantosPorSub = $derived.by(() => {
		const m = new Map<string, number>();
		for (const p of this.visibles)
			if (p.sub) m.set(`${p.categoria}/${p.sub}`, (m.get(`${p.categoria}/${p.sub}`) ?? 0) + 1);
		return m;
	});
	/**
	 * Las categorías que se muestran: sólo las que tienen algo para comprar (una vacía llevaría a
	 * una búsqueda sin resultados), en el orden que se les dio en HL. Por cantidad, la barra
	 * cambiaba de lugar cada vez que se publicaba algo.
	 */
	categoriasVisibles = $derived(
		this.categorias.filter((c) => (this.cuantosPorCategoria.get(c.slug) ?? 0) > 0)
	);
	/** La foto de cada categoría: la principal de su producto publicado más nuevo. */
	fotoDeCategoria = $derived.by(() => {
		const m = new Map<string, string>();
		// `visibles` viene del más nuevo al más viejo (el servidor ordena por fecha de publicación).
		for (const p of this.visibles) {
			const foto = p.imagenes?.[0];
			if (foto && !p.outlet && !m.has(p.categoria)) m.set(p.categoria, foto);
		}
		return m;
	});

	marcas = $derived([...new Set(this.visibles.map((p) => p.marca).filter(Boolean))].sort());

	/** % que se ahorra pagando al contado o por transferencia (el cargo de Mercado Pago). */
	pagoMpPct = $state(0);

	/** Si hoy se hacen envíos (lo dice HL: tiene conectado un transportista). */
	hayEnvios = $state(false);
	/** Cómo se eligen las sucursales (ver `Envios` en `$lib/server/hl`). */
	puntosEnvio = $state<'cotizacion' | 'sucursales'>('sucursales');
	/** Qué formas de entrega se ofrecen hoy (las prende el Jefe en HL). */
	entregas = $state({ retiro: true, domicilio: false, sucursal: false });
	/** Desde qué monto de productos el envío es gratis. 0 = no hay envío gratis. */
	envioGratisDesde = $state(0);

	/** En cuántas cuotas se puede pagar con Mercado Pago (vacío = sólo en un pago). */
	cuotas = $state<OpcionCuotas[]>([]);
	/** La opción de más cuotas: la que se anuncia en la ficha y la tarjeta. */
	maxCuotas = $derived(this.cuotas.at(-1) ?? null);

	poner(d: {
		productos: Producto[];
		categorias: Categoria[];
		demo: boolean;
		caido?: boolean;
		pagoMpPct?: number;
		envios?: {
			disponible: boolean;
			gratisDesde: number;
			puntos?: 'cotizacion' | 'sucursales';
			entregas?: { retiro: boolean; domicilio: boolean; sucursal: boolean };
		};
		cuotas?: OpcionCuotas[];
		ahora?: number;
	}) {
		// Si la base deja de contestar con la página abierta (al releer o al navegar), se sigue
		// con el catálogo que ya se tenía: no se le borra la tienda a quien está comprando.
		if (d.caido && this.#crudos.length > 0) return;
		this.caido = !!d.caido;
		this.cuotas = d.cuotas ?? [];
		reloj.sincronizar(d.ahora);
		this.hayEnvios = !!d.envios?.disponible;
		this.envioGratisDesde = this.hayEnvios ? (d.envios?.gratisDesde ?? 0) : 0;
		this.entregas = d.envios?.entregas ?? {
			retiro: true,
			domicilio: this.hayEnvios,
			sucursal: this.hayEnvios
		};
		this.puntosEnvio = d.envios?.puntos === 'cotizacion' ? 'cotizacion' : 'sucursales';
		this.pagoMpPct = d.pagoMpPct ?? 0;
		this.#crudos = d.productos;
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

/** «1 producto», «12 productos». */
export const productosTexto = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`;

/** Las fotos de un producto: las reales, o los dibujos del prototipo si no tiene. */
export const imagenes = (p: Producto) =>
	p.imagenes?.length ? p.imagenes : [1, 2, 3].map((n) => `/img/demo/${p.slug}-${n}.svg`);
