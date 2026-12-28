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
		CardMedia,
		Carousel,
		CarouselSlide,
		EmptyState,
		Grid,
		Icon
	} from '@taishods/ui';
	import { page } from '$app/state';
	import { leerApariencia } from '$lib/apariencia';
	import PrecargaImagen from '$lib/components/PrecargaImagen.svelte';
	import ProductoCardDiferida from '$lib/components/ProductoCardDiferida.svelte';
	import { catalogo, productosTexto } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import { conMouse, movimientoReducido } from '$lib/movimiento.svelte';
	import { leerSlugs } from '$lib/busqueda';
	import { formatPrecio, pctOferta } from '$lib/precio';
	import { vistos } from '$lib/vistos.svelte';
	import { slidesPara, type SlidePortada } from '$lib/portada';
	import { MediaQuery } from 'svelte/reactivity';

	let { data } = $props();
	// Los productos de las tiras los trae el servidor, ya elegidos: se suman a lo que el navegador
	// conoce antes de dibujar nada, y de nuevo si cambian.
	// svelte-ignore state_referenced_locally
	catalogo.sumar(data.productos);
	$effect.pre(() => catalogo.sumar(data.productos));
	// Un carrusel por tamaño de pantalla: así cada uno cuenta (en sus puntos) sólo los suyos.
	let slidesCelular = $derived(slidesPara(data.slides, 'celular'));
	let slidesEscritorio = $derived(slidesPara(data.slides, 'escritorio'));
	// Los dos carruseles están en la página (se esconden por CSS): el video se monta sólo en el que
	// se ve, para que el celular no baje el de escritorio. Antes de cargar, se supone escritorio.
	const pantallaAncha = new MediaQuery('(min-width: 768px)', true);
	const seVe = (pantalla: 'escritorio' | 'celular') =>
		(pantalla === 'escritorio') === pantallaAncha.current;
	// La imagen del primer slide de cada carrusel es lo más grande que se ve al entrar: se pide
	// primero, cada una sólo en su tamaño de pantalla. De un video, la imagen que se ve mientras carga.
	const imagenDe = (s: SlidePortada | undefined, pantalla: 'escritorio' | 'celular') =>
		!s || s.tipo === 'texto'
			? null
			: s.tipo === 'video'
				? s.poster
				: pantalla === 'celular'
					? s.imagenCelular || s.imagen
					: s.imagen;
	// La imagen del celular en dos tamaños, cuando HL ya hizo la chica: el navegador elige según
	// el ancho y la densidad de la pantalla. `TAMANO`: lo que ocupa el slide en el celular.
	const TAMANO_CELULAR = 'calc(100vw - 56px)';
	const tamanosDe = (s: SlidePortada | undefined, pantalla: 'escritorio' | 'celular') =>
		s && pantalla === 'celular' && s.tipo === 'imagen' && s.imagenCelular && s.imagenCelularChica
			? `${s.imagenCelularChica} 640w, ${s.imagenCelular} 1080w`
			: undefined;
	const PUNTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
	// Las imágenes de los slides que no se ven al entrar se piden recién cuando la página terminó
	// de cargar: con `loading="lazy"` solo, el navegador las bajaba igual (están al lado de la
	// primera) y le sacaban ancho de banda a la que sí se ve. Faltan 6 s para que el carrusel gire.
	let restoDeSlides = $state(false);
	$effect(() => {
		const pedir = () => (restoDeSlides = true);
		if (document.readyState === 'complete') pedir();
		else addEventListener('load', pedir, { once: true });
		return () => removeEventListener('load', pedir);
	});
	// Donde no hay slides se ve el bloque fijo de siempre.
	let claseBloqueFijo = $derived(
		slidesCelular.length
			? slidesEscritorio.length
				? null
				: 'max-md:hidden'
			: slidesEscritorio.length
				? 'md:hidden'
				: ''
	);

	// Ambilight (portada y categorías) y carrusel de las categorías: los decide HL (Tienda Online → Apariencia).
	let apariencia = $derived(leerApariencia(page.data.apariencia));
	// El generador de CSS del DS sólo trae el resplandor del Carousel si encuentra el nombre del
	// atributo entre comillas (no reconoce la prop; PROBLEMAS-TAISHODS.md #49 de HL): 'data-ts-carousel-ambilight'
	let carruselCategorias = $derived(apariencia.carruseles.categorias);

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout, truck, store, landmark, credit-card, layers

	// Las tiras las arma el servidor (`tirasDeInicio`): las ofertas que terminan antes primero,
	// lo más nuevo, lo que tiene precio por cantidad y el outlet. Acá sólo se dibujan; una oferta
	// que terminó con la página abierta sale sola de su tira.
	const deLaTira = (slugs: string[] | undefined) =>
		catalogo.deSlugs(slugs).filter((p) => p.stock > 0);
	let ofertas = $derived(deLaTira(data.tiras?.ofertas).filter((p) => pctOferta(p)));
	let nuevos = $derived(deLaTira(data.tiras?.nuevos));
	let mayoristas = $derived(deLaTira(data.tiras?.mayoristas));
	let outlet = $derived(deLaTira(data.tiras?.outlet));

	// Vistos: se leen recién en el navegador, que es el único que sabe cuáles son, y sus productos
	// se le piden al servidor; los que ya no se venden no se muestran.
	$effect(() => vistos.cargar());
	$effect(() => {
		const slugs = leerSlugs(vistos.slugs.join(','));
		if (!slugs.length) return;
		let vigente = true;
		fetch(`/api/productos?slugs=${slugs.map(encodeURIComponent).join(',')}`)
			.then((r) => (r.ok ? r.json() : null))
			.then((r) => vigente && catalogo.sumar(r?.productos))
			// Sin respuesta, la sección no aparece: no es algo que haya que avisar.
			.catch(() => {});
		return () => {
			vigente = false;
		};
	});
	let vistosLista = $derived(deLaTira(vistos.slugs).slice(0, 4));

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
		if (catalogo.hayTransferencia)
			b.push({
				icono: 'landmark',
				titulo: `${pct(catalogo.pagoMpPct)} % menos con transferencia`,
				detalle: 'Que pagando con Mercado Pago'
			});
		if (catalogo.maxCuotas)
			b.push({
				icono: 'credit-card',
				titulo: `Hasta ${catalogo.maxCuotas.cuotas} cuotas fijas`,
				detalle: 'Con tarjeta de crédito, por Mercado Pago'
			});
		if (data.hayMayoristas)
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

{#snippet beneficiosGrid(ancho = false)}
	<Grid
		cols={ancho ? { base: 2, lg: Math.min(beneficios.length, 4) } : 2}
		bordered
		class="radius-xl bg-background-100"
	>
		{#each beneficios as b, i (b.titulo)}
			<Grid.Cell
				solid={false}
				colSpan={!ancho && beneficios.length % 2 === 1 && i === beneficios.length - 1
					? 2
					: undefined}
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
{/snippet}

<PrecargaImagen
	src={imagenDe(slidesCelular[0], 'celular')}
	media="(max-width: 767.98px)"
	srcset={tamanosDe(slidesCelular[0], 'celular')}
	sizes={TAMANO_CELULAR}
/>
<PrecargaImagen src={imagenDe(slidesEscritorio[0], 'escritorio')} media="(min-width: 768px)" />

{#snippet slide(s: SlidePortada, pantalla: 'escritorio' | 'celular', i: number)}
	{@const imagen = pantalla === 'celular' ? s.imagenCelular || s.imagen : s.imagen}
	<!-- La primera carga ya; las demás, cuando la página terminó de cargar (ver `restoDeSlides`):
	     ahí se piden de una, para que estén cuando el carrusel gire. Sin marco propio (borde,
	     esquinas ni recorte): la contención es la del Carousel. -->
	{@const carga = i === 0 || restoDeSlides ? 'eager' : 'lazy'}
	{@const tamanos = i === 0 || restoDeSlides ? tamanosDe(s, pantalla) : undefined}
	<div class={['ts relative', pantalla === 'celular' ? 'aspect-square' : 'hl-portada-ancha']}>
		{#if s.tipo === 'texto'}
			<div
				class="ts absolute inset-0 radius-xl bg-linear-to-b from-brand-100 to-background-100"
			></div>
		{:else if s.tipo === 'video' && !movimientoReducido.current && seVe(pantalla)}
			<video
				src={s.video}
				poster={s.poster ?? undefined}
				crossorigin={apariencia.ambilight.portada ? 'anonymous' : undefined}
				autoplay
				muted
				loop
				playsinline
				preload={i === 0 ? 'auto' : 'metadata'}
				aria-label={s.titulo || undefined}
				class="ts absolute inset-0 w-full h-full object-cover"
			></video>
		{:else if s.tipo === 'video' ? s.poster : imagen}
			<!-- Los dos carruseles están en la página y uno queda escondido: en la otra pantalla esta
			     imagen es un punto transparente, para no bajar la que no se ve. -->
			<picture>
				<source
					media={pantalla === 'celular' ? '(min-width: 768px)' : '(max-width: 767.98px)'}
					srcset={PUNTO}
				/>
				<!-- `width` y `height`: sólo la proporción, para que el navegador le guarde el lugar. -->
				<img
					src={i === 0 || restoDeSlides ? (s.tipo === 'video' ? s.poster : imagen) : PUNTO}
					srcset={tamanos}
					sizes={tamanos ? TAMANO_CELULAR : undefined}
					alt={s.titulo}
					width={pantalla === 'celular' ? 1024 : 1536}
					height={pantalla === 'celular' ? 1024 : 512}
					loading={carga}
					decoding={i === 0 ? undefined : 'async'}
					fetchpriority={i === 0 ? 'high' : undefined}
					class="ts absolute inset-0 w-full h-full object-cover"
				/>
			</picture>
		{/if}
		{#if s.titulo || s.bajada || (s.boton && s.enlace)}
			<div
				class={[
					'ts absolute inset-0 flex flex-col justify-end gap-half p-base lg:p-section radius-xl hl-textos',
					s.tipo !== 'texto' && 'hl-velo'
				]}
			>
				{#if s.titulo}
					<p
						class={[
							'ts type-heading-24 md:type-heading-40 line-clamp-2',
							s.tipo !== 'texto' && 'hl-claro'
						]}
					>
						{s.titulo}
					</p>
				{/if}
				{#if s.bajada}
					<p
						class={['ts type-copy-16 max-md:hidden line-clamp-2', s.tipo !== 'texto' && 'hl-claro']}
					>
						{s.bajada}
					</p>
				{/if}
				{#if s.boton && s.enlace}
					<div class="ts flex">
						<Button variant="primary" size="lg" href={s.enlace}>
							{s.boton}
						</Button>
					</div>
				{/if}
			</div>
		{/if}
		{#if s.enlace && !s.boton}
			<!-- Sin botón, el slide entero lleva al destino. -->
			<a href={s.enlace} class="ts absolute inset-0" aria-label={s.titulo || 'Ver más'}></a>
		{/if}
	</div>
{/snippet}

<!-- El ambilight sigue también al video: por eso «live», que pide el video con CORS (crossorigin).
     Sólo en el carrusel que se ve: el otro está escondido por CSS. -->
{#snippet portada(lista: SlidePortada[], pantalla: 'escritorio' | 'celular')}
	<Carousel
		label="Novedades y promociones"
		autoplay={lista.length > 1 ? 6000 : 0}
		loop={lista.length > 1}
		showIndicators={lista.length > 1}
		ambilight={apariencia.ambilight.portada && seVe(pantalla) ? 'live' : false}
		class={lista.length > 1 ? 'hl-sin-salto hl-sin-salto-puntos' : ''}
	>
		{#each lista as s, i (s.id)}
			<CarouselSlide label={s.titulo || `Slide ${i + 1}`}>
				{@render slide(s, pantalla, i)}
			</CarouselSlide>
		{/each}
	</Carousel>
	{#if catalogo.total > 0}
		{@render beneficiosGrid(true)}
	{/if}
{/snippet}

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

{#snippet tira(
	id: string,
	titulo: string,
	bajada: string,
	href: string,
	lista: Producto[],
	primera = false
)}
	{#if lista.length > 0}
		<section class="ts flex flex-col gap-base" aria-labelledby={id}>
			{@render encabezado(id, titulo, bajada, href)}
			<CardGrid columns={{ base: 2, md: 4 }}>
				{#each lista as p, i (p.slug)}
					<!-- En el celular, cuatro por sección: el resto está a un «Ver todo». -->
					<div class={['ts h-full', i >= 4 && 'max-md:hidden']}>
						<!-- La primera tira se dibuja de entrada; las de abajo, al acercarse. -->
						<ProductoCardDiferida producto={p} inmediata={primera} />
					</div>
				{/each}
			</CardGrid>
			<!-- En el celular «Ver todo» va al pie, a todo el ancho: arriba no entra junto al título. -->
			<Button variant="secondary" size="lg" {href} class="w-full md:hidden">Ver todo</Button>
		</section>
	{/if}
{/snippet}

<div class="ts flex flex-col gap-section md:gap-double">
	{#if claseBloqueFijo !== null}
		<div class={['ts', claseBloqueFijo]}>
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
						{#if catalogo.total > 0}
							<p class="ts type-copy-16 color-subtle max-md:hidden">
								Marcas reconocidas, precio que baja por cantidad y garantía oficial con factura en
								cada compra.
							</p>
							<div class="ts flex flex-wrap gap-half">
								<Button variant="primary" size="lg" href="/buscar">Ver catálogo</Button>
								{#if catalogo.hayOfertas}
									<Button variant="secondary" size="lg" href="/buscar?ofertas=1">
										Ver ofertas
									</Button>
								{/if}
							</div>
						{/if}
					</div>
					{#if catalogo.total > 0}
						<!-- Son texto: no se tocan ni llevan a ningún lado. -->
						{@render beneficiosGrid()}
					{/if}
				</Grid>
			</section>
		</div>
	{/if}
	{#if slidesCelular.length || slidesEscritorio.length}
		<!-- Un solo título de la página, donde se ve el carrusel (el bloque fijo trae el suyo). -->
		<h1
			class={[
				'ts sr-only',
				!slidesCelular.length && 'max-md:hidden',
				!slidesEscritorio.length && 'md:hidden'
			]}
		>
			Herramientas Litoral · Tienda oficial
		</h1>
	{/if}
	{#if slidesCelular.length}
		<div class="ts flex flex-col gap-base md:hidden">
			{@render portada(slidesCelular, 'celular')}
		</div>
	{/if}
	{#if slidesEscritorio.length}
		<div class="ts flex flex-col gap-base max-md:hidden">
			{@render portada(slidesEscritorio, 'escritorio')}
		</div>
	{/if}

	{#if catalogo.total === 0}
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
			ofertas,
			true
		)}

		{#if catalogo.categoriasVisibles.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby="t-categorias">
				{@render encabezado('t-categorias', 'Categorías', 'Elegí por tipo de herramienta.')}
				<!-- Se desliza de costado (con el dedo, las flechas o el teclado); el ancho fijo de cada
				     tarjeta deja asomar la siguiente. -->
				<Carousel
					label="Categorías"
					showIndicators={carruselCategorias.indicador === 'puntos'}
					loop={carruselCategorias.vuelta}
					autoplay={carruselCategorias.pasa_solo * 1000}
					class={catalogo.categoriasVisibles.length > 0
						? carruselCategorias.indicador === 'puntos'
							? 'hl-sin-salto hl-sin-salto-puntos'
							: 'hl-sin-salto'
						: ''}
				>
					{#each catalogo.categoriasVisibles as c (c.slug)}
						{@const foto = catalogo.fotoDeCategoria.get(c.slug)}
						<CarouselSlide label={c.nombre} class="w-160 sm:w-192">
							<Card
								href={`/buscar?cat=${c.slug}`}
								glow={conMouse.current && !movimientoReducido.current}
								padding="xs"
								class="h-full"
							>
								<div class="ts flex flex-col gap-half">
									{#if foto && apariencia.ambilight.tarjetas_categoria && conMouse.current}
										<CardMedia
											src={foto}
											alt=""
											aspect="1/1"
											ambilight
											class="hl-media-categoria"
										/>
									{:else}
										<AspectRatio ratio={1} class="radius-lg overflow-hidden bg-white">
											{#if foto}
												<img src={foto} alt="" loading="lazy" class="hl-foto-categoria" />
											{:else}
												<div class="ts flex items-center justify-center h-full color-subtle">
													<Icon name={c.icono} size={32} />
												</div>
											{/if}
										</AspectRatio>
									{/if}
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
						<Card
							href="/categorias"
							glow={conMouse.current && !movimientoReducido.current}
							padding="xs"
							class="h-full"
						>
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
						<ProductoCardDiferida producto={p} />
					{/each}
				</CardGrid>
			</section>
		{/if}
	{/if}
</div>

<style>
	/* La portada en escritorio: una franja ancha (3 a 1), no 16:9, que ocuparía toda la pantalla. */
	.hl-portada-ancha {
		aspect-ratio: 3 / 1;
	}
	/* El degradé que deja leer el texto sobre una foto: el DS no tiene opacidades intermedias. */
	.hl-velo {
		background: linear-gradient(to top, rgb(0 0 0 / 0.6), transparent 75%);
	}
	/* El ambilight copia el slide entero: sin el degradé ni los textos, el color sale sólo de la
	   imagen (como en la documentación del DS). */
	:global([data-carousel-ambilight-copy]) .hl-textos {
		display: none;
	}
	.hl-claro {
		color: #fff;
	}
	/* La foto de la categoría se ve entera, sobre blanco: son fotos de producto. */
	.hl-foto-categoria {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	/* Con ambilight, la foto nítida (la última del CardMedia) también entera, sobre blanco. */
	:global(.hl-media-categoria) {
		background: #fff;
	}
	:global(.hl-media-categoria img:last-of-type) {
		object-fit: contain;
	}
</style>
