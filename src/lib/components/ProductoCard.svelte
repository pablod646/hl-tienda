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
	import {
		Badge,
		Card,
		CardMedia,
		Carousel,
		CarouselSlide,
		Icon,
		VisuallyHidden
	} from '@taishods/ui';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import OfertaReloj from '$lib/components/OfertaReloj.svelte';
	import type { Producto } from '$lib/datos';
	import { conTransferencia, formatPrecio, nivelesQueBajan, pctOferta } from '$lib/precio';
	import { skuPublico } from '$lib/sku';

	let { producto: p }: { producto: Producto } = $props();

	let oferta = $derived(pctOferta(p));
	let primerNivel = $derived(nivelesQueBajan(p)[0]);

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
	<div class="hl-zona-foto">
		{#if oferta && p.oferta}
			<!-- Sobre la foto: a la izquierda cuánto baja, a la derecha cuánto le queda. -->
			<div class="hl-sobre-foto">
				<Badge variant="danger" fill="solid" size="sm">Oferta −{oferta} %</Badge>
				<OfertaReloj hasta={p.oferta.hasta} />
			</div>
		{/if}
		{#if fotos.length > 1}
			<!-- El riel del carrusel recorta lo que se sale (es un área que se desplaza), y el
		     ambilight se sale a propósito. Por eso va afuera del riel, DETRÁS de la foto: el mismo CardMedia
		     del DS con la foto que se está mirando, del que sólo se usa el resplandor. -->
			<div class="hl-marco">
				<Carousel label={`Fotos de ${p.titulo}`} loop showIndicators={false} bind:index={actual}>
					{#each fotos as foto, i (foto)}
						<CarouselSlide label={`Foto ${i + 1} de ${fotos.length}`}>
							<a
								href={`/p/${p.slug}`}
								tabindex="-1"
								aria-hidden="true"
								class="hl-foto"
								class:hl-cubre={p.ajustes?.[foto] === 'cubrir'}
								class:hl-blanca={p.ajustes?.[foto] === 'contener'}
							>
								<!-- La que se mira va siempre, también en el HTML que arma el servidor. -->
								{#if i === actual || pedidas[foto]}
									<CardMedia src={foto} alt="" aspect="1/1" />
								{/if}
							</a>
						</CarouselSlide>
					{/each}
				</Carousel>
				<CardMedia src={fotos[actual]} alt="" aspect="1/1" ambilight class="hl-resplandor" />
				<!-- Los puntos son propios: el DS reserva lugar para las flechas a los costados y en una
			     tarjeta angosta pasa al contador «1 / 5». Acá las flechas van encima de la foto y
			     cinco puntos entran siempre. Son sólo una seña: se pasa con las flechas o el dedo. -->
				<div class="hl-puntos" aria-hidden="true">
					{#each fotos as foto, i (foto)}
						<span class:activo={i === actual}></span>
					{/each}
				</div>
			</div>
		{:else}
			<a
				href={`/p/${p.slug}`}
				tabindex="-1"
				aria-hidden="true"
				class="hl-foto"
				class:hl-cubre={p.ajustes?.[fotos[0]] === 'cubrir'}
				class:hl-blanca={p.ajustes?.[fotos[0]] === 'contener'}
			>
				<CardMedia src={fotos[0]} alt="" aspect="1/1" ambilight />
			</a>
		{/if}
	</div>
	<a href={`/p/${p.slug}`} class="ts flex flex-col gap-quarter p-half hl-cuerpo">
		<div class="ts flex flex-wrap gap-quarter hl-etiquetas">
			{#if p.outlet}
				<Badge variant="warning" size="sm">Outlet · {p.outlet.estado}</Badge>
			{:else if p.liquidacion}
				<Badge variant="warning" size="sm">Outlet</Badge>
			{/if}
			{#if primerNivel}
				<Badge variant="info" size="sm">Mayorista desde {primerNivel.desde} u.</Badge>
			{/if}
		</div>

		<p class="ts type-label-12 color-subtle">{p.marca} · {skuPublico(p.sku)}</p>
		<h3 class="ts type-copy-14 hl-dos-lineas">{p.titulo}</h3>

		<!-- En oferta, el precio de siempre tachado; el de hoy en grande y el de transferencia. -->
		<div class="ts flex flex-col">
			{#if oferta && p.precioNormal}
				<s class="ts type-copy-12 color-subtle">
					<VisuallyHidden>Antes:</VisuallyHidden>
					{formatPrecio(p.precioNormal)}
				</s>
			{/if}
			<span class="ts type-heading-20">{formatPrecio(p.precio)}</span>
			{#if catalogo.pagoMpPct > 0}
				<span class="ts type-label-12 color-success-900">
					{formatPrecio(conTransferencia(p.precio, catalogo.pagoMpPct))} con transferencia
				</span>
			{/if}
			{#if p.precioMl && p.precioMl > p.precio}
				<span class="ts type-label-12 color-subtle">
					En Mercado Libre <s>{formatPrecio(p.precioMl)}</s>
				</span>
			{/if}
		</div>

		{#if catalogo.envioGratisDesde > 0 && p.precio >= catalogo.envioGratisDesde}
			<p class="ts flex items-center gap-quarter type-label-12 color-success-900">
				<Icon name="truck" size={14} /> Envío gratis
			</p>
		{:else if p.stock <= 5 && !p.outlet}
			<p class="ts type-label-12 color-warning-900">
				{p.stock === 1 ? 'Última unidad' : `Últimas ${p.stock} unidades`}
			</p>
		{/if}
	</a>
</Card>

<style>
	/* La foto del producto se ve entera: una que no es cuadrada no se recorta. La nítida es la
	   última imagen del CardMedia (la primera es el ambilight, que rellena los costados). */
	:global(.hl-tarjeta img:last-of-type) {
		object-fit: contain;
	}
	/* Lo que HL decidió para cada foto que no es cuadrada: cubrir el cuadro (la ambientada) o
	   entera sobre blanco (la de producto, para que las franjas no se noten). */
	:global(.hl-tarjeta .hl-cubre img:last-of-type) {
		object-fit: cover;
	}
	.hl-blanca {
		background: #fff;
	}
	/* El cuadro de la foto existe antes que la foto: la tarjeta no salta cuando llega. */
	.hl-foto {
		display: block;
		aspect-ratio: 1;
		border-radius: var(--ts-radius-lg);
		overflow: hidden;
	}
	.hl-marco {
		position: relative;
	}
	.hl-zona-foto {
		position: relative;
		container-type: inline-size;
	}
	/* En la tarjeta angosta (dos por fila en el celular) las dos etiquetas no entran en un
	   renglón: la cuenta regresiva baja, y sigue contra la derecha. */
	@container (max-width: 190px) {
		.hl-sobre-foto {
			flex-direction: column;
		}
		.hl-sobre-foto > :global(:last-child:not(:first-child)) {
			align-self: flex-end;
		}
	}
	/* Las etiquetas de la oferta van encima de la foto y no frenan el clic ni el deslizado. */
	.hl-sobre-foto {
		position: absolute;
		top: 8px;
		left: 8px;
		right: 8px;
		z-index: 6;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 4px;
		pointer-events: none;
	}
	:global(.hl-tarjeta .hl-resplandor) {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}
	:global(.hl-tarjeta .hl-resplandor [data-card-image]) {
		visibility: hidden;
	}
	/* El carrusel del DS trae las flechas arriba y el contador abajo, pensado para una sección
	   de la página. En la tarjeta van ENCIMA de la foto, para que mida lo mismo que antes. */
	/* El carrusel (la foto nítida) va por encima del resplandor, como en el CardMedia del DS. */
	:global(.hl-tarjeta .carousel) {
		position: relative;
		z-index: 1;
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
	.hl-puntos {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 8px;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 5px;
		pointer-events: none;
	}
	.hl-puntos span {
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: var(--color-gray-1000);
		opacity: 0.3;
		transition:
			width 0.2s,
			opacity 0.2s;
	}
	.hl-puntos span.activo {
		width: 16px;
		opacity: 0.9;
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
