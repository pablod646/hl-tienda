<script lang="ts">
	import { rutaProducto } from '$lib/rutas';
	import { Badge, Button, Card, EmptyState, Icon, NumberInput, Progress } from '@taishods/ui';
	import CarritoCargando from '$lib/components/CarritoCargando.svelte';
	import OfertaTerminada from '$lib/components/OfertaTerminada.svelte';
	import CalcularEnvio from '$lib/components/CalcularEnvio.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo, imagenesChicas } from '$lib/catalogo.svelte';
	import { formatPrecio, pctOferta, precioEnNivel, proximoNivel } from '$lib/precio';
	import { marcaYModelo } from '$lib/sku';

	// El envío lo cotiza HL con el transportista: acá es orientativo, se elige y se confirma al comprar.
	let items = $derived(
		carrito.lineas.map((l) => ({ slug: l.producto.slug, cantidad: l.cantidad }))
	);
	let costoEnvio = $state<number | null>(null);
	let total = $derived(carrito.subtotal + (costoEnvio ?? 0));
	// Mientras no se calculó el envío, el total no lo incluye: se dice.
	let sinEnvio = $derived(
		catalogo.hayEnvios && !carrito.envioGratis && costoEnvio === null ? ', sin envío' : ''
	);
</script>

<svelte:head><title>Carrito — Herramientas Litoral</title></svelte:head>

<div class="ts flex flex-col gap-base">
	<h1 class="ts type-heading-32">Tu carrito</h1>

	{#if carrito.cargando}
		<CarritoCargando />
	{:else if carrito.lineas.length === 0}
		<EmptyState
			icon="shopping-cart"
			title="Tu carrito está vacío"
			description="Cuando sumes productos los vas a ver acá."
		>
			{#snippet actions()}<Button variant="primary" href="/buscar">
					Ver el catálogo
				</Button>{/snippet}
		</EmptyState>
	{:else}
		<div class="hl-carrito">
			<div class="ts flex flex-col gap-base min-w-0">
				{#if catalogo.envioGratisDesde > 0}
					<Card variant="outline" padding="sm">
						<div class="ts flex flex-col gap-half">
							{#if carrito.envioGratis}
								<p class="ts flex items-center gap-quarter type-label-14 color-success-900">
									<Icon name="truck" size={16} /> Tenés envío gratis en esta compra.
								</p>
							{:else}
								<p class="ts type-label-14">
									Te faltan <strong>{formatPrecio(carrito.faltaParaEnvioGratis)}</strong> para el envío
									gratis.
								</p>
							{/if}
							<Progress
								value={carrito.avanceEnvioGratis}
								aria-label="Avance hacia el envío gratis"
							/>
						</div>
					</Card>
				{/if}

				<OfertaTerminada />

				{#each carrito.lineas as l (l.producto.slug)}
					{@const proximo = proximoNivel(l.producto, l.cantidad)}
					{@const enOferta = pctOferta(l.producto)}
					<div class="hl-linea">
						<a href={rutaProducto(l.producto)}>
							<img src={imagenesChicas(l.producto)[0]} alt="" width="96" height="96" />
						</a>
						<div class="ts flex flex-col gap-quarter min-w-0">
							<div class="ts flex items-start gap-quarter">
								<a href={rutaProducto(l.producto)} class="ts type-copy-16 hl-nombre flex-1 min-w-0">
									{l.producto.titulo}
								</a>
								<Button
									variant="ghost"
									size="sm"
									shape="square"
									aria-label={`Quitar ${l.producto.titulo} del carrito`}
									onclick={() => carrito.quitar(l.producto.slug)}
								>
									<Icon name="trash-2" size={16} />
								</Button>
							</div>
							<p class="ts type-label-12 color-subtle">
								{marcaYModelo(l.producto)}
							</p>
							{#if enOferta && l.producto.precioNormal}
								<p class="ts flex items-center flex-wrap gap-quarter type-label-12 color-subtle">
									<Badge variant="danger" fill="solid" size="sm">Oferta −{enOferta} %</Badge>
									{catalogo.hayTransferencia ? 'Con Mercado Pago, antes' : 'Antes'}
									<s>{formatPrecio(l.producto.precioNormal)}</s>
								</p>
							{/if}
							{#if l.unitario < l.producto.precio}
								<p class="ts type-label-12 color-success-900">
									Precio por cantidad: {formatPrecio(catalogo.porTransferencia(l.unitario))} c/u{catalogo.hayTransferencia
										? ' con transferencia'
										: ''}
								</p>
							{/if}
							{#if proximo && proximo.desde <= l.producto.stock && precioEnNivel(l.producto, proximo) < l.unitario}
								<p class="ts type-label-12 color-subtle">
									Con {proximo.desde} unidades, cada una a {formatPrecio(
										catalogo.porTransferencia(precioEnNivel(l.producto, proximo))
									)}{catalogo.hayTransferencia ? ' con transferencia' : ''}.
								</p>
							{/if}
							<div class="ts flex flex-wrap items-center justify-between gap-half">
								<div class="ts flex items-center gap-half">
									<div class="hl-cantidad">
										<NumberInput
											size="sm"
											ariaLabel={`Cantidad de ${l.producto.titulo}`}
											value={l.cantidad}
											min={1}
											max={l.producto.stock}
											onchange={(v) => carrito.poner(l.producto.slug, v || 1)}
										/>
									</div>
								</div>
								<span class="ts flex flex-col align-end ms-auto">
									<span class="ts type-heading-16">{formatPrecio(l.subtotal)}</span>
									{#if catalogo.hayTransferencia}
										<span class="ts type-label-12 color-subtle">con Mercado Pago</span>
									{/if}
								</span>
							</div>
						</div>
					</div>
				{/each}
			</div>

			<Card padding="md" class="h-fit hl-resumen">
				<div class="ts flex flex-col gap-base">
					<h2 class="ts type-heading-20">Resumen</h2>
					<div class="ts flex flex-col gap-half">
						<div class="ts flex justify-between type-copy-14">
							<span>Productos ({carrito.unidades})</span>
							<span>{formatPrecio(carrito.subtotal + carrito.ahorro)}</span>
						</div>
						{#if carrito.ahorro > 0}
							<div class="ts flex justify-between type-copy-14 color-success-900">
								<span>Descuento por cantidad</span>
								<span>−{formatPrecio(carrito.ahorro)}</span>
							</div>
						{/if}
						<div class="ts flex justify-between type-copy-14">
							<span>Envío</span>
							<span>
								{#if !catalogo.hayEnvios}
									Retiro en el local
								{:else if carrito.envioGratis || costoEnvio === 0}
									Gratis
								{:else if costoEnvio !== null}
									{formatPrecio(costoEnvio)}
								{:else}
									Se calcula al comprar
								{/if}
							</span>
						</div>
					</div>
					{#if catalogo.hayEnvios && !carrito.envioGratis}
						<CalcularEnvio {items} bind:costo={costoEnvio} />
						<p class="ts type-copy-14 color-subtle">
							Retirando en el local no pagás envío. Lo elegís al comprar.
						</p>
					{/if}
					<div class="ts flex flex-col gap-half">
						{#if catalogo.hayTransferencia}
							<div class="ts flex justify-between gap-half type-copy-14 color-success-900">
								<span>Descuento por transferencia</span>
								<span>−{formatPrecio(total - catalogo.porTransferencia(total))}</span>
							</div>
						{/if}
						<div class="ts flex items-baseline justify-between gap-half">
							<span class="ts type-label-14-strong">
								Total{catalogo.hayTransferencia ? ' con transferencia' : ''}{sinEnvio}
							</span>
							<span class="ts type-heading-24">
								{formatPrecio(catalogo.porTransferencia(total))}
							</span>
						</div>
						{#if catalogo.hayTransferencia}
							<div class="ts flex items-baseline justify-between gap-half">
								<span class="ts type-copy-14">Total con Mercado Pago{sinEnvio}</span>
								<span class="ts type-heading-16">{formatPrecio(total)}</span>
							</div>
						{/if}
					</div>
					<Button variant="primary" size="lg" href="/pago">Iniciar compra</Button>
					<Button variant="ghost" href="/buscar">Seguir comprando</Button>
				</div>
			</Card>
		</div>
	{/if}
</div>

<style>
	.hl-carrito {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: var(--ts-space-double);
		align-items: start;
	}
	.hl-linea {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr);
		gap: var(--ts-space-base);
		padding-bottom: var(--ts-space-base);
		border-bottom: 1px solid var(--color-gray-200);
	}
	.hl-linea img {
		display: block;
		border-radius: var(--ts-radius-xl);
	}
	.hl-nombre {
		color: inherit;
		text-decoration: none;
	}
	.hl-nombre:hover {
		text-decoration: underline;
	}
	.hl-cantidad {
		width: 120px;
	}
	:global(.hl-resumen) {
		position: sticky;
		top: 132px;
	}
	@media (max-width: 900px) {
		.hl-carrito {
			grid-template-columns: minmax(0, 1fr);
		}
		:global(.hl-resumen) {
			position: static;
		}
		.hl-linea {
			grid-template-columns: 72px minmax(0, 1fr);
		}
		.hl-linea img {
			width: 72px;
			height: 72px;
		}
	}
</style>
