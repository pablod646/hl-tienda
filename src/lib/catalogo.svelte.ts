// ─── Lo que este navegador conoce del catálogo ───
// El catálogo entero vive en el servidor del sitio. Acá está lo que llegó: los productos que
// mostró cada página (los suma con `sumar`) y un resumen del catálogo entero, ya contado, que
// pone el layout (`poner`): cuántos productos hay en cada categoría, si hay ofertas, las marcas.
// Todas las pantallas y el carrito leen de este mismo lugar.
import { untrack } from 'svelte';
import { browser } from '$app/environment';
import { chica, grande } from './foto';
import { RESUMEN_VACIO, type Resumen } from './busqueda';
import type { Categoria, Producto } from './datos';
import { conOfertaVigente, conTransferencia, type OpcionCuotas } from './precio';
import { reloj } from './reloj.svelte';
import { fijarCategorias } from './rutas';

class Catalogo {
	/** Los productos conocidos, por slug, como llegan del servidor: precio normal y, si tiene, su oferta. */
	#conocidos = $state.raw<Map<string, Producto>>(new Map());
	/** Los que el servidor ya contestó que no existen (o que se despublicaron). */
	ausentes = $state.raw<Set<string>>(new Set());
	// Cuántas ofertas ya terminaron: cambia sólo en el momento en que una llega a su fin, y ahí
	// los productos vuelven solos a su precio normal (no se recalculan a cada segundo).
	#terminadas = $derived.by(() => {
		let n = 0;
		for (const p of this.#conocidos.values())
			if (p.oferta && new Date(p.oferta.hasta).getTime() <= reloj.ahora) n++;
		return n;
	});
	/** Los conocidos como se venden ahora: con el precio de su oferta mientras dura. */
	#vigentes = $derived.by(() => {
		void this.#terminadas;
		const ahora = reloj.ya();
		const m = new Map<string, Producto>();
		for (const [slug, p] of this.#conocidos) m.set(slug, conOfertaVigente(p, ahora));
		return m;
	});
	productos = $derived([...this.#vigentes.values()]);
	/**
	 * Las ofertas que terminaron con la página abierta (el servidor sólo manda las vigentes):
	 * por producto, el precio que tenía y el que tiene ahora. Para avisar en el carrito y el pago.
	 */
	vencidas = $derived.by(() => {
		void this.#terminadas;
		const ahora = reloj.ya();
		const m = new Map<string, { antes: number; ahora: number }>();
		for (const p of this.#conocidos.values())
			if (p.oferta && new Date(p.oferta.hasta).getTime() <= ahora)
				m.set(p.slug, { antes: p.oferta.precio, ahora: p.precio });
		return m;
	});
	categorias = $state.raw<Categoria[]>([]);
	/** Se están mostrando los datos inventados (no hay base conectada). */
	demo = $state(false);
	/** La base no contestó y no hay catálogo para mostrar (ver `caido` en `$lib/server/catalogo`). */
	caido = $state(false);

	// Lo que sigue lo cuenta el servidor sobre todo lo que se lista (lo que tiene stock: sin stock
	// no se muestra en ningún listado; quien entra directo a la ficha la ve como pausada).
	#resumen = $state.raw<Resumen>(RESUMEN_VACIO);
	/** Cuántos productos se listan. */
	total = $derived(this.#resumen.total);
	/** Hay al menos una oferta vigente para mostrar. */
	hayOfertas = $derived(this.#resumen.hayOfertas);
	/** Hay algo en outlet (unidades con detalle o liquidación): sin eso no se ofrece el enlace. */
	hayOutlet = $derived(this.#resumen.hayOutlet);
	/** Cuántos productos que se listan hay en cada categoría (por slug de la categoría madre). */
	cuantosPorCategoria = $derived(new Map(Object.entries(this.#resumen.porCategoria)));
	/** Cuántos productos que se listan hay en cada subcategoría, por `categoría/sub`. */
	cuantosPorSub = $derived(new Map(Object.entries(this.#resumen.porSub)));
	/**
	 * Las categorías que se muestran: sólo las que tienen algo para comprar (una vacía llevaría a
	 * una búsqueda sin resultados), en el orden que se les dio en HL. Por cantidad, la barra
	 * cambiaba de lugar cada vez que se publicaba algo.
	 */
	categoriasVisibles = $derived(
		this.categorias.filter((c) => (this.cuantosPorCategoria.get(c.slug) ?? 0) > 0)
	);
	/** La foto de cada categoría: la principal de su producto publicado más nuevo. */
	fotoDeCategoria = $derived(new Map(Object.entries(this.#resumen.fotoDeCategoria)));

	marcas = $derived(this.#resumen.marcas);

	/** % que se ahorra pagando con transferencia (el cargo de Mercado Pago). */
	pagoMpPct = $state(0);
	#transferencia = $state(true);
	/** Hay un precio con transferencia distinto del de Mercado Pago, y hoy se puede pagar así. */
	hayTransferencia = $derived(this.#transferencia && this.pagoMpPct > 0);
	/** Lo que se paga con transferencia por ese monto; el mismo monto si hoy no se ofrece. */
	porTransferencia(monto: number) {
		return this.hayTransferencia ? conTransferencia(monto, this.pagoMpPct) : monto;
	}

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

	/** De qué resumido salió cada producto completo que se actualizó con uno (ver `sumar`). */
	#origen = new WeakMap<Producto, Producto>();
	/** Ya hubo un catálogo en esta visita (para no borrarlo si después la base no contesta). */
	#tuvo = false;

	poner(d: {
		categorias: Categoria[];
		resumen?: Resumen;
		demo: boolean;
		caido?: boolean;
		pagoMpPct?: number;
		transferencia?: boolean;
		envios?: {
			disponible: boolean;
			gratisDesde: number;
			puntos?: 'cotizacion' | 'sucursales';
			entregas?: { retiro: boolean; domicilio: boolean; sucursal: boolean };
		};
		cuotas?: OpcionCuotas[];
		ahora?: number;
	}) {
		// En el servidor este módulo es el mismo para todas las visitas: cada página empieza sin
		// productos conocidos y suma los suyos.
		if (!browser) {
			this.#conocidos = new Map();
			this.ausentes = new Set();
		}
		// Si la base deja de contestar con la página abierta (al releer o al navegar), se sigue
		// con el catálogo que ya se tenía: no se le borra la tienda a quien está comprando.
		if (d.caido && browser && this.#tuvo) return;
		this.#tuvo = !d.caido;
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
		this.#transferencia = d.transferencia ?? true;
		this.#resumen = d.resumen ?? RESUMEN_VACIO;
		this.categorias = d.categorias;
		// Las direcciones de categorías y productos salen de acá: ver `$lib/rutas`.
		fijarCategorias(d.categorias);
		this.demo = d.demo;
	}

	/**
	 * Suma (o reemplaza) productos que mandó el servidor. Uno resumido que llega sobre uno completo
	 * ya conocido lo actualiza todo menos lo pesado: no le borra la descripción a la ficha que se
	 * está mirando.
	 */
	sumar(productos: Producto[] | undefined | null) {
		if (!productos?.length) return;
		// Sin `untrack`, un efecto que suma dependería de lo mismo que escribe.
		untrack(() => {
			let nuevos: Map<string, Producto> | null = null;
			let vuelven: Set<string> | null = null;
			for (const p of productos) {
				const antes = (nuevos ?? this.#conocidos).get(p.slug);
				// El mismo que ya se sumó (la página suma al armarse y otra vez en su efecto): nada cambia.
				if (antes === p || (antes && this.#origen.get(antes) === p)) continue;
				nuevos ??= new Map(this.#conocidos);
				let queda = p;
				if (p.resumido && antes && !antes.resumido) {
					queda = {
						...p,
						descripcion: antes.descripcion,
						descripcionHtml: antes.descripcionHtml,
						specs: antes.specs,
						videos: antes.videos,
						resumido: undefined
					};
					this.#origen.set(queda, p);
				}
				nuevos.set(p.slug, queda);
				if (this.ausentes.has(p.slug)) (vuelven ??= new Set(this.ausentes)).delete(p.slug);
			}
			if (nuevos) this.#conocidos = nuevos;
			if (vuelven) this.ausentes = vuelven;
		});
	}

	/** El servidor contestó que esos productos no existen: dejan de conocerse. */
	ausentar(slugs: string[]) {
		if (!slugs.length) return;
		untrack(() => {
			const conocidos = new Map(this.#conocidos);
			for (const s of slugs) conocidos.delete(s);
			if (conocidos.size !== this.#conocidos.size) this.#conocidos = conocidos;
			this.ausentes = new Set([...this.ausentes, ...slugs]);
		});
	}

	porSlug(slug: string) {
		return this.#vigentes.get(slug);
	}
	/** Los conocidos de esa lista de slugs, en su orden y sin repetir. */
	deSlugs(slugs: string[] | undefined | null): Producto[] {
		const vigentes = this.#vigentes;
		const lista: Producto[] = [];
		for (const s of new Set(slugs ?? [])) {
			const p = vigentes.get(s);
			if (p) lista.push(p);
		}
		return lista;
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

/** Las fotos de un producto, originales: las reales, o los dibujos del prototipo si no tiene. */
export const imagenes = (p: Producto) =>
	p.imagenes?.length ? p.imagenes : [1, 2, 3].map((n) => `/img/demo/${p.slug}-${n}.svg`);
/** Las mismas, del tamaño de una tarjeta. La que no tiene su copia va entera. */
export const imagenesChicas = (p: Producto) =>
	imagenes(p).map((f, i) => (p.avif?.[i] ? chica(f) : f));
/** Las mismas, para la ficha. */
export const imagenesGrandes = (p: Producto) =>
	imagenes(p).map((f, i) => (p.avif?.[i] ? grande(f) : f));
