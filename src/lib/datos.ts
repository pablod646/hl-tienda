// ─── Tipos del catálogo y datos de EJEMPLO ───
// El catálogo real lo lee el servidor de la base de HL (src/lib/server/catalogo.ts). Los
// productos de acá abajo son inventados: se muestran sólo cuando el sitio corre sin base
// configurada (un diseño nuevo, una vista previa suelta), y el sitio lo avisa arriba.

export type Nivel =
	/** Desde `desde` unidades, un % menos sobre el precio. */
	| { desde: number; pct: number }
	/** Desde `desde` unidades, este precio por unidad. */
	| { desde: number; precio: number };

export type EstadoOutlet =
	'Caja abierta' | 'Detalle estético' | 'Reacondicionado' | 'Le falta una pieza';

export type Oferta = { pct: number; precio: number; hasta: string };

/** Para los datos de ejemplo: una oferta que termina en `dias` días. */
const enOferta = (normal: number, conOferta: number, dias: number): Oferta => ({
	pct: Math.round((1 - conOferta / normal) * 100),
	precio: conOferta,
	hasta: new Date(Date.now() + dias * 86_400_000).toISOString()
});

export type Producto = {
	slug: string;
	/** Código del producto. En los datos de ejemplo trae el prefijo interno de HL (`30-`). */
	sku: string;
	marca: string;
	titulo: string;
	/** Slug de la categoría. */
	categoria: string;
	/** Slug de la subcategoría, si está en una. */
	sub?: string;
	/** Fotos reales (direcciones completas). Sin fotos, se usan los dibujos de ejemplo. */
	imagenes?: string[];
	/** Cuáles de `imagenes` (misma posición) tienen sus copias en AVIF: ver `$lib/foto`. */
	avif?: boolean[];
	/**
	 * Cómo entra en el cuadro cada foto que lo tiene decidido en HL, por su dirección:
	 * `contener` (entera, sobre blanco) o `cubrir` (cover). Sin dato, entera como siempre.
	 */
	ajustes?: Record<string, 'contener' | 'cubrir'>;
	videos?: string[];
	garantia?: string;
	/** Cuándo cambió la publicación por última vez, para el mapa del sitio. */
	actualizada?: string;
	/**
	 * Precio final de una unidad, con IVA: lo que se paga HOY. Con una oferta vigente es el
	 * precio en oferta (lo pone `catalogo`, que lo devuelve al normal cuando la oferta termina).
	 */
	precio: number;
	/** El precio sin la oferta. Sólo está mientras hay una oferta vigente. */
	precioNormal?: number;
	/** La oferta de la publicación: % de descuento, su precio y cuándo termina (fecha ISO). */
	oferta?: Oferta;
	/** A cuánto se ve hoy en Mercado Libre nuestra publicación de ese producto. */
	precioMl?: number;
	niveles?: Nivel[];
	/** % de IVA que lleva el precio (21 o 10,5). Sin dato no se muestra el precio sin impuestos. */
	iva?: number;
	/** El código de barras (GTIN), si HL tiene uno válido: para Google. */
	gtin?: string;
	stock: number;
	/** Peso del bulto final, en kg: de acá sale el costo de envío. */
	peso: number;
	resumen: string;
	descripcion: string[];
	/** La descripción con formato (negrita, listas, subtítulos), ya limpia. Sin ella, los párrafos. */
	descripcionHtml?: string;
	specs: [string, string][];
	/** Unidad única con detalle: publicación individual, con su garantía. */
	outlet?: { estado: EstadoOutlet; detalle: string; garantia: string };
	/** Outlet de producto sano: se liquida, mismo stock de siempre. */
	liquidacion?: boolean;
	vendidos: number;
	/**
	 * Llegó sin lo pesado (descripción, ficha técnica y videos): alcanza para una tarjeta, el
	 * carrito o un listado. La ficha pide el producto completo.
	 */
	resumido?: boolean;
};

export type Categoria = {
	slug: string;
	nombre: string;
	/** Ícono de Lucide (declarado en los comentarios @taisho-icons de donde se dibuja). */
	icono: string;
	subs: { slug: string; nombre: string }[];
};

/** El ícono de una categoría según su nombre: las de la base no traen uno. */
export function iconoDeCategoria(nombre: string): string {
	const n = nombre.toLowerCase();
	// Antes que «eléctric»: «Obra, Pintura y Electricidad» no es de herramientas eléctricas.
	if (/obra|pintur|construcci/.test(n)) return 'paint-roller';
	if (/hogar|oficina|bazar/.test(n)) return 'house';
	if (/veh[ií]cul|taller|auto/.test(n)) return 'car';
	if (/jard[ií]n|camping/.test(n)) return 'sprout';
	if (/el[eé]ctric/.test(n)) return 'drill';
	if (/manual/.test(n)) return 'hammer';
	if (/medici|tester/.test(n)) return 'ruler';
	if (/limpieza|riego/.test(n)) return 'droplets';
	if (/seguridad|protecci/.test(n)) return 'shield-check';
	if (/caja|organiza|bolso/.test(n)) return 'briefcase-business';
	if (/accesorio|repuesto/.test(n)) return 'wrench';
	if (/neum[aá]tic|compresor|industrial/.test(n)) return 'gauge';
	return 'package';
}

export const CATEGORIAS_DEMO: Categoria[] = [
	{
		slug: 'electricas',
		nombre: 'Herramientas eléctricas',
		icono: 'drill',
		subs: [
			{ slug: 'taladros', nombre: 'Taladros' },
			{ slug: 'amoladoras', nombre: 'Amoladoras' },
			{ slug: 'atornilladores', nombre: 'Atornilladores' },
			{ slug: 'sierras', nombre: 'Sierras' },
			{ slug: 'lijadoras', nombre: 'Lijadoras' }
		]
	},
	{
		slug: 'manuales',
		nombre: 'Herramientas manuales',
		icono: 'hammer',
		subs: [
			{ slug: 'martillos', nombre: 'Martillos' },
			{ slug: 'llaves', nombre: 'Llaves' },
			{ slug: 'pinzas', nombre: 'Pinzas' },
			{ slug: 'destornilladores', nombre: 'Destornilladores' }
		]
	},
	{
		slug: 'medicion',
		nombre: 'Medición',
		icono: 'ruler',
		subs: [
			{ slug: 'cintas-metricas', nombre: 'Cintas métricas' },
			{ slug: 'niveles', nombre: 'Niveles' }
		]
	},
	{
		slug: 'taller',
		nombre: 'Taller y compresores',
		icono: 'gauge',
		subs: [
			{ slug: 'compresores', nombre: 'Compresores' },
			{ slug: 'soldadoras', nombre: 'Soldadoras' },
			{ slug: 'escaleras', nombre: 'Escaleras' },
			{ slug: 'cajas-de-herramientas', nombre: 'Cajas de herramientas' }
		]
	},
	{
		slug: 'jardin',
		nombre: 'Jardín y limpieza',
		icono: 'droplets',
		subs: [
			{ slug: 'hidrolavadoras', nombre: 'Hidrolavadoras' },
			{ slug: 'bordeadoras', nombre: 'Bordeadoras' }
		]
	},
	{
		slug: 'seguridad',
		nombre: 'Seguridad',
		icono: 'shield-check',
		subs: [{ slug: 'guantes', nombre: 'Guantes' }]
	}
];

export const ENVIO_GRATIS_DESDE = 120000;

const base = (potencia: string, garantia = '12 meses'): [string, string][] => [
	['Potencia', potencia],
	['Garantía', garantia],
	['Origen', 'Importado']
];

const EJEMPLOS: Producto[] = [
	{
		slug: 'taladro-percutor-13mm',
		sku: '30-id7118-4',
		marca: 'Ingco',
		titulo: 'Taladro percutor 13 mm 710 W con velocidad variable y reversa',
		categoria: 'electricas',
		precio: 99990,
		oferta: enOferta(99990, 84990, 2.5),
		precioMl: 112900,
		niveles: [
			{ desde: 3, pct: 5 },
			{ desde: 6, pct: 9 },
			{ desde: 12, precio: 72900 }
		],
		stock: 38,
		peso: 2.4,
		resumen: 'Mandril de 13 mm, 710 W y función percutor para mampostería.',
		descripcion: [
			'Taladro percutor de uso intensivo para madera, metal y mampostería. El gatillo regula la velocidad y la traba lo deja fijo para trabajos largos.',
			'Incluye empuñadura lateral, tope de profundidad y llave de mandril.'
		],
		specs: [
			...base('710 W'),
			['Mandril', '13 mm'],
			['Velocidad', '0–3000 rpm'],
			['Peso', '1,9 kg']
		],
		vendidos: 412
	},
	{
		slug: 'amoladora-angular-115mm',
		sku: '30-ag8508',
		marca: 'Ingco',
		titulo: 'Amoladora angular 115 mm 850 W con mango lateral',
		categoria: 'electricas',
		precio: 62500,
		niveles: [
			{ desde: 4, pct: 6 },
			{ desde: 10, pct: 11 }
		],
		stock: 54,
		peso: 2.1,
		resumen: 'Disco de 115 mm y 850 W, con protector regulable sin herramientas.',
		descripcion: [
			'Amoladora compacta para corte y desbaste. El cabezal de aluminio disipa el calor y el botón de traba del eje hace rápido el cambio de disco.'
		],
		specs: [...base('850 W'), ['Disco', '115 mm'], ['Velocidad', '11000 rpm'], ['Peso', '1,7 kg']],
		vendidos: 368
	},
	{
		slug: 'atornillador-inalambrico-12v',
		sku: '30-cdli1232',
		marca: 'Ingco',
		titulo: 'Atornillador inalámbrico 12 V con 2 baterías de litio y maletín',
		categoria: 'electricas',
		precio: 119900,
		stock: 21,
		peso: 2.8,
		resumen: 'Dos baterías de litio de 1,5 Ah, 19 posiciones de torque y luz LED.',
		descripcion: [
			'Atornillador y taladro compacto para armado de muebles e instalaciones. Carga completa en una hora.',
			'Viene con cargador, dos baterías y maletín rígido.'
		],
		specs: [
			...base('12 V', '24 meses'),
			['Baterías', '2 × 1,5 Ah'],
			['Torque', '25 Nm'],
			['Mandril', '10 mm']
		],
		vendidos: 287
	},
	{
		slug: 'sierra-circular-185mm',
		sku: '45-sc1400',
		marca: 'Bahco',
		titulo: 'Sierra circular 185 mm 1400 W con guía paralela',
		categoria: 'electricas',
		precio: 172000,
		oferta: enOferta(172000, 148000, 0.4),
		stock: 9,
		peso: 5.2,
		resumen: 'Corte hasta 65 mm de profundidad y bisel regulable hasta 45°.',
		descripcion: [
			'Sierra circular de 1400 W para cortes rectos y en bisel en madera y aglomerados. Base de aluminio y salida para aspiración.'
		],
		specs: [...base('1400 W'), ['Disco', '185 mm'], ['Profundidad', '65 mm'], ['Peso', '4,1 kg']],
		vendidos: 96
	},
	{
		slug: 'martillo-carpintero-16oz',
		sku: '45-mc16',
		marca: 'Bahco',
		titulo: 'Martillo carpintero 16 oz con mango de fibra de vidrio',
		categoria: 'manuales',
		precio: 18900,
		niveles: [
			{ desde: 5, pct: 5 },
			{ desde: 10, pct: 10 },
			{ desde: 24, pct: 15 }
		],
		stock: 120,
		peso: 0.7,
		resumen: 'Cabeza forjada, uña curva y mango antideslizante que absorbe el golpe.',
		descripcion: [
			'Martillo de carpintero balanceado para uso diario. El mango de fibra reduce la vibración.'
		],
		specs: [
			['Peso de la cabeza', '16 oz'],
			['Mango', 'Fibra de vidrio'],
			['Garantía', '12 meses']
		],
		vendidos: 530
	},
	{
		slug: 'juego-llaves-combinadas-12pz',
		sku: '45-jlc12',
		marca: 'Bahco',
		titulo: 'Juego de 12 llaves combinadas de 8 a 22 mm en cromo vanadio',
		categoria: 'manuales',
		precio: 56800,
		niveles: [{ desde: 3, pct: 7 }],
		stock: 33,
		peso: 2.2,
		resumen: 'Doce medidas de 8 a 22 mm, acabado satinado y estuche enrollable.',
		descripcion: [
			'Llaves combinadas de boca y estriada en acero cromo vanadio, con estuche de lona para llevarlas ordenadas.'
		],
		specs: [
			['Piezas', '12'],
			['Medidas', '8 a 22 mm'],
			['Material', 'Cromo vanadio'],
			['Garantía', 'De por vida']
		],
		vendidos: 214
	},
	{
		slug: 'pinza-universal-8',
		sku: '30-hcp28208',
		marca: 'Ingco',
		titulo: 'Pinza universal 8" aislada 1000 V',
		categoria: 'manuales',
		precio: 12400,
		niveles: [
			{ desde: 6, pct: 6 },
			{ desde: 12, pct: 12 }
		],
		stock: 86,
		peso: 0.4,
		resumen: 'Mangos aislados hasta 1000 V y filo templado por inducción.',
		descripcion: [
			'Pinza universal para electricidad y uso general, con mangos bimaterial aislados.'
		],
		specs: [
			['Largo', '8" (200 mm)'],
			['Aislación', '1000 V'],
			['Garantía', '12 meses']
		],
		vendidos: 301
	},
	{
		slug: 'cinta-metrica-8m',
		sku: '30-hsmt8808',
		marca: 'Ingco',
		titulo: 'Cinta métrica 8 m × 25 mm con freno y gancho magnético',
		categoria: 'medicion',
		precio: 9800,
		niveles: [
			{ desde: 10, pct: 8 },
			{ desde: 30, pct: 15 }
		],
		stock: 210,
		peso: 0.5,
		resumen: 'Hoja de 25 mm que se sostiene sola hasta 2 m y carcasa engomada.',
		descripcion: [
			'Cinta métrica de 8 metros con doble freno y gancho magnético para medir sin ayuda.'
		],
		specs: [
			['Largo', '8 m'],
			['Ancho de hoja', '25 mm'],
			['Garantía', '6 meses']
		],
		vendidos: 742
	},
	{
		slug: 'nivel-aluminio-60cm',
		sku: '45-na60',
		marca: 'Bahco',
		titulo: 'Nivel de aluminio 60 cm con 3 burbujas',
		categoria: 'medicion',
		precio: 21500,
		stock: 47,
		peso: 0.9,
		resumen: 'Perfil reforzado, tres burbujas y base fresada.',
		descripcion: ['Nivel de aluminio de 60 cm con burbuja horizontal, vertical y a 45°.'],
		specs: [
			['Largo', '60 cm'],
			['Precisión', '0,5 mm/m'],
			['Garantía', '12 meses']
		],
		vendidos: 158
	},
	{
		slug: 'caja-herramientas-19',
		sku: '30-pbx1901',
		marca: 'Ingco',
		titulo: 'Caja de herramientas 19" con bandeja y organizadores',
		categoria: 'taller',
		precio: 39900,
		oferta: enOferta(39900, 34900, 6),
		stock: 28,
		peso: 3.1,
		resumen: 'Bandeja removible, dos organizadores en la tapa y cierres metálicos.',
		descripcion: [
			'Caja plástica reforzada de 19 pulgadas para llevar las herramientas de mano al trabajo.'
		],
		specs: [
			['Medida', '19" (48 cm)'],
			['Cierres', 'Metálicos'],
			['Garantía', '6 meses']
		],
		liquidacion: true,
		vendidos: 190
	},
	{
		slug: 'compresor-50l',
		sku: '52-ac2550',
		marca: 'Duff',
		titulo: 'Compresor de aire 50 litros 2,5 HP con ruedas',
		categoria: 'taller',
		precio: 389000,
		stock: 6,
		peso: 34,
		resumen: 'Tanque de 50 litros, 2,5 HP y dos salidas con regulador.',
		descripcion: [
			'Compresor de pistón lubricado para pintar, inflar y usar herramientas neumáticas. Trae manómetro doble y válvula de seguridad.'
		],
		specs: [...base('2,5 HP'), ['Tanque', '50 L'], ['Presión máxima', '8 bar'], ['Peso', '31 kg']],
		vendidos: 61
	},
	{
		slug: 'hidrolavadora-1800w',
		sku: '52-hl1800',
		marca: 'Duff',
		titulo: 'Hidrolavadora 1800 W 140 bar con manguera de 8 m',
		categoria: 'jardin',
		precio: 249000,
		oferta: enOferta(249000, 214000, 20),
		stock: 14,
		peso: 9.5,
		resumen: '140 bar, manguera de 8 m y depósito de detergente incorporado.',
		descripcion: [
			'Hidrolavadora para autos, patios y fachadas, con lanza regulable y sistema de parada automática.'
		],
		specs: [...base('1800 W'), ['Presión', '140 bar'], ['Caudal', '420 L/h'], ['Manguera', '8 m']],
		vendidos: 143
	},
	{
		slug: 'soldadora-inverter-200a',
		sku: '52-mma200',
		marca: 'Duff',
		titulo: 'Soldadora inverter 200 A con pinzas y máscara',
		categoria: 'taller',
		precio: 268000,
		stock: 11,
		peso: 6.8,
		resumen: 'Inverter de 200 A para electrodos de hasta 4 mm, con arranque en caliente.',
		descripcion: [
			'Soldadora inverter liviana para herrería y mantenimiento. Incluye pinza porta electrodo, pinza de masa y máscara.'
		],
		specs: [
			...base('200 A'),
			['Electrodo', 'Hasta 4 mm'],
			['Ciclo de trabajo', '60 %'],
			['Peso', '4,9 kg']
		],
		vendidos: 88
	},
	{
		slug: 'escalera-aluminio-6-escalones',
		sku: '52-ea6',
		marca: 'Duff',
		titulo: 'Escalera de aluminio tijera 6 escalones',
		categoria: 'taller',
		precio: 96500,
		stock: 17,
		peso: 6.2,
		resumen: 'Tijera de 6 escalones antideslizantes, soporta 120 kg.',
		descripcion: ['Escalera tijera de aluminio con escalones anchos y tacos de goma.'],
		specs: [
			['Escalones', '6'],
			['Carga máxima', '120 kg'],
			['Altura', '1,75 m'],
			['Garantía', '12 meses']
		],
		vendidos: 104
	},
	{
		slug: 'lijadora-orbital-240w',
		sku: '30-fs3208',
		marca: 'Ingco',
		titulo: 'Lijadora orbital 240 W con recolector de polvo',
		categoria: 'electricas',
		precio: 58900,
		stock: 1,
		peso: 2,
		resumen: 'Base de 1/4 de hoja, 240 W y bolsa recolectora.',
		descripcion: ['Lijadora orbital para terminaciones en madera y enduido.'],
		specs: [...base('240 W'), ['Base', '1/4 de hoja'], ['Órbitas', '14000 opm']],
		outlet: {
			estado: 'Caja abierta',
			detalle:
				'Unidad sin uso. La caja está abierta y con un golpe en una esquina; el equipo y los accesorios están completos.',
			garantia: '6 meses'
		},
		vendidos: 0
	},
	{
		slug: 'set-destornilladores-8pz',
		sku: '45-sd8',
		marca: 'Bahco',
		titulo: 'Set de 8 destornilladores planos y Phillips con punta magnética',
		categoria: 'manuales',
		precio: 27800,
		niveles: [
			{ desde: 4, pct: 5 },
			{ desde: 8, pct: 10 }
		],
		stock: 64,
		peso: 0.9,
		resumen: 'Ocho piezas con punta magnética y mango ergonómico bimaterial.',
		descripcion: ['Set de destornilladores para taller y hogar, con soporte para colgar.'],
		specs: [
			['Piezas', '8'],
			['Puntas', 'Planas y Phillips'],
			['Garantía', 'De por vida']
		],
		vendidos: 276
	},
	{
		slug: 'bordeadora-1000w',
		sku: '52-bd1000',
		marca: 'Duff',
		titulo: 'Bordeadora eléctrica 1000 W con doble hilo',
		categoria: 'jardin',
		precio: 79900,
		stock: 1,
		peso: 4.4,
		resumen: '1000 W, diámetro de corte de 35 cm y mango regulable.',
		descripcion: ['Bordeadora eléctrica para terminaciones de césped.'],
		specs: [...base('1000 W'), ['Corte', '35 cm'], ['Hilo', 'Doble, 1,6 mm']],
		outlet: {
			estado: 'Le falta una pieza',
			detalle:
				'Funciona perfecto. No trae el protector plástico del cabezal; el resto está completo.',
			garantia: '3 meses'
		},
		vendidos: 0
	},
	{
		slug: 'guantes-trabajo-nitrilo',
		sku: '30-hgng01',
		marca: 'Ingco',
		titulo: 'Guantes de trabajo con baño de nitrilo, talle L (par)',
		categoria: 'seguridad',
		precio: 3900,
		niveles: [
			{ desde: 12, pct: 10 },
			{ desde: 60, pct: 18 },
			{ desde: 120, precio: 2900 }
		],
		stock: 480,
		peso: 0.1,
		resumen: 'Tejido sin costuras y palma con nitrilo para buen agarre.',
		descripcion: ['Guantes de trabajo livianos para manipulación general.'],
		specs: [
			['Talle', 'L'],
			['Recubrimiento', 'Nitrilo'],
			['Presentación', 'Par']
		],
		vendidos: 910
	}
];

// A cada ejemplo se le asigna su subcategoría por la primera palabra de su nombre
// («Taladros» → un título que dice «taladro»).
const plano = (s: string) =>
	s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
export const PRODUCTOS_DEMO: Producto[] = EJEMPLOS.map((p) => {
	const subs = CATEGORIAS_DEMO.find((c) => c.slug === p.categoria)?.subs ?? [];
	const sub = subs.find((s) =>
		plano(p.titulo).includes(plano(s.nombre.split(' ')[0]).replace(/(es|s)$/, ''))
	);
	return { ...p, sub: sub?.slug };
});
