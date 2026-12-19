import { tirasDeInicio } from '$lib/busqueda';
import { leerVigente, paraMandar } from '$lib/server/busqueda';
import { leerPortada } from '$lib/server/portada';
import type { PageServerLoad } from './$types';

const slugs = (l: { slug: string }[]) => l.map((p) => p.slug);

// Las tiras del inicio se arman acá (ofertas, recién llegados, precio por cantidad y outlet): al
// navegador van sólo esos productos. Los «vistos recientemente» los pide él, porque sólo él
// sabe cuáles son.
export const load: PageServerLoad = async ({ depends }) => {
	depends('tienda:catalogo');
	const [slides, v] = await Promise.all([leerPortada(), leerVigente()]);
	if (v.caido) return { slides, sinDatos: true as const };
	const t = tirasDeInicio(v.visibles);
	return {
		slides,
		tiras: {
			ofertas: slugs(t.ofertas),
			nuevos: slugs(t.nuevos),
			mayoristas: slugs(t.mayoristas),
			outlet: slugs(t.outlet)
		},
		hayMayoristas: t.hayMayoristas,
		productos: paraMandar(v, [
			...new Map(
				[...t.ofertas, ...t.nuevos, ...t.mayoristas, ...t.outlet].map((p) => [p.slug, p])
			).values()
		])
	};
};
