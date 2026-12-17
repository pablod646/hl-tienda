<script lang="ts">
	// Inicio de la tienda. De arriba abajo: portada con lo que decide la compra (precio, cómo se
	// paga, cómo llega), ofertas, categorías, recién llegados, precio por cantidad, outlet y lo
	// que la persona miró. Cada sección se dibuja sólo si tiene algo: nada lleva a una búsqueda
	// vacía. Todo lo que se anuncia (envío, cuotas, descuento) sale del dato, nunca escrito fijo.
	import {
		AspectRatio,
		Button,
		Card,
		CardGrid,
		Carousel,
		CarouselSlide,
		EmptyState,
		Grid,
		Icon
	} from '@taishods/ui';
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import { catalogo, productosTexto } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import { movimientoReducido } from '$lib/movimiento.svelte';
	import { formatPrecio, pctOferta } from '$lib/precio';
	import { vistos } from '$lib/vistos.svelte';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout, truck, store, landmark, credit-card, layers

	let normales = $derived(catalogo.visibles.filter((p) => !p.outlet && !p.liquidacion));
	// Las que terminan antes, primero.
	let ofertas = $derived(
		normales
			.filter((p) => pctOferta(p))
			.sort((a, b) => (a.oferta?.hasta ?? '').localeCompare(b.oferta?.hasta ?? ''))
			.slice(0, 8)
	);
	// El servidor manda el catálogo del más nuevo al más viejo.
	let nuevos = $derived(normales.slice(0, 8));
	let mayoristas = $derived(normales.filter((p) => p.niveles?.length).slice(0, 4));
	let outlet = $derived(catalogo.visibles.filter((p) => p.outlet || p.liquidacion).slice(0, 4));

	// Vistos: se leen recién en el navegador; los que ya no se venden no se muestran.
	$effect(() => vistos.cargar());
	let vistosLista = $derived(
		vistos.slugs
			.map((s) => catalogo.visibles.find((p) => p.slug === s))
			.filter((p): p is Producto => !!p)
			.slice(0, 4)
	);

	const pct = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 });

	type Beneficio = { icono: string; titulo: string; detalle: string };
	// Cada beneficio, sólo si el dato lo respalda. El título se entiende solo: en el celular el
	// detalle no se ve.
	let beneficios = $derived.by(() => {
		const b: Beneficio[] = [];
		if (catalogo.envioGratisDesde > 0)
			b.push({
				icono: 'truck',
				titulo: 'Envío gratis',
				detalle: `Desde ${formatPrecio(catalogo.envioGratisDesde)}, a todo el país`
			});
		else if (catalogo.hayEnvios)
			b.push({
				icono: 'truck',
				titulo: 'Envíos a todo el país',
				detalle: 'A domicilio o a una sucursal del correo'
			});
		else
			b.push({ icono: 'store', titulo: 'Retiro en el local', detalle: 'Gratis, con tu documento' });
		if (catalogo.pagoMpPct > 0)
			b.push({
				icono: 'landmark',
				titulo: `${pct(catalogo.pagoMpPct)} % menos al transferir`,
				detalle: 'Pagando al contado o por transferencia'
			});
		if (catalogo.maxCuotas)
			b.push({
				icono: 'credit-card',
				titulo: `Hasta ${catalogo.maxCuotas.cuotas} cuotas fijas`,
				detalle: 'Con tarjeta de crédito, por Mercado Pago'
			});
		if (normales.some((p) => p.niveles?.length))
			b.push({
				icono: 'layers',
				titulo: 'Precio mayorista',
				detalle: 'Baja solo al sumar unidades'
			});
		b.push({
			icono: 'shield-check',
			titulo: 'Garantía oficial',
			detalle: 'Con factura en cada compra'
		});
		return b;
	});
</script>

{#snippet encabezado(id: string, titulo: string, bajada: string, href?: string)}
	<div class="ts flex items-end justify-between gap-base">
		<div class="ts flex flex-col gap-quarter min-w-0">
			<h2 {id} class="ts type-heading-20 md:type-heading-24">{titulo}</h2>
			<p class="ts type-copy-14 color-subtle">{bajada}</p>
		</div>
		{#if href}
			<Button variant="ghost" {href} class="max-md:hidden">
				Ver todo
				{#snippet suffix()}<Icon name="arrow-right" size={16} />{/snippet}
			</Button>
		{/if}
	</div>
{/snippet}

{#snippet tira(id: string, titulo: string, bajada: string, href: string, lista: Producto[])}
	{#if lista.length > 0}
		<section class="ts flex flex-col gap-base" aria-labelledby={id}>
			{@render encabezado(id, titulo, bajada, href)}
			<CardGrid columns={{ base: 2, md: 4 }}>
				{#each lista as p, i (p.slug)}
					<!-- En el celular, cuatro por sección: el resto está a un «Ver todo». -->
					<div class={['ts h-full', i >= 4 && 'max-md:hidden']}>
						<ProductoCard producto={p} />
					</div>
				{/each}
			</CardGrid>
			<!-- En el celular «Ver todo» va al pie, a todo el ancho: arriba no entra junto al título. -->
			<Button variant="secondary" size="lg" {href} class="w-full md:hidden">Ver todo</Button>
		</section>
	{/if}
{/snippet}

<div class="ts flex flex-col gap-section md:gap-double">
	<section
		class="ts flex flex-col p-base lg:p-section radius-2xl border border-gray-200 bg-linear-to-b from-brand-100 to-background-100"
		aria-labelledby="t-portada"
	>
		<Grid cols={{ base: 1, lg: 'portada' }} gap="base" class="items-center">
			<div class="ts flex flex-col gap-base min-w-0">
				<p class="ts type-label-14 color-subtle max-md:hidden">
					Herramientas Litoral · Tienda oficial
				</p>
				<h1 id="t-portada" class="ts type-heading-24 md:type-heading-40 lg:type-heading-48">
					Herramientas para trabajar, al mejor precio
				</h1>
				{#if catalogo.visibles.length > 0}
					<p class="ts type-copy-16 color-subtle max-md:hidden">
						Marcas reconocidas, precio que baja por cantidad y garantía oficial con factura en cada
						compra.
					</p>
					<div class="ts flex flex-wrap gap-half">
						<Button variant="primary" size="lg" href="/buscar">Ver catálogo</Button>
						{#if catalogo.hayOfertas}
							<Button variant="secondary" size="lg" href="/buscar?ofertas=1">Ver ofertas</Button>
						{/if}
					</div>
				{/if}
			</div>
			{#if catalogo.visibles.length > 0}
				<!-- Son texto: no se tocan ni llevan a ningún lado. -->
				<Grid cols={2} bordered class="radius-xl bg-background-100">
					{#each beneficios as b, i (b.titulo)}
						<Grid.Cell
							solid={false}
							colSpan={beneficios.length % 2 === 1 && i === beneficios.length - 1 ? 2 : undefined}
						>
							<div
								class="ts flex flex-col md:flex-row items-start gap-quarter md:gap-half p-half md:p-base min-w-0"
							>
								<Icon name={b.icono} size={20} />
								<div class="ts flex flex-col min-w-0">
									<p class="ts type-label-14-strong">{b.titulo}</p>
									<p class="ts type-copy-14 color-subtle max-md:hidden">{b.detalle}</p>
								</div>
							</div>
						</Grid.Cell>
					{/each}
				</Grid>
			{/if}
		</Grid>
	</section>

	{#if catalogo.visibles.length === 0}
		<EmptyState
			icon="package"
			title="Estamos cargando el catálogo"
			description="Todavía no hay productos publicados. Volvé en unos días o escribinos y te ayudamos con tu compra."
		/>
	{:else}
		{@render tira(
			't-ofertas',
			'Ofertas',
			'Precios rebajados por tiempo limitado.',
			'/buscar?ofertas=1',
			ofertas
		)}

		{#if catalogo.categoriasVisibles.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby="t-categorias">
				{@render encabezado('t-categorias', 'Categorías', 'Elegí por tipo de herramienta.')}
				<!-- Se desliza de costado (con el dedo, las flechas o el teclado); el ancho fijo de cada
				     tarjeta deja asomar la siguiente. -->
				<Carousel label="Categorías" showIndicators={false}>
					{#each catalogo.categoriasVisibles as c (c.slug)}
						{@const foto = catalogo.fotoDeCategoria.get(c.slug)}
						<CarouselSlide label={c.nombre} class="w-160 sm:w-192">
							<Card
								href={`/buscar?cat=${c.slug}`}
								glow={!movimientoReducido.current}
								padding="xs"
								class="h-full"
							>
								<div class="ts flex flex-col gap-half">
									<AspectRatio ratio={1} class="radius-lg overflow-hidden bg-white">
										{#if foto}
											<img src={foto} alt="" loading="lazy" class="hl-foto-categoria" />
										{:else}
											<div class="ts flex items-center justify-center h-full color-subtle">
												<Icon name={c.icono} size={32} />
											</div>
										{/if}
									</AspectRatio>
									<div class="ts flex flex-col px-quarter pb-quarter min-w-0">
										<p class="ts type-label-14-strong line-clamp-2">{c.nombre}</p>
										<p class="ts type-label-12 color-subtle">
											{productosTexto(catalogo.cuantosPorCategoria.get(c.slug) ?? 0)}
										</p>
									</div>
								</div>
							</Card>
						</CarouselSlide>
					{/each}
					<CarouselSlide label="Todas las categorías" class="w-160 sm:w-192">
						<Card href="/categorias" glow={!movimientoReducido.current} padding="xs" class="h-full">
							<div class="ts flex flex-col gap-half">
								<AspectRatio ratio={1} class="radius-lg bg-gray-100">
									<div class="ts flex items-center justify-center h-full">
										<Icon name="layout-grid" size={32} />
									</div>
								</AspectRatio>
								<div class="ts flex flex-col px-quarter pb-quarter min-w-0">
									<p class="ts type-label-14-strong">Todas las categorías</p>
									<p class="ts type-label-12 color-subtle">Con sus subcategorías</p>
								</div>
							</div>
						</Card>
					</CarouselSlide>
				</Carousel>
			</section>
		{/if}

		{@render tira(
			't-nuevos',
			'Recién llegados',
			'Lo último que sumamos al catálogo.',
			'/buscar',
			nuevos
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
			'Liquidación y unidades con detalle, con garantía.',
			'/buscar?outlet=1',
			outlet
		)}

		{#if vistosLista.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby="t-vistos">
				<div class="ts flex items-end justify-between gap-base">
					<div class="ts flex flex-col gap-quarter min-w-0">
						<h2 id="t-vistos" class="ts type-heading-20 md:type-heading-24">
							Vistos recientemente
						</h2>
						<p class="ts type-copy-14 color-subtle">Lo último que miraste.</p>
					</div>
					<Button
						variant="ghost"
						size="sm"
						aria-label="Borrar vistos recientemente"
						onclick={() => vistos.borrar()}
					>
						Borrar
					</Button>
				</div>
				<CardGrid columns={{ base: 2, md: 4 }}>
					{#each vistosLista as p (p.slug)}
						<ProductoCard producto={p} />
					{/each}
				</CardGrid>
			</section>
		{/if}
	{/if}
</div>

<style>
	/* La foto de la categoría se ve entera, sobre blanco: son fotos de producto. */
	.hl-foto-categoria {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
</style>
