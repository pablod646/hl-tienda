// ─── Direcciones y datos de facturación de la cuenta: reglas puras ───
//
// COPIA de `hl/src/lib/tienda/cuentaDatos.ts` (más lo que toma de `envio.ts` allá): si cambia
// allá, se copia acá. La autoridad es HL; esto avisa antes de mandar, con los mismos mensajes.

/** Condición frente al IVA de quien pide factura con CUIT. A o B lo decide quien factura. */
export const CONDICIONES_IVA = [
	{ valor: 'responsable_inscripto', nombre: 'Responsable inscripto' },
	{ valor: 'monotributo', nombre: 'Monotributo' },
	{ valor: 'exento', nombre: 'Exento' }
] as const;
export type CondicionIva = (typeof CONDICIONES_IVA)[number]['valor'];

export const nombreCondicionIva = (v: string | null | undefined) =>
	CONDICIONES_IVA.find((c) => c.valor === v)?.nombre ?? '';

/** Hasta cuántas direcciones guarda una cuenta. */
export const MAX_DIRECCIONES = 10;

const soloDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');

/** CUIT: 11 dígitos, prefijo de persona o empresa y dígito verificador (módulo 11). */
export function cuitValido(v: unknown): boolean {
	const c = soloDigitos(v);
	if (!/^(20|23|24|27|30|33|34)\d{9}$/.test(c)) return false;
	const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
	const suma = pesos.reduce((s, p, i) => s + p * Number(c[i]), 0);
	let dv = 11 - (suma % 11);
	if (dv === 11) dv = 0;
	if (dv === 10) return false;
	return dv === Number(c[10]);
}

/** «20123456786» → «20-12345678-6» (para mostrar). */
export function cuitConGuiones(v: unknown): string {
	const c = soloDigitos(v);
	return c.length === 11 ? `${c.slice(0, 2)}-${c.slice(2, 10)}-${c.slice(10)}` : c;
}

export type Facturacion = { razon_social: string; cuit: string; iva: string };

export function erroresDeFacturacion(f: Facturacion): Record<string, string> {
	const e: Record<string, string> = {};
	const razon = f.razon_social.trim();
	if (razon.length < 2 || razon.length > 120)
		e.razon_social = 'Escribí la razón social o el nombre que va en la factura.';
	if (!cuitValido(f.cuit)) e.cuit = 'Revisá el CUIT: son 11 números.';
	if (!CONDICIONES_IVA.some((c) => c.valor === f.iva)) e.iva = 'Elegí la condición frente al IVA.';
	return e;
}

/** Una dirección (de envío o guardada en la cuenta). Los extras son opcionales. */
export type Direccion = {
	calle: string;
	numero: string;
	piso: string;
	localidad: string;
	provincia: string;
	cp: string;
	alias: string;
	recibe_nombre: string;
	recibe_telefono: string;
	indicaciones: string;
};

export const DIRECCION_VACIA: Direccion = {
	calle: '',
	numero: '',
	piso: '',
	localidad: '',
	provincia: '',
	cp: '',
	alias: '',
	recibe_nombre: '',
	recibe_telefono: '',
	indicaciones: ''
};

/** Una dirección que vino de HL (con nulls) como la usan los formularios. */
export function direccionDeHl(v: any): Direccion {
	const t = (x: unknown) => String(x ?? '');
	return {
		calle: t(v?.calle),
		numero: t(v?.numero),
		piso: t(v?.piso),
		localidad: t(v?.localidad),
		provincia: t(v?.provincia),
		cp: t(v?.cp),
		alias: t(v?.alias),
		recibe_nombre: t(v?.recibe_nombre),
		recibe_telefono: t(v?.recibe_telefono),
		indicaciones: t(v?.indicaciones)
	};
}

export function erroresDeDireccion(d: Direccion): Record<string, string> {
	const e: Record<string, string> = {};
	if (d.calle.trim().length < 2) e.calle = 'Escribí la calle.';
	if (!d.numero.trim()) e.numero = 'Escribí la altura (o S/N).';
	if (d.calle.trim().length > 120) e.calle = 'Usá como mucho 120 caracteres.';
	if (d.numero.trim().length > 20) e.numero = 'Usá como mucho 20 caracteres.';
	if (d.localidad.trim().length > 80) e.localidad = 'Usá como mucho 80 caracteres.';
	if (d.piso.trim().length > 40) e.piso = 'Usá como mucho 40 caracteres.';
	if (d.localidad.trim().length < 2) e.localidad = 'Escribí la localidad.';
	if (!d.provincia) e.provincia = 'Elegí la provincia.';
	if (!/^\d{4}$/.test(d.cp.trim())) e.cp = 'Escribí el código postal (4 números).';
	if (d.alias.trim().length > 40) e.alias = 'Usá como mucho 40 caracteres.';
	const recibe = d.recibe_nombre.trim();
	if (recibe && recibe.length < 2) e.recibe_nombre = 'Escribí el nombre de quien recibe.';
	if (d.recibe_telefono.trim() && soloDigitos(d.recibe_telefono).length < 8)
		e.recibe_telefono = 'Escribí el teléfono con código de área, por ejemplo 341 555 1234.';
	if (d.indicaciones.trim().length > 200) e.indicaciones = 'Usá como mucho 200 caracteres.';
	return e;
}

/** «San Martín 1234, 2B» (la primera línea de una dirección). */
export const lineaCalle = (d: Pick<Direccion, 'calle' | 'numero' | 'piso'>) =>
	`${d.calle} ${d.numero}${d.piso ? `, ${d.piso}` : ''}`.trim();

/** «Santa Fe, Santa Fe (3000)». */
export const lineaLocalidad = (d: Pick<Direccion, 'localidad' | 'provincia' | 'cp'>) =>
	`${d.localidad}, ${d.provincia} (${d.cp})`;

/** Una dirección guardada, como la devuelve HL. */
export type DireccionDeCuenta = {
	id: string;
	alias: string | null;
	calle: string;
	numero: string;
	piso: string | null;
	localidad: string;
	provincia: string;
	cp: string;
	recibe_nombre: string | null;
	recibe_telefono: string | null;
	indicaciones: string | null;
	principal: boolean;
};

/** Lo que el pago precompleta con la sesión iniciada (`GET /api/tienda/clientes/pagar` de HL). */
export type ParaPagar = {
	cliente: { email: string; nombre: string; telefono: string | null; documento: string | null };
	facturacion: Facturacion | null;
	direcciones: DireccionDeCuenta[];
	ultima_entrega: string | null;
};
