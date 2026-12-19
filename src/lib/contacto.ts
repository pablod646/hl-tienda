// ─── Cómo escribirle a la tienda: WhatsApp y mail ───
//
// Los datos se cargan en HL (Cuentas) y llegan con el resto de lo que HL le dice al sitio. Puro:
// lo usan el servidor (para validar lo que manda HL) y las páginas (para armar los enlaces).

export type Contacto = {
	/** En dígitos internacionales, sin «+» ni espacios: `5493425551234`. */
	whatsapp: string | null;
	mail: string | null;
};

export const SIN_CONTACTO: Contacto = { whatsapp: null, mail: null };

const MAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

/** ¿Tiene forma de mail? (La misma regla para lo que manda HL y para lo que escribe el cliente.) */
export const esMail = (texto: string) => texto.length <= 254 && MAIL.test(texto);

/** Lo que manda HL, validado: lo que no tiene la forma esperada queda en null. */
export function leerContacto(dato: unknown): Contacto {
	const d = (dato ?? {}) as { whatsapp?: unknown; mail?: unknown };
	const whatsapp = typeof d.whatsapp === 'string' ? d.whatsapp.trim() : '';
	const mail = typeof d.mail === 'string' ? d.mail.trim() : '';
	return {
		whatsapp: /^\d{10,15}$/.test(whatsapp) ? whatsapp : null,
		mail: esMail(mail) ? mail : null
	};
}

/** El enlace que abre el chat, con un texto ya escrito si se pasa. */
export function enlaceWhatsapp(digitos: string, texto?: string): string {
	const base = `https://wa.me/${digitos.replace(/\D/g, '')}`;
	return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}

/** Los últimos cuatro dígitos aparte y, antes, los tres anteriores: `342 555 1234`. */
function agrupar(numero: string): string {
	if (numero.length <= 4) return numero;
	const final = numero.slice(-4);
	const antes = numero.slice(0, -4);
	return antes.length > 4
		? `${antes.slice(0, -3)} ${antes.slice(-3)} ${final}`
		: `${antes} ${final}`;
}

/** El número como se lee: `5493425551234` → `+54 9 342 555 1234`. */
export function mostrarWhatsapp(digitos: string): string {
	const d = digitos.replace(/\D/g, '');
	if (d.startsWith('549')) return `+54 9 ${agrupar(d.slice(3))}`;
	if (d.startsWith('54')) return `+54 ${agrupar(d.slice(2))}`;
	return `+${agrupar(d)}`;
}
