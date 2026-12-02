<script lang="ts">
	// La tarjeta de producto es la Card del DS, con el spotlight que sigue al mouse (`glow`) y la
	// foto con ambilight.
	//
	// Las fotos se recorren sin entrar a la ficha con el Carousel del DS: flechas con el mouse y
	// deslizando con el dedo. Como el carrusel trae botones, la tarjeta entera ya no puede ser un
	// solo enlace (un botón dentro de un enlace no es HTML válido): la foto y el texto son dos
	// enlaces a la misma ficha, y el de la foto queda fuera del recorrido del teclado para no
	// repetirlo.
	//
	// Cada foto se pide recién cuando hace falta: al cargar, sólo la primera; al acercar el mouse
	// o el dedo, también las vecinas de la que se está mirando.
	import { Badge, Card, CardMedia, Carousel, CarouselSlide, Icon } from '@taishods/ui';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import { ENVIO_GRATIS_DESDE, type Producto } from '$lib/datos';
	import { conTransferencia, formatPrecio, pctOferta } from '$lib/precio';
	import { skuPublico } from '$lib/sku';

	let { producto: p }: { producto: Producto } = $props();

	let oferta = $derived(pctOferta(p));
	let primerNivel = $derived([...(p.niveles ?? [])].sort((a, b) => a.desde - b.desde)[0]);

	// En la tarjeta, la principal y las cuatro siguientes: el resto se ve en la ficha.
	const MAX_FOTOS = 5;
	let fotos = $derived(imagenes(p).slice(0, MAX_FOTOS));
	let actual = $state(0);
	let pedidas = $state<Record<string, true>>({});
	let activa = $state(false);
	// Otro producto en la misma tarjeta (al filtrar la grilla): se vuelve a la primera.
	$effect(() => {
		void p.slug;
		actual = 0;
		pedidas = {};
		activa = false;
	});
	// La que se mira y, una vez que la persona se acercó, sus dos vecinas (da la vuelta).
	$effect(() => {
		const n = fotos.length;
		const cuales = activa ? [actual - 1, actual, actual + 1] : [actual];
		for (const i of cuales) {
			const foto = fotos[(i + n) % n];
			if (foto && !pedidas[foto]) pedidas[foto] = true;
		}
	});
</script>

<Card
	glow
	padding="xs"
	class="h-full hl-tarjeta"
	onpointerenter={() => (activa = true)}
	ontouchstart={() => (activa = true)}
>
	{#if fotos.length > 1}
		<Carousel label={`Fotos de ${p.titulo}`} loop showIndicators bind:index={actual}>
			{#each fotos as foto, i (foto)}
				<CarouselSlide label={`Foto ${i + 1} de ${fotos.length}`}>
					<a href={`/p/${p.slug}`} tabindex="-1" aria-hidden="true" class="hl-foto">
						<!-- La que se mira va siempre, también en el HTML que arma el servidor. -->
						{#if i === actual || pedidas[foto]}
							<CardMedia src={foto} alt="" aspect="1/1" ambilight />
						{/if}
					</a>
				</CarouselSlide>
			{/each}
		</Carousel>
	{:else}
		<a href={`/p/${p.slug}`} tabindex="-1" aria-hidden="true" class="hl-foto">
			<CardMedia src={fotos[0]} alt="" aspect="1/1" ambilight />
		</a>
	{/if}
	<a href={`/p/${p.slug}`} class="ts flex flex-col gap-quarter p-half hl-cuerpo">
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
	</a>
</Card>

<style>
	/* La foto del producto se ve entera: una que no es cuadrada no se recorta. La nítida es la
	   última imagen del CardMedia (la primera es el ambilight, que rellena los costados). */
	:global(.hl-tarjeta img:last-of-type) {
		object-fit: contain;
	}
	/* El cuadro de la foto existe antes que la foto: la tarjeta no salta cuando llega. */
	.hl-foto {
		display: block;
		aspect-ratio: 1;
	}
	/* El carrusel del DS trae las flechas arriba y el contador abajo, pensado para una sección
	   de la página. En la tarjeta van ENCIMA de la foto, para que mida lo mismo que antes. */
	:global(.hl-tarjeta .carousel) {
		position: relative;
		gap: 0;
		--ts-carousel-gap: 0px;
	}
	:global(.hl-tarjeta .carousel-track) {
		padding: 0;
		scroll-padding-inline: 0;
		border-radius: var(--ts-radius-lg);
	}
	:global(.hl-tarjeta .carousel-controls:not([hidden])) {
		position: absolute;
		inset: 0;
		z-index: 5;
		justify-content: space-between;
		padding-inline: 6px;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.15s;
	}
	/* Las flechas son del mouse (o del teclado): en el celular se desliza con el dedo. */
	@media (hover: hover) {
		:global(.hl-tarjeta:hover .carousel-controls),
		:global(.hl-tarjeta .carousel-controls:focus-within) {
			opacity: 1;
		}
		:global(.hl-tarjeta .carousel-controls > *) {
			pointer-events: auto;
		}
	}
	:global(.hl-tarjeta .carousel-dots:not([hidden])),
	:global(.hl-tarjeta .carousel-counter:not([hidden])) {
		position: absolute;
		left: 50%;
		bottom: 6px;
		z-index: 5;
		transform: translateX(-50%);
	}
	:global(.hl-tarjeta .carousel-counter) {
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--color-background-100);
		font-size: 12px;
		line-height: 18px;
		opacity: 0.85;
		pointer-events: none;
	}
	.hl-cuerpo {
		color: inherit;
		text-decoration: none;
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
