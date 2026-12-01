<script lang="ts">
	// La tarjeta de producto es la Card del DS, con el spotlight que sigue al mouse (`glow`) y la
	// foto con ambilight. Toda la tarjeta es el enlace a la ficha: no lleva botones adentro.
	import { Badge, Card, CardMedia, Icon } from '@taishods/ui';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import { ENVIO_GRATIS_DESDE, type Producto } from '$lib/datos';
	import { conTransferencia, formatPrecio, pctOferta } from '$lib/precio';
	import { skuPublico } from '$lib/sku';

	let { producto: p }: { producto: Producto } = $props();

	let oferta = $derived(pctOferta(p));
	let primerNivel = $derived([...(p.niveles ?? [])].sort((a, b) => a.desde - b.desde)[0]);
</script>

<Card href={`/p/${p.slug}`} glow padding="xs" class="h-full hl-tarjeta">
	<CardMedia src={imagenes(p)[0]} alt={p.titulo} aspect="1/1" ambilight />
	<div class="ts flex flex-col gap-quarter p-half">
		<div class="ts flex flex-wrap gap-quarter hl-etiquetas">
			{#if p.outlet}
				<Badge variant="warning" size="sm">Outlet · {p.outlet.estado}</Badge>
			{:else if p.liquidacion}
				<Badge variant="warning" size="sm">Outlet</Badge>
			{/if}
			{#if oferta}
				<Badge variant="danger" fill="solid" size="sm">{oferta} % OFF</Badge>
			{/if}
			{#if primerNivel}
				<Badge variant="info" size="sm">Mayorista desde {primerNivel.desde} u.</Badge>
			{/if}
		</div>

		<p class="ts type-label-12 color-subtle">{p.marca} · {skuPublico(p.sku)}</p>
		<h3 class="ts type-copy-14 hl-dos-lineas">{p.titulo}</h3>

		<!-- Tres precios: el anterior tachado, el de la tienda en grande y el de transferencia. -->
		<div class="ts flex flex-col">
			{#if oferta && p.precioAnterior}
				<s class="ts type-copy-12 color-subtle">{formatPrecio(p.precioAnterior)}</s>
			{/if}
			<span class="ts type-heading-20">{formatPrecio(p.precio)}</span>
			{#if catalogo.pagoMpPct > 0}
				<span class="ts type-label-12 color-success-900">
					{formatPrecio(conTransferencia(p.precio, catalogo.pagoMpPct))} con transferencia
				</span>
			{/if}
		</div>

		{#if p.precio >= ENVIO_GRATIS_DESDE}
			<p class="ts flex items-center gap-quarter type-label-12 color-success-900">
				<Icon name="truck" size={14} /> Envío gratis
			</p>
		{:else if p.stock <= 5 && !p.outlet}
			<p class="ts type-label-12 color-warning-900">Últimas {p.stock} unidades</p>
		{/if}
	</div>
</Card>

<style>
	/* La foto del producto se ve entera: una que no es cuadrada no se recorta. La nítida es la
	   última imagen del CardMedia (la primera es el ambilight, que rellena los costados). */
	:global(.hl-tarjeta img:last-of-type) {
		object-fit: contain;
	}
	/* Dos renglones fijos: todas las tarjetas de la grilla quedan de la misma altura. */
	.hl-dos-lineas {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		min-height: 2.8em;
	}
	.hl-etiquetas {
		min-height: 22px;
	}
</style>
