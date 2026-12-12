// ─── La hora, para las ofertas ───
// Un solo reloj para todo el sitio: las cuentas regresivas lo leen y, cuando una oferta llega a
// su fin, el catálogo vuelve solo al precio normal (sin recargar la página).
//
// En el servidor no hay reloj que corra: se contesta con la hora del momento. Las cuentas
// regresivas se dibujan recién en el navegador (`montado`), para que lo que armó el servidor y
// lo que arma el navegador no difieran por un segundo.
import { browser } from '$app/environment';

class Reloj {
	#t = $state(Date.now());
	// Cuánto difiere el reloj de este dispositivo del de la tienda: con un celular adelantado, la
	// oferta se cortaría antes de tiempo acá y HL la seguiría aplicando (el pago no cerraría nunca).
	#desfase = $state(0);
	#servidor = 0;
	montado = $state(false);
	#timer: ReturnType<typeof setInterval> | null = null;

	get ahora() {
		return browser ? this.#t + this.#desfase : Date.now();
	}

	/** La hora de este instante, sin suscribirse al tic de cada segundo. */
	ya() {
		return browser ? Date.now() + this.#desfase : Date.now();
	}

	/** La hora que dio el servidor al armar la página: de ahí sale el desfase. */
	sincronizar(servidor: number | undefined) {
		if (!browser || !servidor || servidor === this.#servidor) return;
		this.#servidor = servidor;
		this.#desfase = servidor - Date.now();
	}

	/** Lo arranca el layout al montar; devuelve cómo frenarlo. */
	arrancar() {
		this.#t = Date.now();
		this.montado = true;
		this.#timer ??= setInterval(() => (this.#t = Date.now()), 1000);
		return () => {
			if (this.#timer) clearInterval(this.#timer);
			this.#timer = null;
		};
	}
}

export const reloj = new Reloj();
