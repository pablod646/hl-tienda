// ─── «Avisame cuando ingrese»: qué avisos de stock pidió esta persona ───
// Con cuenta lo sabe HL (y se puede dejar de esperar). Sin cuenta, este navegador recuerda por
// cuáles publicaciones lo pidió, para no ofrecerlo de nuevo: no guarda el mail, y la baja es por
// el enlace del mail que le llega.
import { invalidateAll } from '$app/navigation';
import {
	conAviso,
	leerRecordados,
	resultadoDe,
	sinAviso,
	slugsDeHl,
	type ResultadoAviso
} from './avisos';

const CLAVE = 'hl-tienda-avisos';

function leer(): string[] {
	try {
		return leerRecordados(localStorage.getItem(CLAVE));
	} catch {
		return [];
	}
}

function guardar(lista: string[]) {
	try {
		if (lista.length) localStorage.setItem(CLAVE, JSON.stringify(lista));
		else localStorage.removeItem(CLAVE);
	} catch {
		// Sin almacenamiento (modo privado): el aviso quedó pedido igual; sólo no se recuerda acá.
	}
}

type Respuesta = { ok?: unknown; motivo?: unknown; slugs?: unknown };

async function pedir(body?: Record<string, unknown>): Promise<{ status: number; r: Respuesta }> {
	try {
		const res = await fetch('/avisos/datos', {
			method: body ? 'POST' : 'GET',
			headers: body ? { 'content-type': 'application/json' } : undefined,
			body: body ? JSON.stringify(body) : undefined
		});
		return { status: res.status, r: ((await res.json().catch(() => null)) ?? {}) as Respuesta };
	} catch {
		return { status: 0, r: {} };
	}
}

class Avisos {
	lista = $state.raw<string[]>([]);
	/** Los sabe la cuenta (si no, este navegador). */
	conCuenta = $state(false);
	#slugs = $derived(new Set(this.lista));
	#iniciado: boolean | null = null;

	tiene(slug: string) {
		return this.#slugs.has(slug);
	}

	/** Se llama al montar el sitio y cada vez que alguien entra o sale. */
	async iniciar(conCuenta: boolean) {
		if (this.#iniciado === conCuenta) return;
		this.#iniciado = conCuenta;
		this.conCuenta = conCuenta;
		if (!conCuenta) {
			this.lista = leer();
			return;
		}
		// Lo que recordaba el navegador es de antes de entrar: en la cuenta manda HL.
		this.lista = [];
		const { status, r } = await pedir();
		if (this.#iniciado !== true) return;
		if (status === 200 && r.ok === true) this.lista = slugsDeHl(r.slugs);
		else if (status === 401) await this.#sinSesion();
	}

	async #sinSesion() {
		this.#iniciado = null;
		await invalidateAll();
	}

	/** Pide el aviso. Con cuenta el mail no hace falta. */
	async pedir(slug: string, email?: string): Promise<ResultadoAviso> {
		const { status, r } = await pedir(this.conCuenta ? { slug } : { slug, email });
		const res = resultadoDe(status, r);
		if (res === 'ok') {
			this.lista = conAviso(this.lista, slug);
			if (!this.conCuenta) guardar(this.lista);
		} else if (res === 'sesion') await this.#sinSesion();
		return res;
	}

	/** Con cuenta: deja de esperar el aviso de esa publicación. */
	async quitar(slug: string): Promise<ResultadoAviso> {
		const { status, r } = await pedir({ slug, quitar: true });
		const res = resultadoDe(status, r);
		if (res === 'ok') this.lista = sinAviso(this.lista, slug);
		else if (res === 'sesion') await this.#sinSesion();
		return res;
	}

	/** Sin cuenta: la publicación volvió a tener stock, el aviso ya se cumplió. */
	olvidar(slug: string) {
		if (this.conCuenta || !this.tiene(slug)) return;
		this.lista = sinAviso(this.lista, slug);
		guardar(this.lista);
	}

	/** Se dio de baja desde el mail: lo que recordaba este navegador ya no espera nada. */
	olvidarTodo() {
		if (this.conCuenta) {
			this.lista = [];
			return;
		}
		this.lista = [];
		guardar([]);
	}
}

export const avisos = new Avisos();
