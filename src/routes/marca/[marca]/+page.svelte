<script lang="ts">
	// La página de una marca: todo lo que hay de ella en stock, con una dirección propia que
	// Google indexa («herramientas ingco»). Los filtros finos están en el buscador.
	import { page } from '$app/state';
	import { Breadcrumbs, Button, CardGrid, Tag } from '@taishods/ui';
	import ProductoCardDiferida from '$lib/components/ProductoCardDiferida.svelte';
	import { catalogo, imagenesChicas, productosTexto } from '$lib/catalogo.svelte';
	import PrecargaImagen from '$lib/components/PrecargaImagen.svelte';
	import { formatPrecio } from '$lib/precio';
	import { jsonLd, origenDe, rutaMarca } from '$lib/sitio';

	let { data } = $props();
	// svelte-ignore state_referenced_locally
	catalogo.sumar(data.productos ?? []);
	$effect.pre(() => catalogo.sumar(data.productos ?? []));

	let marca = $derived(data.marca ?? '');
	let total = $derived(data.total ?? 0);
	let categorias = $derived(data.categorias ?? []);
	let productos = $derived(
		catalogo.deSlugs((data.productos ?? []).map((p) => p.slug)).filter((p) => p.stock > 0)
	);
	let enBuscador = $derived(`/buscar?marca=${encodeURIComponent(marca)}`);

	let origen = $derived(origenDe(page.url));
	let direccion = $derived(origen + rutaMarca(marca));
	let titulo = $derived(`Herramientas ${marca}`);
	let nombres = $derived(
		categorias
			.slice(0, 4)
			.map((c) => c.nombre.toLowerCase())
			.join(', ')
	);
	let bajada = $derived(
		`${productosTexto(total)} ${marca} con stock${nombres ? `: ${nombres}` : ''}. ` +
			(data.desde
				? `Desde ${formatPrecio(catalogo.porTransferencia(data.desde))}${catalogo.hayTransferencia ? ' con transferencia' : ''}. `
				: '') +
			'Envío a todo el país o retiro en el local, con garantía y factura A o B.'
	);
	let datos = $derived(
		marca
			? jsonLd({
					'@context': 'https://schema.org',
					'@type': 'CollectionPage',
					name: titulo,
					description: bajada,
					url: direccion,
					breadcrumb: {
						'@type': 'BreadcrumbList',
						itemListElement: [
							{ '@type': 'ListItem', position: 1, name: 'Inicio', item: origen + '/' },
							{ '@type': 'ListItem', position: 2, name: 'Marcas', item: origen + '/marcas' },
							{ '@type': 'ListItem', position: 3, name: marca, item: direccion }
						]
					},
					mainEntity: {
						'@type': 'ItemList',
						numberOfItems: total,
						itemListElement: productos.slice(0, 24).map((p, i) => ({
							'@type': 'ListItem',
							position: i + 1,
							name: p.titulo,
							url: `${origen}/p/${encodeURIComponent(p.slug)}`
						}))
					}
				})
			: ''
	);
</script>

{#each productos.slice(0, 2) as p (p.slug)}
	<PrecargaImagen src={imagenesChicas(p)[0]} />
{/each}

<svelte:head>
	<title>{marca ? `${titulo}: precios y stock — Herramientas Litoral` : 'Marca'}</title>
	{#if marca}
		<meta name="description" content={bajada} />
		<link rel="canonical" href={direccion} />
		<meta property="og:type" content="website" />
		<meta property="og:title" content={titulo} />
		<meta property="og:description" content={bajada} />
		<meta property="og:url" content={direccion} />
		{@html datos}
	{/if}
</svelte:head>

{#if marca}
	<div class="ts flex flex-col gap-base">
		<Breadcrumbs
			items={[
				{ label: 'Inicio', href: '/' },
				{ label: 'Marcas', href: '/marcas' },
				{ label: marca, active: true }
			]}
		/>
		<div class="ts flex flex-col gap-half">
			<h1 class="ts type-heading-32">{titulo}</h1>
			<p class="ts type-copy-16 color-subtle">{bajada}</p>
		</div>

		{#if categorias.length > 1}
			<nav class="ts flex flex-wrap gap-half" aria-label={`Categorías con productos ${marca}`}>
				{#each categorias as c (c.slug)}
					<a
						class="hl-chip"
						href={`/buscar?cat=${encodeURIComponent(c.slug)}&marca=${encodeURIComponent(marca)}`}
					>
						<Tag>{c.nombre} · {c.n}</Tag>
					</a>
				{/each}
			</nav>
		{/if}

		<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
			{#each productos as p, i (p.slug)}
				<!-- Las primeras se dibujan de entrada (también para Google); las de abajo, al acercarse. -->
				<ProductoCardDiferida producto={p} inmediata={i < 24} />
			{/each}
		</CardGrid>

		<div class="ts flex flex-wrap items-center gap-half">
			<Button variant="secondary" size="lg" href={enBuscador}>
				{total > productos.length ? `Ver los ${total} con filtros` : 'Ver con filtros'}
			</Button>
			<Button variant="ghost" size="lg" href="/marcas">Todas las marcas</Button>
		</div>
	</div>
{/if}

<style>
	.hl-chip {
		border-radius: 999px;
	}
	.hl-chip:focus-visible {
		outline: 2px solid var(--color-gray-1000);
		outline-offset: 2px;
	}
</style>
