<script lang="ts">
	import { rutaProducto } from '$lib/rutas';
	// El carrito se abre como panel lateral al agregar: se ve qué entró sin salir de la página.
	import { Button, Drawer, EmptyState, Icon, NumberInput, Progress } from '@taishods/ui';
	import CarritoCargando from '$lib/components/CarritoCargando.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo, imagenesChicas } from '$lib/catalogo.svelte';
	import { formatPrecio } from '$lib/precio';
</script>

<Drawer bind:open={carrito.abierto} side="right" size="md" title="Tu carrito">
	{#if catalogo.caido}
		<!-- Sin catálogo no se puede dibujar, pero lo agregado sigue guardado en el navegador. -->
		<EmptyState
			icon="shopping-cart"
			title="Tu carrito sigue guardado"
			description="Lo que agregaste aparece apenas vuelva la tienda."
		/>
	{:else if carrito.cargando}
		<CarritoCargando />
	{:else if carrito.lineas.length === 0}
		<EmptyState
			icon="shopping-cart"
			title="Tu carrito está vacío"
			description="Sumá productos desde el catálogo y los vas a ver acá."
		/>
	{:else}
		<div class="ts flex flex-col gap-base">
			{#if catalogo.envioGratisDesde > 0}
				<div class="ts flex flex-col gap-quarter">
					{#if carrito.envioGratis}
						<p class="ts type-label-14 color-success-900">Tenés envío gratis en esta compra.</p>
					{:else}
						<p class="ts type-label-14">
							Te faltan <strong>{formatPrecio(carrito.faltaParaEnvioGratis)}</strong> para el envío gratis.
						</p>
					{/if}
					<Progress value={carrito.avanceEnvioGratis} aria-label="Avance hacia el envío gratis" />
				</div>
			{/if}

			{#each carrito.lineas as l (l.producto.slug)}
				<div class="hl-linea">
					<a href={rutaProducto(l.producto)} onclick={() => (carrito.abierto = false)}>
						<img src={imagenesChicas(l.producto)[0]} alt="" width="64" height="64" />
					</a>
					<div class="ts flex flex-col gap-quarter min-w-0">
						<div class="ts flex items-start gap-quarter">
							<p class="ts type-copy-14 hl-dos flex-1 min-w-0">{l.producto.titulo}</p>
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
						{#if l.unitario < l.producto.precio}
							<p class="ts type-label-12 color-success-900">
								Precio por cantidad: {formatPrecio(catalogo.porTransferencia(l.unitario))} c/u{catalogo.hayTransferencia
									? ' con transferencia'
									: ''}
							</p>
						{/if}
						<div class="ts flex items-center justify-between gap-half">
							<div class="ts flex items-center gap-quarter min-w-0">
								<NumberInput
									size="sm"
									ariaLabel={`Cantidad de ${l.producto.titulo}`}
									value={l.cantidad}
									min={1}
									max={l.producto.stock}
									onchange={(v) => carrito.poner(l.producto.slug, v || 1)}
								/>
							</div>
							<span class="ts flex flex-col align-end">
								<span class="ts type-label-14-strong">{formatPrecio(l.subtotal)}</span>
								{#if catalogo.hayTransferencia}
									<span class="ts type-label-12 color-subtle">con Mercado Pago</span>
								{/if}
							</span>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	{#snippet footer()}
		{#if carrito.lineas.length > 0 && !carrito.cargando}
			<div class="ts flex flex-col gap-half w-full">
				<div class="ts flex items-baseline justify-between gap-half">
					<span class="ts type-label-14-strong">
						Subtotal{catalogo.hayTransferencia ? ' con transferencia' : ''}
					</span>
					<span class="ts type-heading-24">
						{formatPrecio(catalogo.porTransferencia(carrito.subtotal))}
					</span>
				</div>
				{#if catalogo.hayTransferencia}
					<div class="ts flex items-baseline justify-between gap-half">
						<span class="ts type-copy-14">Subtotal con Mercado Pago</span>
						<span class="ts type-heading-16">{formatPrecio(carrito.subtotal)}</span>
					</div>
				{/if}
				<Button variant="primary" size="lg" href="/pago" onclick={() => (carrito.abierto = false)}>
					Iniciar compra
				</Button>
				<Button variant="ghost" href="/carrito" onclick={() => (carrito.abierto = false)}>
					Ver carrito
				</Button>
			</div>
		{/if}
	{/snippet}
</Drawer>

<style>
	.hl-linea {
		display: grid;
		grid-template-columns: 64px minmax(0, 1fr);
		gap: var(--ts-space-half);
		padding-bottom: var(--ts-space-base);
		border-bottom: 1px solid var(--color-gray-200);
	}
	.hl-linea img {
		display: block;
		border-radius: var(--ts-radius-lg);
	}
	.hl-dos {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
</style>
