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
	// o al deslizar con el dedo, también las vecinas de la que se está mirando. Mientras una foto baja, su cuadro
	// muestra el esqueleto del DS.
	import {
		Badge,
		Card,
		CardMedia,
		Carousel,
		CarouselSlide,
		Icon,
		Skeleton,
		VisuallyHidden
	} from '@taishods/ui';
	import { page } from '$app/state';
	import { leerApariencia } from '$lib/apariencia';
	import { catalogo, imagenesChicas } from '$lib/catalogo.svelte';
	import { original } from '$lib/foto';
	import OfertaReloj from '$lib/components/OfertaReloj.svelte';
	import type { Producto } from '$lib/datos';
	import { conMouse, movimientoReducido } from '$lib/movimiento.svelte';
	import { formatPrecio, nivelesQueBajan, pctOferta } from '$lib/precio';
	import { marcaYModelo } from '$lib/sku';

	let { producto: p }: { producto: Producto } = $props();

	// Ambilight y carrusel de fotos: los decide HL (Tienda Online → Apariencia).
	let apariencia = $derived(leerApariencia(page.data.apariencia));
	let carrusel = $derived(apariencia.carruseles.producto);
	// Sólo con mouse: en el celular el primer toque prendía el efecto y no abría la ficha.
	let resplandor = $derived(apariencia.ambilight.tarjetas_producto && conMouse.current);
	let brillo = $derived(conMouse.current && !movimientoReducido.current);

	let oferta = $derived(pctOferta(p));
	let primerNivel = $derived(nivelesQueBajan(p)[0]);

	// En la tarjeta, la principal y las cuatro siguientes: el resto se ve en la ficha.
	const MAX_FOTOS = 5;
	let fotos = $derived(imagenesChicas(p).slice(0, MAX_FOTOS));
	let actual = $state(0);
	let pedidas = $state<Record<string, true>>({});
	let activa = $state(false);
	// Las fotos que ya terminaron de bajar (o que fallaron: el esqueleto no queda para siempre).
	let cargadas = $state<Record<string, true>>({});
	let marco = $state<HTMLDivElement>();
	const marcarFoto = (img: EventTarget | null) => {
		if (!(img instanceof HTMLImageElement) || !img.hasAttribute('data-card-image')) return;
		const src = img.getAttribute('src');
		if (src && !cargadas[src]) cargadas[src] = true;
	};
	const alCargar = (e: Event) => marcarFoto(e.target);
	// La que ya había bajado antes de que la página se armara (o estaba en la caché) no avisa:
	// se mira al montar y cada vez que se pide una foto nueva.
	$effect(() => {
		void pedidas;
		void p.slug;
		marco
			?.querySelectorAll('img[data-card-image]')
			.forEach((img) => (img as HTMLImageElement).complete && marcarFoto(img));
	});
	// Otro producto en la misma tarjeta (al filtrar la grilla): se vuelve a la primera.
	$effect(() => {
		void p.slug;
		actual = 0;
		pedidas = {};
		activa = false;
		cargadas = {};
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
	glow={brillo}
	padding="xs"
	class="h-full hl-tarjeta"
	onpointerenter={(e) => e.pointerType === 'mouse' && (activa = true)}
>
	<!-- Con el dedo, las fotos vecinas se piden cuando el carrusel empieza a deslizarse: pedirlas
	     en el toque cambiaba la tarjeta justo antes del clic. -->
	<div
		bind:this={marco}
		class="ts relative"
		onloadcapture={alCargar}
		onerrorcapture={alCargar}
		onscrollcapture={() => (activa = true)}
	>
		{#if oferta}
			<!-- Sobre la foto va sólo cuánto baja: en la tarjeta angosta (dos por fila en el celular)
			     no entra nada más sin taparla. Cuánto le queda va abajo, con el precio. El lector de
			     pantalla lo lee en el enlace del cuerpo. -->
			<span class="ts absolute top-8 start-8 z-10 flex pointer-events-none" aria-hidden="true">
				<Badge variant="danger" fill="solid" size="sm">−{oferta} %</Badge>
			</span>
		{/if}
		{#if fotos.length > 1}
			<!-- El riel del carrusel recorta lo que se sale (es un área que se desplaza), y el
		     ambilight se sale a propósito. Por eso va afuera del riel, DETRÁS de la foto: el mismo CardMedia
		     del DS con la foto que se está mirando, del que sólo se usa el resplandor. -->
			<div class="hl-marco">
				<Carousel
					label={`Fotos de ${p.titulo}`}
					loop={carrusel.vuelta}
					autoplay={carrusel.pasa_solo * 1000}
					showIndicators={carrusel.indicador === 'puntos'}
					bind:index={actual}
				>
					{#each fotos as foto, i (foto)}
						<CarouselSlide label={`Foto ${i + 1} de ${fotos.length}`}>
							<a
								href={`/p/${p.slug}`}
								tabindex="-1"
								aria-hidden="true"
								class="hl-foto"
								class:hl-cubre={p.ajustes?.[original(foto)] === 'cubrir'}
								class:hl-blanca={p.ajustes?.[original(foto)] === 'contener'}
							>
								<!-- La que se mira va siempre, también en el HTML que arma el servidor. -->
								{#if i === actual || pedidas[foto]}
									<CardMedia src={foto} alt="" aspect="1/1" />
								{/if}
								{#if !cargadas[foto]}
									<Skeleton variant="rect" class="absolute inset-0 h-full" />
								{/if}
							</a>
						</CarouselSlide>
					{/each}
				</Carousel>
				{#if resplandor}
					<CardMedia src={fotos[actual]} alt="" aspect="1/1" ambilight class="hl-resplandor" />
				{/if}
			</div>
		{:else}
			<a
				href={`/p/${p.slug}`}
				tabindex="-1"
				aria-hidden="true"
				class="hl-foto"
				class:hl-cubre={p.ajustes?.[original(fotos[0])] === 'cubrir'}
				class:hl-blanca={p.ajustes?.[original(fotos[0])] === 'contener'}
			>
				<CardMedia src={fotos[0]} alt="" aspect="1/1" ambilight={resplandor} />
				{#if fotos[0] && !cargadas[fotos[0]]}
					<Skeleton variant="rect" class="absolute inset-0 h-full" />
				{/if}
			</a>
		{/if}
	</div>
	<a href={`/p/${p.slug}`} class="ts flex flex-col gap-quarter p-quarter lg:p-half hl-cuerpo">
		{#if p.outlet || p.liquidacion}
			<div class="ts flex">
				<Badge variant="warning" size="sm">
					Outlet{p.outlet ? ` · ${p.outlet.estado}` : ''}
				</Badge>
			</div>
		{/if}

		<p class="ts type-label-12 color-subtle">{marcaYModelo(p)}</p>
		<h3 class="ts type-copy-14 hl-dos-lineas">{p.titulo}</h3>

		<!-- En grande, lo más barato: por transferencia. Debajo, el de Mercado Pago y, en oferta, el
		     de siempre tachado (que también es el de Mercado Pago). -->
		<div class="ts flex flex-col">
			{#if oferta}
				<VisuallyHidden>Oferta, {oferta} % menos.</VisuallyHidden>
			{/if}
			<span class="ts type-heading-20">
				{formatPrecio(catalogo.porTransferencia(p.precio))}
			</span>
			{#if catalogo.hayTransferencia}
				<span class="ts type-label-12 color-success-900">con transferencia</span>
				<!-- Si no entra en un renglón, se parte entre el precio y el medio, nunca en el medio. -->
				<span class="ts flex flex-wrap items-baseline gap-x-4 pt-4">
					<span class="ts type-label-14-strong">{formatPrecio(p.precio)}</span>
					<span class="ts type-label-12">con Mercado Pago</span>
				</span>
			{/if}
			{#if oferta && p.precioNormal}
				<span class="ts type-label-12 color-subtle">
					antes <s>{formatPrecio(p.precioNormal)}</s>
				</span>
			{/if}
			{#if catalogo.maxCuotas}
				<span class="ts type-label-12 color-subtle">
					Hasta {catalogo.maxCuotas.cuotas} cuotas fijas
				</span>
			{/if}
			{#if p.precioMl && p.precioMl > p.precio}
				<!-- En el celular, con oferta, alcanza con un tachado: el otro está en la ficha. -->
				<span class={['ts type-label-12 color-subtle', oferta && 'max-md:hidden']}>
					En Mercado Libre <s>{formatPrecio(p.precioMl)}</s>
				</span>
			{/if}
		</div>

		{#if oferta && p.oferta}
			<OfertaReloj hasta={p.oferta.hasta} />
		{/if}

		{#if catalogo.envioGratisDesde > 0 && p.precio >= catalogo.envioGratisDesde}
			<p class="ts flex items-center gap-quarter type-label-12 color-success-900">
				<Icon name="truck" size={14} /> Envío gratis
			</p>
		{:else if p.stock <= 5 && !p.outlet}
			<p class="ts type-label-12 color-warning-900">
				{p.stock === 1 ? 'Última unidad' : `Últimas ${p.stock} unidades`}
			</p>
		{/if}
		{#if primerNivel}
			<div class="ts flex">
				<Badge variant="info" size="sm">Mayorista {primerNivel.desde}+ u.</Badge>
			</div>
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
		position: relative;
		display: block;
		aspect-ratio: 1;
		border-radius: var(--ts-radius-lg);
		overflow: hidden;
	}
	.hl-marco {
		position: relative;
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
	/* Los puntos (o el «1 / 5» si no entran) del DS, sobre el borde de abajo de la foto. */
	:global(.hl-tarjeta .carousel-dots:not([hidden])),
	:global(.hl-tarjeta .carousel-counter:not([hidden])) {
		position: absolute;
		left: 50%;
		bottom: 4px;
		z-index: 5;
		transform: translateX(-50%);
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
</style>
