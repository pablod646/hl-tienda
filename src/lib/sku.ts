// ─── El código que ve el cliente ───
// En HL el SKU lleva delante un prefijo interno por marca (`30-` es Ingco). Al cliente no le
// dice nada: busca y lee el código de fábrica, sin el prefijo. Tampoco el `*` del final, que en
// HL marca los productos con IVA de 10,5 %.
import type { Producto } from './datos';

/** `30-id7118-4` → `ID7118-4`. Sólo se quita un prefijo numérico seguido de guión. */
const sinPrefijo = (sku: string) => sku.replace(/^\d+-/, '').toUpperCase();

/** El modelo que ve el cliente: `30-dog17690*` → `DOG17690`. */
export function skuPublico(sku: string): string {
	return sinPrefijo(sku).replace(/\*+$/, '');
}

/**
 * El identificador en Google Merchant, que conserva el `*`: si cambia, Google da de baja el
 * producto y lo toma como uno nuevo, sin su historial. No se muestra en ningún lado.
 */
export const skuParaGoogle = sinPrefijo;

/** «Ingco · ID7118-4»; sin marca cargada, sólo el modelo (sin un punto suelto adelante). */
export function marcaYModelo(p: Pick<Producto, 'marca' | 'sku'>): string {
	return [p.marca, skuPublico(p.sku)].filter(Boolean).join(' · ');
}

const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Para comparar códigos: sin guiones ni espacios, `id 7118-4` = `ID71184`. */
const soloCodigo = (s: string) => plano(s).replace(/[^a-z0-9]/g, '');

/**
 * Busca por lo que la gente escribe en una ferretería: el modelo (con o sin guiones), la
 * marca o palabras del título. Todas las palabras tienen que aparecer; no importan las tildes.
 */
export function buscar(productos: Producto[], consulta: string): Producto[] {
	const q = plano(consulta).trim();
	if (!q) return productos;
	const codigo = soloCodigo(q);
	const palabras = q.split(/\s+/);
	return productos.filter((p) => {
		if (codigo.length >= 3 && soloCodigo(skuPublico(p.sku)).includes(codigo)) return true;
		const texto = plano(`${p.titulo} ${p.marca} ${skuPublico(p.sku)}`);
		return palabras.every((w) => texto.includes(w));
	});
}
