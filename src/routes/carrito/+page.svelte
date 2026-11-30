<script lang="ts">
	import { Button, Card, EmptyState, Icon, Input, NumberInput, Progress } from '@taishods/ui';
	import { carrito } from '$lib/carrito.svelte';
	import { imagenes } from '$lib/catalogo.svelte';
	import { ENVIO_GRATIS_DESDE } from '$lib/datos';
	import { cotizarEnvio, formatPrecio, precioDeNivel, proximoNivel } from '$lib/precio';
	import { skuPublico } from '$lib/sku';

	let cp = $state('');
	let envio = $derived(cotizarEnvio(cp, carrito.kilos));
	let costoEnvio = $derived(carrito.envioGratis ? 0 : (envio?.costo ?? null));
</script>

<svelte:head><title>Carrito — Herramientas Litoral</title></svelte:head>

<div class="ts flex flex-col gap-base">
	<h1 class="ts type-heading-32">Tu carrito</h1>

	{#if carrito.lineas.length === 0}
		<EmptyState
			icon="shopping-cart"
			title="Tu carrito está vacío"
			description="Cuando sumes productos los vas a ver acá, con el envío calculado."
		>
			{#snippet actions()}<Button variant="primary" href="/buscar">
					Ver el catálogo
				</Button>{/snippet}
		</EmptyState>
	{:else}
		<div class="hl-carrito">
			<div class="ts flex flex-col gap-base min-w-0">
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
							value={Math.min(100, (carrito.subtotal / ENVIO_GRATIS_DESDE) * 100)}
							aria-label="Avance hacia el envío gratis"
						/>
					</div>
				</Card>

				{#each carrito.lineas as l (l.producto.slug)}
					{@const proximo = proximoNivel(l.producto, l.cantidad)}
					<div class="hl-linea">
						<a href={`/p/${l.producto.slug}`}>
							<img src={imagenes(l.producto)[0]} alt="" width="96" height="96" />
						</a>
						<div class="ts flex flex-col gap-quarter min-w-0">
							<a href={`/p/${l.producto.slug}`} class="ts type-copy-16 hl-nombre">
								{l.producto.titulo}
							</a>
							<p class="ts type-label-12 color-subtle">
								{l.producto.marca} · {skuPublico(l.producto.sku)}
							</p>
							{#if l.unitario < l.producto.precio}
								<p class="ts type-label-12 color-success-900">
									Precio por cantidad: {formatPrecio(l.unitario)} c/u (antes {formatPrecio(
										l.producto.precio
									)})
								</p>
							{/if}
							{#if proximo && proximo.desde <= l.producto.stock}
								<p class="ts type-label-12 color-subtle">
									Con {proximo.desde} unidades, cada una a {formatPrecio(
										precioDeNivel(l.producto.precio, proximo)
									)}.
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
									<Button variant="ghost" size="sm" onclick={() => carrito.quitar(l.producto.slug)}>
										Quitar
									</Button>
								</div>
								<span class="ts type-heading-16">{formatPrecio(l.subtotal)}</span>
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
								{#if carrito.envioGratis}Gratis{:else if costoEnvio !== null}{formatPrecio(
										costoEnvio
									)}{:else}Ingresá tu código postal{/if}
							</span>
						</div>
					</div>
					{#if !carrito.envioGratis}
						<Input
							label="Código postal"
							placeholder="Ej.: 3000"
							inputmode="numeric"
							maxlength={4}
							bind:value={cp}
						/>
						{#if envio}
							<p class="ts type-copy-14 color-subtle">
								Andreani a domicilio · llega en {envio.dias}
							</p>
						{/if}
					{/if}
					<div class="ts flex items-baseline justify-between">
						<span class="ts type-label-14-strong">Total</span>
						<span class="ts type-heading-24">
							{formatPrecio(carrito.subtotal + (costoEnvio ?? 0))}
						</span>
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
