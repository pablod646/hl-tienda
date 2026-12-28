<script lang="ts">
	import OfertaReloj from '$lib/components/OfertaReloj.svelte';
	// Ficha de producto: todo lo que decide la compra entra sin bajar — fotos, precio, cuotas,
	// stock, envío a su código postal y el botón. Lo demás va abajo.
	import { page } from '$app/state';
	import {
		Badge,
		Breadcrumbs,
		Button,
		Card,
		CardGrid,
		EmptyState,
		Icon,
		Link,
		Note,
		NumberInput,
		Radio,
		RadioGroup
	} from '@taishods/ui';
	import Galeria from '$lib/components/Galeria.svelte';
	import PrecargaImagen from '$lib/components/PrecargaImagen.svelte';
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo, imagenes, imagenesGrandes } from '$lib/catalogo.svelte';
	import CalcularEnvio from '$lib/components/CalcularEnvio.svelte';
	import Compartir from '$lib/components/Compartir.svelte';
	import Favorito from '$lib/components/Favorito.svelte';
	import AvisoStock from '$lib/components/AvisoStock.svelte';
	import { avisos } from '$lib/avisos.svelte';
	import { vistos } from '$lib/vistos.svelte';

	import {
		ahorroDeNivel,
		formatPrecio,
		pctOferta,
		precioEnNivel,
		nivelesQueBajan,
		precioUnitario,
		proximoNivel,
		sinImpuestos,
		totalEnCuotas
	} from '$lib/precio';
	import { skuPublico } from '$lib/sku';
	import { jsonLd, origenDe, rutaCategoria, rutaMarca } from '$lib/sitio';
	import {
		bajadaDe,
		datosDeProducto,
		DIAS_DE_CAMBIO,
		nombraGarantia,
		textoGarantia,
		textoPocoStock
	} from '$lib/ficha';

	let { data } = $props();
	// El servidor manda este producto completo y sus relacionados: se suman a lo que el navegador
	// conoce antes de dibujar nada, y de nuevo si cambian. Se lee de `catalogo` para que el precio
	// vuelva solo al normal cuando termina la oferta.
	const traidos = () => [...(data.producto ? [data.producto] : []), ...(data.relacionados ?? [])];
	// svelte-ignore state_referenced_locally
	catalogo.sumar(traidos());
	$effect.pre(() => catalogo.sumar(traidos()));

	let p = $derived(catalogo.porSlug(page.params.slug ?? ''));

	let cantidad = $state(1);
	// Otra ficha: se vuelve a una unidad.
	$effect(() => {
		void p?.slug;
		cantidad = 1;
	});
	// Para «Vistos recientemente» del inicio (queda en este navegador).
	$effect(() => {
		if (p && p.stock > 0) vistos.anotar(p.slug);
		// Volvió a tener stock: el aviso que recordaba este navegador ya se cumplió.
		if (p && p.stock > 0) avisos.olvidar(p.slug);
	});

	let oferta = $derived(p ? pctOferta(p) : null);
	let unitario = $derived(p ? precioUnitario(p, cantidad) : 0);
	// La opción de más cuotas, con su total (el recargo lo calcula HL con lo que cobra Mercado Pago).
	let enCuotas = $derived(
		catalogo.maxCuotas
			? {
					cuotas: catalogo.maxCuotas.cuotas,
					total: totalEnCuotas(unitario, catalogo.pagoMpPct, catalogo.maxCuotas.costo_pct)
				}
			: null
	);
	let total = $derived(unitario * cantidad);
	let niveles = $derived(p ? nivelesQueBajan(p) : []);
	let proximo = $derived(p ? proximoNivel(p, cantidad) : null);
	let nivelActivo = $derived(niveles.filter((n) => cantidad >= n.desde).at(-1));
	let gratis = $derived(catalogo.envioGratisDesde > 0 && total >= catalogo.envioGratisDesde);
	// Los elige el servidor: otros de la misma categoría que se estén vendiendo.
	let relacionados = $derived(
		p
			? catalogo
					.deSlugs(data.relacionados?.map((r) => r.slug))
					.filter((x) => x.stock > 0 && x.slug !== p.slug)
			: []
	);
	// ─── Para compartir y para Google ───
	let origen = $derived(origenDe(page.url));
	let direccion = $derived(origen + page.url.pathname);
	let bajada = $derived(
		p ? (p.resumen || p.descripcion[0] || p.titulo).replace(/\s+/g, ' ').slice(0, 200) : ''
	);
	// La foto tiene que ser una dirección completa: una relativa no la levanta ninguna red.
	let fotoCompartir = $derived(p ? new URL(imagenes(p)[0], page.url.origin).href : '');
	// Para la vigencia del precio alcanza con el día: no hace falta el reloj que late.
	const HOY = Date.now();
	// Marca y modelo tienen su renglón: si la ficha los repite, no se muestran dos veces.
	let specs = $derived(
		(p?.specs ?? []).filter(([k]) => !/^(marca|modelo)$/i.test((k ?? '').trim()))
	);
	let garantia = $derived(p?.outlet ? p.outlet.garantia : p?.garantia);
	// Lo que se lee debajo del título: el resumen, sin el título repetido adelante.
	let bajadaVisible = $derived(p ? bajadaDe(p.resumen, p.titulo) : '');
	let nombreCategoria = $derived.by(() => {
		if (!p) return undefined;
		const madre = catalogo.categoria(p.categoria)?.nombre;
		const hija = p.sub ? catalogo.sub(p.categoria, p.sub)?.nombre : undefined;
		return [madre, hija].filter(Boolean).join(' > ') || undefined;
	});
	let datosProducto = $derived(
		p
			? jsonLd(
					datosDeProducto(p, {
						direccion,
						fotos: imagenes(p).map((f) => new URL(f, page.url.origin).href),
						bajada,
						categoria: nombreCategoria,
						// La misma condición que la etiqueta «Envío gratis» de la tarjeta.
						envioGratis: catalogo.envioGratisDesde > 0 && p.precio >= catalogo.envioGratisDesde,
						ahora: HOY
					})
				)
			: ''
	);
	// Las migas, para que Google las muestre en el resultado en lugar de la dirección.
	let datosMigas = $derived.by(() => {
		if (!p) return '';
		const madre = catalogo.categoria(p.categoria);
		const hija = p.sub ? catalogo.sub(p.categoria, p.sub) : undefined;
		const pasos = [
			{ name: 'Inicio', item: origen + '/' },
			...(madre ? [{ name: madre.nombre, item: origen + rutaCategoria(p.categoria) }] : []),
			...(hija ? [{ name: hija.nombre, item: origen + rutaCategoria(p.categoria, p.sub) }] : []),
			{ name: p.titulo, item: direccion }
		];
		return jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: pasos.map((x, i) => ({ '@type': 'ListItem', position: i + 1, ...x }))
		});
	});
	let enCarrito = $derived(p ? carrito.cantidadDe(p.slug) : 0);
	let disponible = $derived(p ? Math.max(0, p.stock - enCarrito) : 0);

	// Barra fija con el precio y el botón de compra: sobra mientras los botones de la ficha están a
	// la vista. En el celular está desde el principio; en la computadora aparece recién cuando los
	// botones quedaron ARRIBA (`pasados`), porque al abrir la página ya se ven o están muy cerca.
	let botones = $state<HTMLElement | null>(null);
	let botonesALaVista = $state(true);
	let pasados = $state(false);
	$effect(() => {
		if (!botones || typeof IntersectionObserver === 'undefined') return;
		const vista = new IntersectionObserver(([e]) => (botonesALaVista = e.isIntersecting));
		// Con el margen de arriba enorme «se cruza» también si ya pasó: así no se pierde el cambio
		// aunque se salte de una punta a la otra de la página.
		const paso = new IntersectionObserver(([e]) => (pasados = e.isIntersecting), {
			rootMargin: '100000px 0px 0px 0px'
		});
		vista.observe(botones);
		paso.observe(botones);
		return () => {
			vista.disconnect();
			paso.disconnect();
		};
	});
	// Las especificaciones acompañan al bajar por una descripción larga, sólo si entran enteras
	// entre el encabezado (132 px) y la barra de compra.
	let altoVentana = $state(0);
	let altoTecnica = $state(0);
	let acompana = $derived(altoTecnica > 0 && altoTecnica + 132 + 88 <= altoVentana);

	// El precio que se destaca es el más barato: con transferencia. Con Mercado Pago se paga el del
	// catálogo (`unitario`), que va debajo, a la vista. Si no se ofrece, es uno solo.
	let hayTransferencia = $derived(catalogo.hayTransferencia);
	const porTransferencia = (monto: number) => catalogo.porTransferencia(monto);
	let mejorPrecio = $derived(porTransferencia(unitario));
	// Obligatorio por ley, en letra más chica: el neto del precio que se destaca.
	let neto = $derived(p ? sinImpuestos(mejorPrecio, p.iva) : null);

	function agregar(irAPagar = false) {
		if (!p) return;
		carrito.agregar(p.slug, cantidad);
		if (irAPagar) location.href = '/pago';
		// El panel del carrito es la confirmación: no hace falta además un aviso.
		else carrito.abierto = true;
	}
</script>

<!-- La foto grande de la galería es lo primero que se ve. -->
<PrecargaImagen src={p ? imagenesGrandes(p)[0] : null} />

<svelte:window bind:innerHeight={altoVentana} />

<svelte:head>
	<title>{p ? `${p.titulo} — Herramientas Litoral` : 'Producto no encontrado'}</title>
	{#if p}
		<!-- Lo que muestran WhatsApp, Facebook y demás al compartir el enlace: título, bajada,
		     precio y la primera foto (Open Graph). Sale ya armado desde el servidor. -->
		<meta name="description" content={bajada} />
		<link rel="canonical" href={direccion} />
		<meta property="og:type" content="product" />
		<meta property="og:title" content={p.titulo} />
		<meta property="og:description" content={bajada} />
		<meta property="og:url" content={direccion} />
		<meta property="og:image" content={fotoCompartir} />
		<meta property="og:image:alt" content={p.titulo} />
		<meta property="product:price:amount" content={String(p.precio)} />
		<meta property="product:price:currency" content="ARS" />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={p.titulo} />
		<meta name="twitter:description" content={bajada} />
		<meta name="twitter:image" content={fotoCompartir} />
		<!-- Para Google: el producto con su precio y si hay stock. -->
		{@html datosProducto}
		{@html datosMigas}
	{/if}
</svelte:head>

<!-- El precio de siempre, sin la oferta: se compara con el de Mercado Pago, que es el mismo medio. -->
{#snippet antes()}
	{#if oferta && p?.precioNormal && p.oferta}
		<span class="ts type-copy-14 color-subtle">antes <s>{formatPrecio(p.precioNormal)}</s></span>
	{/if}
{/snippet}

{#if !p}
	<EmptyState
		icon="package-x"
		title="No encontramos ese producto"
		description="Puede que ya no esté publicado."
	>
		{#snippet actions()}<Button href="/buscar">Ver el catálogo</Button>{/snippet}
	</EmptyState>
{:else}
	<div class="ts flex flex-col gap-section">
		<Breadcrumbs
			items={[
				{ label: 'Inicio', href: '/' },
				{
					label: catalogo.categoria(p.categoria)?.nombre ?? 'Productos',
					href: `/buscar?cat=${p.categoria}`
				},
				...(p.sub
					? [
							{
								label: catalogo.sub(p.categoria, p.sub)?.nombre ?? p.sub,
								href: `/buscar?cat=${p.categoria}&sub=${p.sub}`
							}
						]
					: []),
				...(p.marca ? [{ label: p.marca, href: rutaMarca(p.marca) || undefined }] : []),
				{ label: skuPublico(p.sku), active: true }
			]}
		/>

		<div class="hl-ficha">
			<Galeria
				fotos={imagenesGrandes(p)}
				videos={p.videos ?? []}
				alt={p.titulo}
				ajustes={p.ajustes ?? {}}
			/>

			<div class="ts flex flex-col gap-base min-w-0 hl-compra">
				<div class="ts flex flex-col gap-half">
					<!-- Las acciones de la publicación quedan quietas a la derecha: lo de la izquierda
					     envuelve en su propio espacio. Están siempre, también sin stock. -->
					<div class="ts flex items-center gap-half">
						<div class="ts flex flex-wrap items-center gap-quarter flex-1 min-w-0">
							{#if p.outlet}
								<Badge variant="warning">Outlet · {p.outlet.estado}</Badge>
							{:else if p.liquidacion}
								<Badge variant="warning">Outlet</Badge>
							{/if}
							{#if oferta}<Badge variant="danger" fill="solid">Oferta −{oferta} %</Badge>{/if}
							<span class="ts type-label-12 color-subtle">
								{p.marca ? p.marca + ' · ' : ''}Modelo {skuPublico(p.sku)}
								{#if p.vendidos > 0}· {p.vendidos} vendidos{/if}
							</span>
						</div>
						<div class="ts flex flex-shrink-0 gap-quarter print:hidden">
							{#if data.favoritos}<Favorito slug={p.slug} titulo={p.titulo} />{/if}
							<Compartir titulo={p.titulo} {direccion} />
						</div>
					</div>
					<h1 class="hl-titulo">{p.titulo}</h1>
					{#if bajadaVisible}
						<p class="ts type-copy-16 color-subtle">{bajadaVisible}</p>
					{/if}
				</div>

				{#if p.stock <= 0}
					<Note variant="warning" title="Sin stock por ahora">
						No lo podemos vender en este momento.
						{#if relacionados.length > 0}
							<Link href="#t-rel">Ver parecidos</Link>
						{:else}
							<Link href={rutaCategoria(p.categoria)}>Ver otros de la categoría</Link>
						{/if}
					</Note>
				{/if}
				{#if p.outlet}
					<Note variant="warning">
						<strong>{p.outlet.estado}.</strong>
						{p.outlet.detalle} Es una unidad única: garantía de {p.outlet.garantia}.
					</Note>
				{/if}

				<div class="ts flex flex-col gap-quarter">
					{#if p.precioMl && p.precioMl > unitario}
						<p class="ts type-copy-14 color-subtle">
							En Mercado Libre <s>{formatPrecio(p.precioMl)}</s>
							{#if p.stock > 0}
								<span class="ts type-label-14 color-success-900">
									· Ahorrás {hayTransferencia ? 'hasta ' : ''}{formatPrecio(
										p.precioMl - mejorPrecio
									)}
								</span>
							{/if}
						</p>
					{/if}
					<div class="ts flex items-baseline flex-wrap gap-half">
						<span class="hl-precio">{formatPrecio(mejorPrecio)}</span>
						{#if hayTransferencia}
							<span class="ts type-label-16 color-success-900">con transferencia</span>
						{:else}
							{@render antes()}
						{/if}
					</div>
					{#if unitario < p.precio}
						<p class="ts type-label-14 color-success-900">
							c/u llevando {cantidad} · una sola, {formatPrecio(porTransferencia(p.precio))}
						</p>
					{/if}
					{#if hayTransferencia}
						<p class="ts flex items-baseline flex-wrap gap-quarter">
							<span class="ts type-heading-20">{formatPrecio(unitario)}</span>
							<span class="ts type-copy-14">con Mercado Pago</span>
							{@render antes()}
						</p>
					{/if}
					<p class="ts type-copy-14 color-subtle">
						{hayTransferencia ? 'Precios' : 'Precio'} con IVA incluido
					</p>
					{#if neto !== null}
						<p class="ts type-copy-12 color-subtle">
							Precio sin impuestos nacionales: {formatPrecio(neto)}
						</p>
					{/if}
					<!-- Cuánto le queda a la oferta: debajo del precio que se paga, sin partir los escalones. -->
					{#if oferta && p.oferta && p.stock > 0}
						<OfertaReloj hasta={p.oferta.hasta} variante="ficha" />
					{/if}
					{#if enCuotas}
						<p class="ts type-copy-14 color-subtle">
							Hasta {enCuotas.cuotas} cuotas fijas de {formatPrecio(
								enCuotas.total / enCuotas.cuotas
							)}
							con Mercado Pago (total {formatPrecio(enCuotas.total)}). El costo financiero lo cobra
							Mercado Pago.
						</p>
					{/if}
				</div>

				{#if niveles.length > 0}
					<Card variant="outline" padding="sm">
						<div class="ts flex flex-col gap-half">
							<p class="ts flex flex-wrap items-center gap-quarter type-label-14-strong">
								<Icon name="layers" size={16} /> Llevando más, pagás menos
								{#if hayTransferencia}
									<span class="ts type-copy-14 color-subtle">con transferencia</span>
								{/if}
							</p>
							<!-- El escalón se elige con el Radio en tarjeta del DS; elegir uno lleva la cantidad
							     a su mínimo, y cambiar la cantidad marca el escalón que le toca. -->
							<RadioGroup
								size="sm"
								orientation="horizontal"
								name="nivel"
								class="hl-niveles"
								bind:value={
									() => String(nivelActivo ? nivelActivo.desde : 1), (v) => (cantidad = Number(v))
								}
							>
								<Radio
									card
									value="1"
									label="1 unidad"
									description={`${formatPrecio(porTransferencia(p.precio))} c/u`}
								/>
								{#each niveles as n (n.desde)}
									<Radio
										card
										value={String(n.desde)}
										label={`Desde ${n.desde} u.`}
										description={`${formatPrecio(porTransferencia(precioEnNivel(p, n)))} c/u`}
										disabled={n.desde > disponible}
									>
										{#if ahorroDeNivel(p, n) > 0}
											<span class="ts type-label-12 color-success-900">
												−{ahorroDeNivel(p, n)} %
											</span>
										{/if}
									</Radio>
								{/each}
							</RadioGroup>
							{#if proximo && proximo.desde <= disponible && precioEnNivel(p, proximo) < unitario}
								<p class="ts type-copy-14 color-subtle">
									Sumá {proximo.desde - cantidad}
									{proximo.desde - cantidad === 1 ? 'unidad' : 'unidades'} más y cada una te queda en
									<strong>{formatPrecio(porTransferencia(precioEnNivel(p, proximo)))}</strong>.
								</p>
							{/if}
						</div>
					</Card>
				{/if}

				<div class="ts flex flex-col gap-half">
					{#if p.stock > 0 && disponible === 0}
						<Note variant="info">Ya tenés en el carrito todas las unidades disponibles.</Note>
						<Button variant="secondary" size="lg" onclick={() => (carrito.abierto = true)}>
							Ver carrito
						</Button>
					{:else if p.stock > 0}
						<div class="ts flex flex-wrap items-end gap-half">
							{#if !p.outlet}
								<div class="hl-cantidad">
									<NumberInput
										label="Cantidad"
										size="lg"
										bind:value={cantidad}
										min={1}
										max={disponible}
										onchange={(v) => (cantidad = Math.max(1, Math.min(disponible, v || 1)))}
									/>
								</div>
							{/if}
							<p class="ts type-copy-14 hl-stock" class:poco={disponible <= 5}>
								{#if p.outlet}
									Unidad única
								{:else if disponible <= 5}
									{textoPocoStock(disponible)}
								{:else}
									<Icon name="check" size={14} /> Stock disponible
								{/if}
							</p>
						</div>
						<!-- Siempre presente: así el lector de pantalla avisa cuando cambia la cantidad. -->
						<p class="ts type-copy-14" aria-live="polite">
							{#if cantidad > 1}
								<strong>{cantidad} unidades: {formatPrecio(porTransferencia(total))}</strong>
								{#if hayTransferencia}
									con transferencia · {formatPrecio(total)} con Mercado Pago
								{/if}
							{/if}
						</p>
						<div class="hl-botones" bind:this={botones}>
							<Button variant="primary" size="lg" onclick={() => agregar(true)}>
								Comprar ahora
							</Button>
							<Button variant="secondary" size="lg" onclick={() => agregar()}>
								{#snippet prefix()}<Icon name="shopping-cart" size={18} />{/snippet}
								Agregar al carrito
							</Button>
						</div>
					{:else if !p.outlet && data.avisos}
						<!-- Sin stock: en lugar de los botones de compra. Una unidad única no vuelve. -->
						<AvisoStock slug={p.slug} />
					{/if}
				</div>

				{#if p.stock > 0}<Card variant="outline" padding="sm">
						<div class="ts flex flex-col gap-half">
							<p class="ts flex items-center gap-quarter type-label-14-strong">
								<Icon name="truck" size={16} /> Envío y retiro
							</p>
							{#if catalogo.hayEnvios}
								{#if gratis}
									<p class="ts type-copy-14 color-success-900">Esta compra tiene envío gratis.</p>
								{:else}
									<div class="hl-cp">
										<CalcularEnvio items={[{ slug: p.slug, cantidad }]} label="Tu código postal" />
									</div>
								{/if}
							{/if}
							<p class="ts flex items-center gap-quarter type-copy-14">
								<Icon name="store" size={16} /> Retiro en el local: <strong>gratis</strong>
							</p>
						</div>
					</Card>{/if}

				<ul class="hl-confianza">
					<li>
						<Icon name="shield-check" size={16} />
						{textoGarantia(garantia, !!p.outlet)}
					</li>
					<li><Icon name="rotate-ccw" size={16} /> {DIAS_DE_CAMBIO} días para cambios</li>
					<li><Icon name="receipt-text" size={16} /> Factura A o B</li>
				</ul>
			</div>

			<!-- Descripción, ficha técnica y condiciones van SIEMPRE escritas en la página (no en
		     pestañas ni plegadas): lo que no está en el HTML, Google no lo lee, y es justo lo que
		     la gente busca («taladro 20 V 13 mm»). -->
			<div class="hl-texto">
				<section class="ts flex flex-col gap-half min-w-0" aria-labelledby="t-desc">
					<h2 id="t-desc" class="ts type-heading-24">Descripción</h2>
					{#if p.descripcionHtml}
						<!-- Viene limpia del servidor: sólo párrafos, listas, subtítulos, negrita y enlaces. -->
						<div class="hl-descripcion">{@html p.descripcionHtml}</div>
					{:else}
						<div class="ts flex flex-col gap-half hl-descripcion">
							{#each p.descripcion as parrafo, i (i)}
								<p class="ts type-copy-16">{parrafo}</p>
							{/each}
						</div>
					{/if}
				</section>

				<section class="ts flex flex-col gap-half min-w-0" aria-labelledby="t-envios">
					<h2 id="t-envios" class="ts type-heading-20">Envíos, cambios y garantía</h2>
					<ul class="hl-condiciones">
						<li>
							<Icon name="truck" size={16} />
							<span>
								{#if catalogo.hayEnvios}
									Despachamos a todo el país por correo, o lo retirás en el local sin costo.
								{:else}
									Lo retirás en el local sin costo.
								{/if}
								<a href="/ayuda/envios">Cómo son los envíos</a>
							</span>
						</li>
						<li>
							<Icon name="rotate-ccw" size={16} />
							<span>
								Tenés {DIAS_DE_CAMBIO} días para cambiarlo.
								<a href="/ayuda/cambios">Cambios y devoluciones</a>
							</span>
						</li>
						<li>
							<Icon name="shield-check" size={16} />
							<span>
								{textoGarantia(garantia, !!p.outlet)}{nombraGarantia(garantia)
									? '.'
									: ', desde la fecha de la factura.'}
								<a href="/ayuda/garantia">Cómo funciona la garantía</a>
							</span>
						</li>
					</ul>
				</section>
			</div>

			<section
				class="ts flex flex-col gap-half min-w-0 hl-tecnica"
				class:acompana
				aria-labelledby="t-specs"
				bind:offsetHeight={altoTecnica}
			>
				<h2 id="t-specs" class="ts type-heading-24">Especificaciones</h2>
				<dl class="hl-specs">
					{#if p.marca}
						<dt>Marca</dt>
						<dd>
							{#if rutaMarca(p.marca)}
								<a href={rutaMarca(p.marca)}>{p.marca}</a>
							{:else}
								{p.marca}
							{/if}
						</dd>
					{/if}
					<dt>Modelo</dt>
					<dd>{skuPublico(p.sku)}</dd>
					{#each specs as [k, v], i (i)}
						<dt>{k}</dt>
						<dd>{v}</dd>
					{/each}
					<dt>Peso del bulto</dt>
					<dd>{String(p.peso).replace('.', ',')} kg</dd>
				</dl>
			</section>
		</div>

		{#if relacionados.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby="t-rel">
				<h2 id="t-rel" class="ts type-heading-24">También te puede servir</h2>
				<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
					{#each relacionados as r (r.slug)}
						<ProductoCard producto={r} />
					{/each}
				</CardGrid>
			</section>
		{/if}
	</div>

	<!-- El precio y la compra, siempre al alcance (ver `pasados`). -->
	{#if disponible > 0 && !botonesALaVista}
		<div class="hl-fija" class:pasados>
			<div class="hl-fija-dentro">
				<p class="ts type-label-14-strong truncate flex-1 min-w-0 max-md:hidden">{p.titulo}</p>
				<div class="ts flex flex-col min-w-0">
					<span class="ts type-heading-16">{formatPrecio(porTransferencia(total))}</span>
					<span class="ts type-label-12 color-subtle">
						{cantidad > 1 ? `${cantidad} u. ` : ''}{hayTransferencia
							? 'con transferencia'
							: cantidad === 1
								? '1 unidad'
								: ''}
					</span>
				</div>
				{#if hayTransferencia}
					<div class="ts flex flex-col max-md:hidden">
						<span class="ts type-heading-16">{formatPrecio(total)}</span>
						<span class="ts type-label-12 color-subtle">con Mercado Pago</span>
					</div>
				{/if}
				<Button variant="primary" size="lg" onclick={() => agregar()}>Agregar al carrito</Button>
			</div>
		</div>
	{/if}
{/if}

<style>
	/* El contenido lo escribe HL con formato: no lleva clases. El reset del DS deja las listas
	   sin viñeta y los títulos sin peso, así que acá se les devuelve. */
	.hl-descripcion {
		/* Unos 75 caracteres por renglón. */
		max-width: 36rem;
		font-size: 16px;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.hl-descripcion :global(* + *) {
		margin-top: var(--ts-space-half);
	}
	.hl-descripcion :global(li + li),
	.hl-descripcion :global(li > *) {
		margin-top: 0;
	}
	.hl-descripcion :global(h3) {
		font-size: 18px;
		font-weight: 600;
		margin-top: var(--ts-space-base);
	}
	.hl-descripcion :global(ul) {
		list-style: disc;
		padding-left: 1.4em;
	}
	.hl-descripcion :global(ol) {
		list-style: decimal;
		padding-left: 1.4em;
	}
	.hl-descripcion :global(a) {
		text-decoration: underline;
	}
	.hl-ficha {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		column-gap: var(--ts-space-double);
		align-items: start;
		/* Cada columna baja por su cuenta: la descripción sigue pegada a las fotos y la ficha técnica
		   a la compra. La última fila absorbe lo que una columna tenga de más. */
		grid-template-rows: auto auto auto 1fr;
	}
	.hl-compra {
		grid-column: 2;
		grid-row: 1 / span 2;
	}
	.hl-texto {
		grid-column: 1;
		grid-row: 2 / span 3;
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-section);
		min-width: 0;
	}
	.hl-tecnica {
		grid-column: 2;
		grid-row: 3 / span 2;
	}
	.hl-tecnica.acompana {
		position: sticky;
		top: 132px;
	}
	.hl-texto,
	.hl-tecnica {
		margin-top: var(--ts-space-section);
	}
	.hl-titulo {
		margin: 0;
		font-size: clamp(22px, 2.4vw, 30px);
		line-height: 1.15;
		letter-spacing: -0.02em;
		font-weight: 600;
		text-wrap: balance;
	}
	.hl-precio {
		font-size: clamp(34px, 4vw, 44px);
		line-height: 1;
		letter-spacing: -0.03em;
		font-weight: 600;
	}
	.hl-cantidad {
		width: 150px;
	}
	.hl-stock {
		display: flex;
		align-items: center;
		gap: 4px;
		padding-bottom: 12px;
		color: var(--color-success-900);
	}
	.hl-stock.poco {
		color: var(--color-warning-900);
		font-weight: 600;
	}
	.hl-botones {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
		gap: var(--ts-space-half);
	}
	:global(.hl-niveles) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr));
		gap: var(--ts-space-half);
	}
	/* La tarjeta del Radio pide 160 px como mínimo y se saldría de su columna. */
	:global(.hl-niveles > *) {
		min-width: 0;
	}
	.hl-cp {
		max-width: 200px;
	}
	.hl-confianza {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ts-space-half) var(--ts-space-base);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 14px;
		color: var(--color-gray-900);
	}
	.hl-confianza li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.hl-condiciones {
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-half);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 14px;
		line-height: 1.5;
	}
	.hl-condiciones li {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	.hl-condiciones :global(svg) {
		flex-shrink: 0;
		margin-top: 3px;
	}
	.hl-condiciones a,
	.hl-specs a {
		text-decoration: underline;
	}
	.hl-specs {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		overflow-wrap: anywhere;
		margin: 0;
		font-size: 14px;
	}
	.hl-specs dt,
	.hl-specs dd {
		margin: 0;
		padding: 10px 0;
		border-bottom: 1px solid var(--color-gray-200);
	}
	.hl-specs dt {
		padding-right: var(--ts-space-half);
		color: var(--color-gray-800);
	}
	.hl-fija {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 20;
		padding: var(--ts-space-half) var(--ts-space-base);
		padding-bottom: calc(var(--ts-space-half) + env(safe-area-inset-bottom, 0px));
		background: var(--color-background-100);
		border-top: 1px solid var(--color-gray-200);
	}
	.hl-fija-dentro {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ts-space-base);
		max-width: 1232px;
		margin-inline: auto;
	}
	/* Que la barra no tape el final de la página ni lo que se enfoca con el teclado. */
	:global(html:has(.hl-fija)) {
		scroll-padding-bottom: 88px;
	}
	:global(body:has(.hl-fija)) {
		padding-bottom: 80px;
	}
	@media (min-width: 768px) {
		.hl-fija:not(.pasados) {
			display: none;
		}
	}
	/* El mismo corte para las columnas que para el resto del sitio en el celular. */
	@media (max-width: 767px) {
		.hl-ficha {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: none;
		}
		.hl-compra,
		.hl-texto,
		.hl-tecnica {
			grid-column: 1;
			grid-row: auto;
		}
		.hl-tecnica.acompana {
			position: static;
		}
		.hl-compra {
			margin-top: var(--ts-space-section);
		}
	}
	@media print {
		.hl-fija,
		.hl-botones,
		.hl-cantidad {
			display: none;
		}
	}
</style>
