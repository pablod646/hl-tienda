<script lang="ts">
	import { rutaCategoria } from '$lib/rutas';
	// Todas las categorías en una página, con sus subcategorías: el mapa completo del catálogo.
	import { Breadcrumbs, Card, CardGrid, EmptyState, Icon } from '@taishods/ui';
	import { catalogo, productosTexto } from '$lib/catalogo.svelte';
	import { movimientoReducido } from '$lib/movimiento.svelte';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout

	// Las cantidades vienen contadas del servidor (el resumen que pone el layout): esta página no
	// necesita ningún producto.
	const deCategoria = (slug: string) => catalogo.cuantosPorCategoria.get(slug) ?? 0;
	const deSub = (cat: string, sub: string) => catalogo.cuantosPorSub.get(`${cat}/${sub}`) ?? 0;
</script>

<svelte:head><title>Todas las categorías — Herramientas Litoral</title></svelte:head>

<div class="ts flex flex-col gap-base">
	<Breadcrumbs
		items={[
			{ label: 'Inicio', href: '/' },
			{ label: 'Categorías', active: true }
		]}
	/>
	<div>
		<h1 class="ts type-heading-32">Todas las categorías</h1>
		<p class="ts type-copy-14 color-subtle">
			{productosTexto(catalogo.total)} en {catalogo.categoriasVisibles.length}
			{catalogo.categoriasVisibles.length === 1 ? 'categoría' : 'categorías'}.
		</p>
	</div>

	{#if catalogo.categoriasVisibles.length === 0}
		<EmptyState
			icon="package"
			title="Todavía no hay categorías"
			description="Cuando haya productos publicados, vas a verlos acá ordenados por categoría."
		/>
	{:else}
		<CardGrid columns={{ base: 1, md: 2, lg: 4 }}>
			{#each catalogo.categoriasVisibles as c (c.slug)}
				{@const subs = c.subs.filter((s) => deSub(c.slug, s.slug) > 0)}
				<Card glow={!movimientoReducido.current} padding="md" class="h-full">
					<div class="ts flex flex-col gap-base">
						<a href={rutaCategoria(c.slug)} class="hl-cabecera">
							<Icon name={c.icono} size={26} />
							<span class="ts flex flex-col flex-1 min-w-0">
								<span class="ts type-heading-16">{c.nombre}</span>
								<span class="ts type-copy-14 color-subtle">
									{productosTexto(deCategoria(c.slug))}
								</span>
							</span>
							<Icon name="arrow-right" size={18} />
						</a>
						{#if subs.length > 0}
							<ul class="hl-subs">
								{#each subs as sub (sub.slug)}
									<li>
										<a href={rutaCategoria(c.slug, sub.slug)}>
											<span>{sub.nombre}</span>
											<span class="ts color-subtle">{deSub(c.slug, sub.slug)}</span>
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				</Card>
			{/each}
		</CardGrid>
	{/if}
</div>

<style>
	.hl-cabecera {
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		color: inherit;
		text-decoration: none;
	}
	.hl-subs {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--color-gray-200);
	}
	.hl-subs a {
		display: flex;
		justify-content: space-between;
		gap: var(--ts-space-half);
		min-height: 40px;
		align-items: center;
		border-bottom: 1px solid var(--color-gray-200);
		color: var(--color-gray-900);
		font-size: 14px;
		text-decoration: none;
	}
	.hl-subs li:last-child a {
		border-bottom: 0;
	}
	.hl-subs a:hover {
		color: var(--color-gray-1000);
		text-decoration: underline;
	}
</style>
