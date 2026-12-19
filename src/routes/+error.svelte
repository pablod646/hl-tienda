<script lang="ts">
	// Los errores del sitio. Nunca se muestra el mensaje del error: en un fallo inesperado es
	// el interno de SvelteKit («Internal Error», en inglés). El texto sale del caso.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import PantallaError from '$lib/components/PantallaError.svelte';

	// @taisho-icons: package-x, search-x, receipt, triangle-alert, cloud-off

	const INICIO = { texto: 'Ir al inicio', href: '/' };
	const CATALOGO = { texto: 'Ver el catálogo', href: '/buscar' };

	/** Las palabras de la dirección del producto, para buscar algo parecido. */
	const palabrasDe = (slug: string) =>
		slug
			.split('-')
			.filter((w) => /^[a-záéíóúñü]{3,}$/i.test(w))
			.slice(0, 4)
			.join(' ');

	let caso = $derived.by(() => {
		const ruta = page.route.id;
		if (page.status === 404) {
			if (ruta === '/p/[slug]') {
				const q = palabrasDe(page.params.slug ?? '');
				return {
					pestana: 'Producto no disponible',
					icono: 'package-x',
					titulo: 'Este producto ya no está disponible',
					texto:
						'No lo encontramos en la tienda. Puede que se haya retirado o que la dirección sea otra.',
					principal: q
						? { texto: 'Buscar productos parecidos', href: `/buscar?q=${encodeURIComponent(q)}` }
						: CATALOGO,
					secundaria: q ? CATALOGO : INICIO,
					reintentar: false
				};
			}
			if (ruta === '/pedido/[codigo]')
				return {
					pestana: 'Pedido no encontrado',
					icono: 'receipt',
					titulo: 'No encontramos ese pedido',
					texto: 'Revisá que el enlace esté completo, tal como te lo mandamos.',
					principal: INICIO,
					secundaria: undefined,
					reintentar: false
				};
			return {
				pestana: 'Página no encontrada',
				icono: 'search-x',
				titulo: 'No encontramos esa página',
				texto: 'Puede que la dirección esté mal escrita o que ya no exista.',
				principal: CATALOGO,
				secundaria: INICIO,
				reintentar: false
			};
		}
		if (ruta === '/ayuda/[pagina]')
			return {
				pestana: 'No pudimos cargar esta página',
				icono: 'cloud-off',
				titulo: 'No pudimos cargar esta página',
				texto: 'Tenemos un problema temporal. Probá de nuevo en un momento.',
				principal: undefined,
				secundaria: INICIO,
				reintentar: true
			};
		if (ruta === '/pedido/[codigo]')
			return {
				pestana: 'No pudimos consultar tu pedido',
				icono: 'receipt',
				titulo: 'No pudimos consultar tu pedido',
				texto:
					'Es un problema nuestro al mostrarlo, no un aviso sobre tu pedido. Probá de nuevo en un momento.',
				principal: undefined,
				secundaria: INICIO,
				reintentar: true
			};
		return {
			pestana: 'Algo salió mal',
			icono: 'triangle-alert',
			titulo: 'Algo salió mal de nuestro lado',
			texto: 'No pudimos completar lo que pediste. Probá de nuevo en un momento.',
			principal: undefined,
			secundaria: INICIO,
			reintentar: true
		};
	});

	// Vuelve a pedir la misma dirección (con lo que traiga, p. ej. los datos de Mercado Pago al
	// volver de pagar). Si contesta bien, SvelteKit reemplaza esta pantalla por la página.
	async function reintentar() {
		await goto(page.url, { invalidateAll: true, replaceState: true, noScroll: true });
		return !page.error;
	}
</script>

<svelte:head>
	<title>{caso.pestana} — Herramientas Litoral</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#key `${page.url.pathname} ${page.status}`}
	<PantallaError
		icono={caso.icono}
		titulo={caso.titulo}
		texto={caso.texto}
		principal={caso.principal}
		secundaria={caso.secundaria}
		onreintentar={caso.reintentar ? reintentar : undefined}
	/>
{/key}
