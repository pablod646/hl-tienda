// ─── Carrito (prototipo): vive en el navegador ───
import { ENVIO_GRATIS_DESDE, porSlug, type Producto } from './datos';
import { precioUnitario } from './precio';

type Renglon = { slug: string; cantidad: number };
const CLAVE = 'hl-tienda-carrito';

function leer(): Renglon[] {
	try {
		const v = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
		return Array.isArray(v) ? v.filter((r) => porSlug(r?.slug) && r.cantidad > 0) : [];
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
			.map((r) => {
				const producto = porSlug(r.slug) as Producto;
				const unitario = precioUnitario(producto, r.cantidad);
				return { producto, cantidad: r.cantidad, unitario, subtotal: unitario * r.cantidad };
			})
			.filter((l) => l.producto)
	);
	unidades = $derived(this.renglones.reduce((t, r) => t + r.cantidad, 0));
	subtotal = $derived(this.lineas.reduce((t, l) => t + l.subtotal, 0));
	/** Lo que se ahorra por comprar por cantidad, contra el precio de una unidad. */
	ahorro = $derived(
		this.lineas.reduce((t, l) => t + (l.producto.precio - l.unitario) * l.cantidad, 0)
	);
	kilos = $derived(this.lineas.reduce((t, l) => t + l.producto.peso * l.cantidad, 0));
	envioGratis = $derived(this.subtotal >= ENVIO_GRATIS_DESDE);
	faltaParaEnvioGratis = $derived(Math.max(0, ENVIO_GRATIS_DESDE - this.subtotal));

	cantidadDe(slug: string) {
		return this.renglones.find((r) => r.slug === slug)?.cantidad ?? 0;
	}

	agregar(slug: string, cantidad = 1) {
		const p = porSlug(slug);
		if (!p) return;
		const total = Math.min(p.stock, this.cantidadDe(slug) + cantidad);
		this.poner(slug, total);
	}

	poner(slug: string, cantidad: number) {
		const p = porSlug(slug);
		if (!p) return;
		const n = Math.max(0, Math.min(p.stock, Math.floor(cantidad)));
		const resto = this.renglones.filter((r) => r.slug !== slug);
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
