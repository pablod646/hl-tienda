// ─── Vistos recientemente ───
// Las fichas que abrió esta persona, de la más reciente a la más vieja. Viven sólo en su
// navegador (localStorage): no se mandan a ningún lado. Se leen recién en el navegador, así que
// el HTML que arma el servidor no las tiene y la sección aparece después de cargar.
import { untrack } from 'svelte';

const CLAVE = 'hl-tienda-vistos';
const MAXIMO = 12;

class Vistos {
	slugs = $state<string[]>([]);
	#leido = false;

	/** Lee lo guardado. Sólo en el navegador. */
	cargar() {
		if (this.#leido) return;
		this.#leido = true;
		try {
			const v = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
			if (Array.isArray(v)) this.slugs = v.filter((s) => typeof s === 'string').slice(0, MAXIMO);
		} catch {
			// Sin almacenamiento o con algo roto: se empieza de cero.
		}
	}

	/** Anota una ficha abierta: queda primera, sin repetirse. */
	anotar(slug: string) {
		// Se llama desde un $effect: sin `untrack`, leer la lista lo volvería a disparar.
		untrack(() => {
			this.cargar();
			if (this.slugs[0] === slug) return;
			this.slugs = [slug, ...this.slugs.filter((s) => s !== slug)].slice(0, MAXIMO);
			this.#guardar();
		});
	}

	borrar() {
		this.slugs = [];
		this.#guardar();
	}

	#guardar() {
		try {
			localStorage.setItem(CLAVE, JSON.stringify(this.slugs));
		} catch {
			// Sin almacenamiento: dura lo que dure la pestaña.
		}
	}
}

export const vistos = new Vistos();
