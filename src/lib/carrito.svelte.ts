// ─── Carrito (prototipo): vive en el navegador ───
import { catalogo } from './catalogo.svelte';
import type { Producto } from './datos';
import { precioUnitario } from './precio';

type Renglon = { slug: string; cantidad: number };
const CLAVE = 'hl-tienda-carrito';
/** El código del último pedido iniciado en este navegador (para retomarlo o soltarlo). */
export const PEDIDO_EN_CURSO = 'hl-tienda-pedido';

function leer(): Renglon[] {
	try {
		const v = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
		// No se filtra contra el catálogo: si al abrir el sitio todavía no cargó (la base no
		// contestó), el carrito quedaba vacío y el próximo guardado borraba lo que había. Lo que
		// ya no está publicado lo deja afuera `lineas`.
		return Array.isArray(v)
			? v.filter((r) => typeof r?.slug === 'string' && Number(r.cantidad) > 0)
			: [];
	} catch {
		return [];
	}
}

class Carrito {
	renglones = $state<Renglon[]>([]);
	/** El panel lateral del carrito. */
	abierto = $state(false);
	#cargado = false;

	/** Se llama una vez en el navegador: en el servidor no hay localStorage. */
	cargar() {
		if (this.#cargado) return;
		this.#cargado = true;
		this.renglones = leer();
	}
	#guardar() {
		try {
			localStorage.setItem(CLAVE, JSON.stringify(this.renglones));
		} catch {
			// Sin almacenamiento (modo privado): el carrito dura lo que dure la pestaña.
		}
	}

	lineas = $derived(
		this.renglones
			// Lo que se despublicó mientras estaba en el carrito, no se muestra.
			.filter((r) => catalogo.porSlug(r.slug))
			.map((r) => {
				const producto = catalogo.porSlug(r.slug) as Producto;
				const cantidad = Math.min(r.cantidad, Math.max(producto.stock, 0));
				const unitario = precioUnitario(producto, cantidad);
				return { producto, cantidad, unitario, subtotal: unitario * cantidad };
			})
			.filter((l) => l.cantidad > 0)
	);
	/** Productos del carrito cuya oferta terminó con la página abierta: subieron de precio. */
	subieron = $derived(
		this.lineas.flatMap((l) => {
			const v = catalogo.vencidas.get(l.producto.slug);
			return v ? [{ slug: l.producto.slug, titulo: l.producto.titulo, ...v }] : [];
		})
	);
	unidades = $derived(this.lineas.reduce((t, l) => t + l.cantidad, 0));
	subtotal = $derived(this.lineas.reduce((t, l) => t + l.subtotal, 0));
	/** Lo que se ahorra por comprar por cantidad, contra el precio de una unidad. */
	ahorro = $derived(
		this.lineas.reduce((t, l) => t + (l.producto.precio - l.unitario) * l.cantidad, 0)
	);
	kilos = $derived(this.lineas.reduce((t, l) => t + l.producto.peso * l.cantidad, 0));
	/** El envío gratis lo define HL (`catalogo.envioGratisDesde`; 0 = no hay). */
	envioGratis = $derived(
		catalogo.envioGratisDesde > 0 && this.subtotal >= catalogo.envioGratisDesde
	);
	faltaParaEnvioGratis = $derived(Math.max(0, catalogo.envioGratisDesde - this.subtotal));
	/** Cuánto del camino al envío gratis lleva el carrito, de 0 a 100. */
	avanceEnvioGratis = $derived(
		catalogo.envioGratisDesde > 0
			? Math.min(100, (this.subtotal / catalogo.envioGratisDesde) * 100)
			: 0
	);

	cantidadDe(slug: string) {
		return this.renglones.find((r) => r.slug === slug)?.cantidad ?? 0;
	}

	agregar(slug: string, cantidad = 1) {
		const p = catalogo.porSlug(slug);
		if (!p) return;
		const total = Math.min(p.stock, this.cantidadDe(slug) + cantidad);
		this.poner(slug, total);
	}

	poner(slug: string, cantidad: number) {
		const p = catalogo.porSlug(slug);
		if (!p) return;
		const n = Math.max(0, Math.min(p.stock, Math.floor(cantidad)));
		// De paso se va lo que ya no está publicado (al leer no se filtra: ver `leer`).
		const resto = this.renglones.filter((r) => r.slug !== slug && catalogo.porSlug(r.slug));
		this.renglones = n > 0 ? [...resto, { slug, cantidad: n }] : resto;
		this.#guardar();
	}

	quitar(slug: string) {
		this.poner(slug, 0);
	}

	vaciar() {
		this.renglones = [];
		this.#guardar();
	}
}

export const carrito = new Carrito();
