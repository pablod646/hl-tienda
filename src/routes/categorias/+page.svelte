<script lang="ts">
	// Todas las categorías en una página, con sus subcategorías: el mapa completo del catálogo.
	import { Breadcrumbs, Card, CardGrid, Icon } from '@taishods/ui';
	import { CATEGORIAS, PRODUCTOS } from '$lib/datos';
	import { buscar } from '$lib/sku';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check

	const deCategoria = (slug: string) => PRODUCTOS.filter((p) => p.categoria === slug);
	// La palabra de la subcategoría en singular, para que encuentre el título del producto.
	const palabra = (sub: string) => sub.split(' ')[0].replace(/(es|s)$/i, '');
	const cuantos = (slug: string, sub: string) => buscar(deCategoria(slug), palabra(sub)).length;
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
			{PRODUCTOS.length} productos en {CATEGORIAS.length} categorías.
		</p>
	</div>

	<CardGrid min="md">
		{#each CATEGORIAS as c (c.slug)}
			<Card glow padding="md" class="h-full">
				<div class="ts flex flex-col gap-base">
					<a href={`/buscar?cat=${c.slug}`} class="hl-cabecera">
						<Icon name={c.icono} size={26} />
						<span class="ts flex flex-col flex-1 min-w-0">
							<span class="ts type-heading-16">{c.nombre}</span>
							<span class="ts type-copy-14 color-subtle">
								{deCategoria(c.slug).length}
								{deCategoria(c.slug).length === 1 ? 'producto' : 'productos'}
							</span>
						</span>
						<Icon name="arrow-right" size={18} />
					</a>
					<ul class="hl-subs">
						{#each c.subs as sub (sub)}
							<li>
								<a href={`/buscar?cat=${c.slug}&q=${encodeURIComponent(palabra(sub))}`}>
									<span>{sub}</span>
									<span class="ts color-subtle">{cuantos(c.slug, sub)}</span>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			</Card>
		{/each}
	</CardGrid>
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
