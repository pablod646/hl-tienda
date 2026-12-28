// Un slide de la portada, como lo usa la página (direcciones ya armadas).
export type SlidePortada = {
	id: string;
	tipo: 'imagen' | 'video' | 'texto';
	imagen: string | null;
	imagenCelular: string | null;
	/** La misma, en 640 px, si HL ya la hizo: el navegador elige según la pantalla. */
	imagenCelularChica?: string | null;
	video: string | null;
	poster: string | null;
	titulo: string;
	bajada: string;
	boton: string;
	/** A dónde lleva (`/p/…`, `/buscar?…` o una dirección de afuera), siempre en la misma
	 *  pestaña (pedido del user, 2026-12-17); null = a ningún lado. */
	enlace: string | null;
	dispositivo: 'todos' | 'escritorio' | 'celular';
};

/** Los slides de cada pantalla: un carrusel por tamaño, así cada uno cuenta sólo los suyos. */
export function slidesPara(slides: SlidePortada[], pantalla: 'escritorio' | 'celular') {
	return slides.filter((s) => s.dispositivo === 'todos' || s.dispositivo === pantalla);
}
