<script lang="ts">
	// Todas las marcas en una página: el índice que lleva a la página de cada una.
	import { page } from '$app/state';
	import { Breadcrumbs, EmptyState } from '@taishods/ui';
	import { productosTexto } from '$lib/catalogo.svelte';
	import { origenDe, rutaMarca } from '$lib/sitio';

	let { data } = $props();
	let marcas = $derived(data.marcas ?? []);
	let bajada = $derived(
		'Las marcas de herramientas que tenemos en stock: ' +
			marcas
				.slice()
				.sort((a, b) => b.n - a.n)
				.slice(0, 6)
				.map((m) => m.marca)
				.join(', ') +
			(marcas.length > 6 ? ' y más.' : '.')
	);
</script>

<svelte:head>
	<title>Marcas de herramientas — Herramientas Litoral</title>
	{#if marcas.length > 0}
		<meta name="description" content={bajada} />
	{:else}
		<!-- Sin marcas no hay nada que indexar. -->
		<meta name="robots" content="noindex, follow" />
	{/if}
	<link rel="canonical" href={origenDe(page.url) + '/marcas'} />
</svelte:head>

<div class="ts flex flex-col gap-base">
	<Breadcrumbs
		items={[
			{ label: 'Inicio', href: '/' },
			{ label: 'Marcas', active: true }
		]}
	/>
	<div>
		<h1 class="ts type-heading-32">Marcas</h1>
		{#if marcas.length > 0}
			<p class="ts type-copy-14 color-subtle">
				{marcas.length}
				{marcas.length === 1 ? 'marca' : 'marcas'} con productos en stock.
			</p>
		{/if}
	</div>

	{#if marcas.length === 0}
		<EmptyState
			icon="package"
			title="Todavía no hay marcas"
			description="Cuando haya productos publicados, vas a ver acá sus marcas."
		/>
	{:else}
		<ul class="hl-marcas">
			{#each marcas as m (m.slug)}
				<li>
					<a href={rutaMarca(m.marca)}>
						<span class="ts type-label-16">{m.marca}</span>
						<span class="ts type-copy-14 color-subtle">{productosTexto(m.n)}</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.hl-marcas {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: var(--ts-space-half);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hl-marcas a {
		display: flex;
		flex-direction: column;
		gap: 2px;
		height: 100%;
		padding: var(--ts-space-half) var(--ts-space-base);
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-xl, 12px);
		background: var(--color-background-100);
	}
</style>
