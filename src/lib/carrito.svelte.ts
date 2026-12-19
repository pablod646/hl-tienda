// ─── Carrito (prototipo): vive en el navegador ───
// Guarda slugs y cantidades. Los productos (precio, stock, foto) no están en el navegador: se
// le piden al servidor al cargar y cada vez que se relee el catálogo, y quedan en `catalogo`.
import { untrack } from 'svelte';
import { MAXIMO_SLUGS } from './busqueda';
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
		// No se filtra contra el catálogo: los productos todavía no llegaron (y si la base no
		// contesta, el carrito quedaba vacío y el próximo guardado borraba lo que había). Lo que
		// ya no está publicado se va cuando el servidor contesta que no existe (`actualizar`).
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
	/** Ya se leyó lo guardado en este navegador (en el servidor, nunca). */
	leido = $state(false);
	/** Ya llegó la primera respuesta del servidor con los productos del carrito. */
	listo = $state(false);
	/**
	 * Todavía no se sabe qué hay en el carrito: no se leyó lo guardado, o se leyó y sus productos
	 * no llegaron. Mientras tanto se muestra una carga, no «tu carrito está vacío».
	 */
	cargando = $derived(!this.leido || (this.renglones.length > 0 && !this.listo));
	#turno = 0;
	#fallos = 0;
	#reintento: ReturnType<typeof setTimeout> | undefined;

	/** Se llama una vez en el navegador: en el servidor no hay localStorage. */
	cargar() {
		if (this.#cargado) return;
		this.#cargado = true;
		// Se llama desde un $effect: sin `untrack`, lo que lee y escribe lo volvería a disparar.
		untrack(() => {
			this.renglones = leer();
			this.leido = true;
			void this.actualizar();
		});
	}

	/**
	 * Le pide al servidor los productos del carrito, para que precio y stock estén al día. Se
	 * llama al cargar y cada vez que se relee el catálogo. Un producto que el servidor contesta
	 * que no existe deja el carrito; si la consulta falla (sin red, catálogo caído) no se
	 * descarta nada y se vuelve a intentar. `fresco`: sin usar lo que el navegador tenga guardado.
	 */
	async actualizar(fresco = false): Promise<void> {
		if (!this.#cargado) return;
		const slugs = untrack(() => this.renglones.map((r) => r.slug));
		const turno = ++this.#turno;
		clearTimeout(this.#reintento);
		if (slugs.length === 0) {
			this.listo = true;
			return;
		}
		try {
			const llegaron: Producto[] = [];
			for (let i = 0; i < slugs.length; i += MAXIMO_SLUGS) {
				const parte = slugs
					.slice(i, i + MAXIMO_SLUGS)
					.map(encodeURIComponent)
					.join(',');
				const res = await fetch(
					`/api/productos?slugs=${parte}`,
					fresco ? { cache: 'reload' } : undefined
				);
				const r = res.ok ? await res.json() : null;
				if (!Array.isArray(r?.productos)) throw new Error(`productos: ${res.status}`);
				llegaron.push(...r.productos);
			}
			// Si mientras tanto se pidió de nuevo, decide esa otra consulta.
			if (turno !== this.#turno) return;
			catalogo.sumar(llegaron);
			const vinieron = new Set(llegaron.map((p) => p.slug));
			catalogo.ausentar(slugs.filter((s) => !vinieron.has(s)));
			this.#fallos = 0;
			this.listo = true;
		} catch {
			// «Todavía no llegó» no es «ya no está publicado»: no se toca el carrito guardado.
			if (turno !== this.#turno) return;
			const espera = [2_000, 5_000, 15_000][this.#fallos++];
			// Después de eso, queda para la próxima vez que se relea el catálogo.
			if (espera) this.#reintento = setTimeout(() => void this.actualizar(), espera);
		}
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
			// Lo que todavía no llegó del servidor, o se despublicó estando en el carrito, no se muestra.
			.flatMap((r) => {
				const producto = catalogo.porSlug(r.slug);
				return producto ? [{ r, producto }] : [];
			})
			.map(({ r, producto }) => {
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
	/**
	 * Lo que muestra el contador del encabezado: mientras los productos no llegaron, las unidades
	 * guardadas (no cero).
	 */
	contador = $derived(
		this.listo ? this.unidades : this.renglones.reduce((t, r) => t + Number(r.cantidad), 0)
	);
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
		// De paso se va lo que ya no está publicado: sólo lo que el servidor contestó que no existe.
		// Uno que todavía no llegó se queda (al leer no se filtra: ver `leer`).
		const resto = this.renglones.filter((r) => r.slug !== slug && !catalogo.ausentes.has(r.slug));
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
