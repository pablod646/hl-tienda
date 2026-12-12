<script lang="ts">
	import { Button, Card, CardGrid, Icon } from '@taishods/ui';
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import { catalogo } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import { formatPrecio, pctOferta } from '$lib/precio';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package

	let normales = $derived(catalogo.visibles.filter((p) => !p.outlet));
	// Las que terminan antes, primero.
	let ofertas = $derived(
		normales
			.filter((p) => pctOferta(p))
			.sort((a, b) => (a.oferta?.hasta ?? '').localeCompare(b.oferta?.hasta ?? ''))
			.slice(0, 4)
	);
	// Con ventas registradas, los más vendidos; si no, lo último que se publicó.
	let hayVentas = $derived(normales.some((p) => p.vendidos > 0));
	let destacados = $derived(
		(hayVentas ? [...normales].sort((a, b) => b.vendidos - a.vendidos) : normales).slice(0, 8)
	);
	let mayoristas = $derived(normales.filter((p) => p.niveles?.length).slice(0, 4));
	let outlet = $derived(catalogo.visibles.filter((p) => p.outlet || p.liquidacion).slice(0, 4));
	const cuantos = (slug: string) => catalogo.visibles.filter((p) => p.categoria === slug).length;
</script>

<div class="ts flex flex-col gap-double">
	<section class="hl-portada">
		<div class="ts flex flex-col gap-base hl-portada-texto">
			<p class="ts type-label-14 color-subtle">Herramientas Litoral · Tienda oficial</p>
			<h1 class="hl-titular">
				Las herramientas que usás todos los días, al precio de comprarlas bien.
			</h1>
			<p class="ts type-copy-16 color-subtle">
				Precio por cantidad desde la primera caja, envío a todo el país por Andreani y retiro en el
				local sin costo.
			</p>
			<div class="ts flex flex-wrap gap-half">
				<Button variant="primary" size="lg" href="/buscar">Ver el catálogo</Button>
				{#if catalogo.hayOfertas}
					<Button variant="secondary" size="lg" href="/buscar?ofertas=1">Ver las ofertas</Button>
				{/if}
			</div>
		</div>
		<div class="hl-beneficios">
			<div class="hl-beneficio">
				<Icon name="truck" size={22} />
				<div>
					{#if catalogo.envioGratisDesde > 0}
						<p class="ts type-label-14-strong">Envío gratis</p>
						<p class="ts type-copy-14 color-subtle">
							Desde {formatPrecio(catalogo.envioGratisDesde)}
						</p>
					{:else if catalogo.hayEnvios}
						<p class="ts type-label-14-strong">Envíos a todo el país</p>
						<p class="ts type-copy-14 color-subtle">Por Andreani, a domicilio o a sucursal</p>
					{:else}
						<p class="ts type-label-14-strong">Retiro en el local</p>
						<p class="ts type-copy-14 color-subtle">Gratis, con tu documento</p>
					{/if}
				</div>
			</div>
			<div class="hl-beneficio">
				<Icon name="layers" size={22} />
				<div>
					<p class="ts type-label-14-strong">Precio mayorista</p>
					<p class="ts type-copy-14 color-subtle">Baja solo al sumar unidades</p>
				</div>
			</div>
			<div class="hl-beneficio">
				<Icon name="credit-card" size={22} />
				<div>
					<p class="ts type-label-14-strong">Hasta 6 cuotas</p>
					<p class="ts type-copy-14 color-subtle">O transferencia</p>
				</div>
			</div>
			<div class="hl-beneficio">
				<Icon name="shield-check" size={22} />
				<div>
					<p class="ts type-label-14-strong">Garantía oficial</p>
					<p class="ts type-copy-14 color-subtle">Con factura en cada compra</p>
				</div>
			</div>
		</div>
	</section>

	<section class="ts flex flex-col gap-base" aria-labelledby="t-categorias">
		<h2 id="t-categorias" class="ts type-heading-24">Categorías</h2>
		<CardGrid columns={{ base: 2, md: 3, lg: 6 }} gap="half">
			{#each catalogo.categorias as c (c.slug)}
				<Card href={`/buscar?cat=${c.slug}`} glow padding="md" class="h-full">
					<div class="ts flex flex-col gap-half">
						<Icon name={c.icono} size={26} />
						<p class="ts type-label-14-strong">{c.nombre}</p>
						<p class="ts type-copy-14 color-subtle">{cuantos(c.slug)} productos</p>
					</div>
				</Card>
			{/each}
		</CardGrid>
	</section>

	{#snippet tira(id: string, titulo: string, bajada: string, href: string, lista: Producto[])}
		{#if lista.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby={id}>
				<div class="ts flex items-end justify-between gap-base">
					<div>
						<h2 {id} class="ts type-heading-24">{titulo}</h2>
						<p class="ts type-copy-14 color-subtle">{bajada}</p>
					</div>
					<Button variant="ghost" {href}>
						Ver todo
						{#snippet suffix()}<Icon name="arrow-right" size={16} />{/snippet}
					</Button>
				</div>
				<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
					{#each lista as p (p.slug)}
						<ProductoCard producto={p} />
					{/each}
				</CardGrid>
			</section>
		{/if}
	{/snippet}

	{@render tira(
		't-ofertas',
		'Ofertas',
		'Precios rebajados por tiempo limitado.',
		'/buscar?ofertas=1',
		ofertas
	)}
	{@render tira(
		't-vendidos',
		hayVentas ? 'Los más vendidos' : 'Recién llegados',
		hayVentas ? 'Lo que más se llevan los que saben.' : 'Lo último que sumamos al catálogo.',
		'/buscar',
		destacados
	)}
	{@render tira(
		't-mayorista',
		'Mejor precio por cantidad',
		'Sumá unidades y el precio baja en todas.',
		'/buscar?mayorista=1',
		mayoristas
	)}
	{@render tira(
		't-outlet',
		'Outlet',
		'Liquidación y unidades con detalle, cada una con su garantía.',
		'/buscar?outlet=1',
		outlet
	)}
</div>

<style>
	.hl-portada {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: var(--ts-space-double);
		align-items: center;
		padding: var(--ts-space-double);
		border: 1px solid var(--color-gray-200);
		border-radius: 24px;
		background:
			radial-gradient(
				60% 90% at 100% 0%,
				color-mix(in srgb, var(--color-brand-600) 14%, transparent),
				transparent
			),
			radial-gradient(
				50% 80% at 0% 100%,
				color-mix(in srgb, var(--color-accent-600) 12%, transparent),
				transparent
			),
			var(--color-background-100);
	}
	.hl-titular {
		margin: 0;
		font-size: clamp(30px, 4.2vw, 52px);
		line-height: 1.05;
		letter-spacing: -0.03em;
		font-weight: 600;
		text-wrap: balance;
	}
	.hl-portada-texto p {
		max-width: 46ch;
	}
	.hl-beneficios {
		display: grid;
		/* minmax(0, …): con `1fr` a secas la columna no baja del ancho de su texto y se salía
		   de la portada en pantallas angostas. */
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: var(--ts-space-half);
	}
	.hl-beneficio {
		min-width: 0;
		display: flex;
		gap: var(--ts-space-half);
		align-items: flex-start;
		padding: var(--ts-space-base);
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-xl);
		background: color-mix(in srgb, var(--color-background-100) 70%, transparent);
		backdrop-filter: blur(8px);
	}
	@media (max-width: 900px) {
		.hl-portada {
			grid-template-columns: minmax(0, 1fr);
			padding: var(--ts-space-section) var(--ts-space-base);
			gap: var(--ts-space-section);
		}
	}
	/* Celular: el ícono arriba del texto, para que cada beneficio se lea en dos renglones. */
	@media (max-width: 520px) {
		.hl-beneficio {
			flex-direction: column;
			padding: var(--ts-space-half);
		}
	}
</style>
