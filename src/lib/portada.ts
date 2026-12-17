// Un slide de la portada, como lo usa la página (direcciones ya armadas).
export type SlidePortada = {
	id: string;
	tipo: 'imagen' | 'video' | 'texto';
	imagen: string | null;
	imagenCelular: string | null;
	video: string | null;
	poster: string | null;
	titulo: string;
	bajada: string;
	boton: string;
	/** A dónde lleva (`/p/…`, `/buscar?…` o una dirección de afuera); null = a ningún lado. */
	enlace: string | null;
	externo: boolean;
	dispositivo: 'todos' | 'escritorio' | 'celular';
};

/** Los slides de cada pantalla: un carrusel por tamaño, así cada uno cuenta sólo los suyos. */
export function slidesPara(slides: SlidePortada[], pantalla: 'escritorio' | 'celular') {
	return slides.filter((s) => s.dispositivo === 'todos' || s.dispositivo === pantalla);
}
