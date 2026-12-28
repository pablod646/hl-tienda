// ─── Favoritos: las publicaciones que guardó esta persona ───
// Sin cuenta viven en su navegador (localStorage) y no se mandan a ningún lado. Con cuenta los
// guarda HL: al entrar, los del navegador se suman a los de la cuenta y dejan de estar acá; al
// salir, en el navegador no queda nada de la cuenta. Se guardan la dirección y el título: precio,
// foto y stock salen del catálogo, como en el carrito.
import { untrack } from 'svelte';
import { invalidateAll } from '$app/navigation';
import { toast } from '@taishods/ui';
import {
	avisoDeUnion,
	conFavorito,
	deHl,
	leerGuardados,
	sinFavorito,
	TOPE_FAVORITOS,
	type Favorito
} from './favoritos';

const CLAVE = 'hl-tienda-favoritos';
const LIMITE = `Llegaste a ${TOPE_FAVORITOS} favoritos. Quitá alguno para guardar otro.`;

function leer(): Favorito[] {
	try {
		return leerGuardados(localStorage.getItem(CLAVE));
	} catch {
		return [];
	}
}

type Respuesta = {
	ok?: boolean;
	motivo?: string;
	mensaje?: string;
	favoritos?: unknown;
	agregados?: number;
	fuera?: unknown[];
};

async function pedir(body?: Record<string, unknown>): Promise<{ status: number; r: Respuesta }> {
	try {
		const res = await fetch('/favoritos/datos', {
			method: body ? 'POST' : 'GET',
			headers: body ? { 'content-type': 'application/json' } : undefined,
			body: body ? JSON.stringify(body) : undefined
		});
		return { status: res.status, r: ((await res.json().catch(() => null)) ?? {}) as Respuesta };
	} catch {
		return { status: 0, r: {} };
	}
}

class Favoritos {
	/** El más nuevo primero. */
	lista = $state.raw<Favorito[]>([]);
	/** Ya se sabe qué hay guardado (en el servidor, nunca). */
	listo = $state(false);
	/** Con cuenta: no se pudieron leer los de la cuenta. */
	error = $state(false);
	/** Los guarda la cuenta (si no, este navegador). */
	conCuenta = $state(false);
	#slugs = $derived(new Set(this.lista.map((f) => f.slug)));
	contador = $derived(this.lista.length);
	#iniciado: boolean | null = null;
	#escucha = false;
	// Los pedidos a la cuenta van de a uno y en orden: guardar y quitar seguidos no se pisan.
	#cola: Promise<unknown> = Promise.resolve();

	tiene(slug: string) {
		return this.#slugs.has(slug);
	}

	/**
	 * Se llama en el navegador al abrir el sitio y cada vez que alguien entra o sale. `conCuenta`:
	 * hay sesión y HL guarda favoritos.
	 */
	iniciar(conCuenta: boolean) {
		// Se llama desde un $effect: sin `untrack`, lo que lee y escribe lo volvería a disparar.
		untrack(() => {
			if (this.#iniciado === conCuenta) return;
			this.#iniciado = conCuenta;
			this.conCuenta = conCuenta;
			this.error = false;
			if (!this.#escucha) {
				this.#escucha = true;
				// Otra pestaña guardó o quitó uno: sin cuenta, ésta lo ve en el momento.
				addEventListener('storage', (e) => {
					if (e.key === CLAVE && !this.conCuenta) this.lista = leer();
				});
			}
			if (!conCuenta) {
				this.lista = leer();
				this.listo = true;
				return;
			}
			this.listo = false;
			this.lista = [];
			void this.#encolar(() => this.#traerDeLaCuenta());
		});
	}

	/** Vuelve a leer los de la cuenta (el «Reintentar» de la página). */
	reintentar() {
		if (!this.conCuenta) return Promise.resolve();
		this.error = false;
		this.listo = false;
		return this.#encolar(() => this.#traerDeLaCuenta());
	}

	/** Guarda una publicación. Con la lista llena avisa y no la guarda. */
	guardar(slug: string, titulo: string) {
		if (this.tiene(slug)) return;
		const nueva = conFavorito(this.lista, { slug, titulo, guardado: new Date().toISOString() });
		if (!nueva) {
			toast('No se guardó', { description: LIMITE, variant: 'danger' });
			return;
		}
		// Se ve guardada en el momento; si la cuenta dice que no, vuelve atrás.
		this.lista = nueva;
		if (!this.conCuenta) return this.#guardarLocal();
		void this.#encolar(() => this.#enLaCuenta('guardar', slug, titulo));
	}

	quitar(slug: string) {
		const era = this.lista.find((f) => f.slug === slug);
		if (!era) return;
		this.lista = sinFavorito(this.lista, slug);
		if (!this.conCuenta) return this.#guardarLocal();
		void this.#encolar(() => this.#enLaCuenta('quitar', slug, era.titulo));
	}

	#encolar(tarea: () => Promise<void>) {
		const turno = this.#cola.then(tarea, tarea);
		this.#cola = turno.catch(() => {});
		return turno;
	}

	#guardarLocal() {
		try {
			localStorage.setItem(CLAVE, JSON.stringify(this.lista));
		} catch {
			// Sin almacenamiento (modo privado): duran lo que dure la pestaña.
		}
	}

	/** Al entrar: los del navegador se suman a la cuenta y, si entraron, dejan de estar acá. */
	async #traerDeLaCuenta() {
		const locales = leer();
		const { status, r } = locales.length
			? await pedir({ accion: 'unir', slugs: locales.map((f) => f.slug) })
			: await pedir();
		if (!this.conCuenta) return;
		if (status === 401) return this.#sinSesion();
		if (!r.ok) {
			// No se tocan los del navegador: se vuelve a probar la próxima vez.
			this.error = true;
			this.listo = true;
			return;
		}
		this.lista = deHl(r.favoritos);
		this.listo = true;
		if (!locales.length) return;
		try {
			localStorage.removeItem(CLAVE);
		} catch {
			// Sin almacenamiento no había nada que borrar.
		}
		const aviso = avisoDeUnion(Number(r.agregados) || 0, r.fuera?.length ?? 0);
		if (aviso) toast('Tus favoritos', { description: aviso });
	}

	async #enLaCuenta(accion: 'guardar' | 'quitar', slug: string, titulo: string) {
		const { status, r } = await pedir({ accion, slug });
		if (r.ok || !this.conCuenta) return;
		if (status === 401) {
			// La sesión venció: se sigue como invitado y lo que se quiso guardar queda en el navegador.
			this.#sinSesion();
			if (accion === 'guardar') this.guardar(slug, titulo);
			return;
		}
		// No se pudo: la lista vuelve a ser la de la cuenta.
		const de = await pedir();
		if (de.r.ok) this.lista = deHl(de.r.favoritos);
		else
			this.lista =
				accion === 'guardar'
					? sinFavorito(this.lista, slug)
					: (conFavorito(this.lista, { slug, titulo, guardado: '' }) ?? this.lista);
		toast(accion === 'guardar' ? 'No se guardó' : 'No se pudo quitar', {
			description:
				r.motivo === 'limite'
					? LIMITE
					: r.motivo === 'no_existe'
						? 'Esa publicación ya no está en la tienda.'
						: 'Tuvimos un problema. Probá de nuevo en un momento.',
			variant: 'danger'
		});
	}

	#sinSesion() {
		this.#iniciado = false;
		this.conCuenta = false;
		this.error = false;
		this.lista = leer();
		this.listo = true;
		// El encabezado deja de mostrar la cuenta (el sitio ya borró la cookie).
		void invalidateAll();
	}
}

export const favoritos = new Favoritos();
