<script lang="ts">
	import OfertaReloj from '$lib/components/OfertaReloj.svelte';
	// Ficha de producto: todo lo que decide la compra entra sin bajar — fotos, precio, cuotas,
	// stock, envío a su código postal y el botón. Lo demás va abajo.
	import { page } from '$app/state';
	import {
		Accordion,
		AccordionItem,
		Badge,
		Breadcrumbs,
		Button,
		Card,
		CardGrid,
		EmptyState,
		Icon,
		Input,
		Note,
		NumberInput,
		Radio,
		RadioGroup
	} from '@taishods/ui';
	import Galeria from '$lib/components/Galeria.svelte';
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo, imagenes, imagenesGrandes } from '$lib/catalogo.svelte';
	import CalcularEnvio from '$lib/components/CalcularEnvio.svelte';
	import { vistos } from '$lib/vistos.svelte';

	import {
		ahorroDeNivel,
		conTransferencia,
		formatPrecio,
		pctOferta,
		precioEnNivel,
		nivelesQueBajan,
		precioUnitario,
		proximoNivel,
		totalEnCuotas
	} from '$lib/precio';
	import { skuPublico } from '$lib/sku';
	import { jsonLd, origenDe, rutaCategoria } from '$lib/sitio';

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
	let seccion = $state<string | string[]>('descripcion');
	// Otra ficha: se vuelve a una unidad.
	$effect(() => {
		void p?.slug;
		cantidad = 1;
	});
	// Para «Vistos recientemente» del inicio (queda en este navegador).
	$effect(() => {
		if (p && p.stock > 0) vistos.anotar(p.slug);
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
	let datosProducto = $derived(
		p
			? jsonLd({
					'@context': 'https://schema.org',
					'@type': 'Product',
					name: p.titulo,
					description: bajada,
					image: imagenes(p).map((f) => new URL(f, page.url.origin).href),
					sku: skuPublico(p.sku),
					...(p.marca ? { brand: { '@type': 'Brand', name: p.marca } } : {}),
					offers: {
						'@type': 'Offer',
						url: direccion,
						priceCurrency: 'ARS',
						price: p.precio,
						availability:
							p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
						itemCondition: p.outlet
							? 'https://schema.org/UsedCondition'
							: 'https://schema.org/NewCondition'
					}
				})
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

	function agregar(irAPagar = false) {
		if (!p) return;
		carrito.agregar(p.slug, cantidad);
		if (irAPagar) location.href = '/pago';
		// El panel del carrito es la confirmación: no hace falta además un aviso.
		else carrito.abierto = true;
	}
</script>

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
				...(p.marca
					? [{ label: p.marca, href: `/buscar?marca=${encodeURIComponent(p.marca)}` }]
					: []),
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

			<div class="ts flex flex-col gap-base min-w-0">
				<div class="ts flex flex-col gap-half">
					<div class="ts flex flex-wrap items-center gap-quarter">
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
					<h1 class="hl-titulo">{p.titulo}</h1>
					<p class="ts type-copy-16 color-subtle">{p.resumen}</p>
				</div>

				{#if p.outlet}
					<Note variant="warning">
						<strong>{p.outlet.estado}.</strong>
						{p.outlet.detalle} Es una unidad única: garantía de {p.outlet.garantia}.
					</Note>
				{/if}

				<div class="ts flex flex-col gap-quarter">
					<!-- Los escalones: Mercado Libre, el precio de siempre de la tienda y el de hoy. -->
					{#if p.precioMl && p.precioMl > unitario}
						<p class="ts type-copy-14 color-subtle">
							En Mercado Libre <s>{formatPrecio(p.precioMl)}</s>
							{#if p.stock > 0}
								<span class="ts type-label-14 color-success-900">
									· Ahorrás {formatPrecio(p.precioMl - unitario)} contra Mercado Libre
								</span>
							{/if}
						</p>
					{/if}
					{#if oferta && p.precioNormal && p.oferta}
						<p class="ts type-copy-14 color-subtle">
							Precio de la tienda <s>{formatPrecio(p.precioNormal)}</s>
						</p>
					{/if}
					<div class="ts flex items-baseline flex-wrap gap-half">
						<span class="hl-precio">{formatPrecio(unitario)}</span>
						{#if unitario < p.precio}
							<span class="ts type-label-14 color-success-900">
								c/u llevando {cantidad} · una sola, {formatPrecio(p.precio)}
							</span>
						{/if}
					</div>
					{#if catalogo.pagoMpPct > 0}
						<p class="ts flex items-baseline flex-wrap gap-quarter">
							<span class="ts type-heading-20 color-success-900">
								{formatPrecio(conTransferencia(unitario, catalogo.pagoMpPct))}
							</span>
							<span class="ts type-copy-14 color-success-900">
								al contado o por transferencia
							</span>
						</p>
					{/if}
					<!-- Cuánto le queda a la oferta: debajo del precio que se paga, sin partir los escalones. -->
					{#if oferta && p.oferta && p.stock > 0}
						<OfertaReloj hasta={p.oferta.hasta} variante="ficha" />
					{/if}
					<p class="ts type-copy-14 color-subtle">
						{#if enCuotas}
							Hasta {enCuotas.cuotas} cuotas fijas de {formatPrecio(
								enCuotas.total / enCuotas.cuotas
							)}
							con Mercado Pago (total {formatPrecio(enCuotas.total)}). El costo financiero lo cobra
							Mercado Pago. Precio final con IVA.
						{:else}
							Precio final con IVA.
						{/if}
					</p>
				</div>

				{#if niveles.length > 0}
					<Card variant="outline" padding="sm">
						<div class="ts flex flex-col gap-half">
							<p class="ts flex items-center gap-quarter type-label-14-strong">
								<Icon name="layers" size={16} /> Llevando más, pagás menos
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
									description={`${formatPrecio(p.precio)} c/u`}
								/>
								{#each niveles as n (n.desde)}
									<Radio
										card
										value={String(n.desde)}
										label={`Desde ${n.desde} u.`}
										description={`${formatPrecio(precioEnNivel(p, n))} c/u`}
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
									<strong>{formatPrecio(precioEnNivel(p, proximo))}</strong>.
								</p>
							{/if}
						</div>
					</Card>
				{/if}

				<div class="ts flex flex-col gap-half">
					{#if p.stock <= 0}
						<Note variant="warning" title="Publicación pausada">
							Este producto no está disponible por ahora.
						</Note>
					{:else if disponible === 0}
						<Note variant="info">Ya tenés en el carrito todas las unidades disponibles.</Note>
					{:else}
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
									¡Quedan {disponible}!
								{:else}
									<Icon name="check" size={14} /> Stock disponible
								{/if}
							</p>
						</div>
						<div class="hl-botones">
							<Button variant="primary" size="lg" onclick={() => agregar(true)}>
								Comprar ahora · {formatPrecio(total)}
							</Button>
							<Button variant="secondary" size="lg" onclick={() => agregar()}>
								{#snippet prefix()}<Icon name="shopping-cart" size={18} />{/snippet}
								Agregar al carrito
							</Button>
						</div>
					{/if}
				</div>

				<Card variant="outline" padding="sm">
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
				</Card>

				<ul class="hl-confianza">
					<li>
						<Icon name="shield-check" size={16} /> Garantía {p.outlet
							? `de ${p.outlet.garantia}`
							: p.garantia
								? `de ${p.garantia}`
								: 'oficial'}
					</li>
					<li><Icon name="rotate-ccw" size={16} /> 30 días para cambios</li>
					<li><Icon name="receipt-text" size={16} /> Factura A o B</li>
				</ul>
			</div>
		</div>

		<div class="hl-detalle">
			<Accordion bind:value={seccion} multiple>
				<AccordionItem value="descripcion" title="Descripción">
					{#if p.descripcionHtml}
						<!-- Viene limpia del servidor: sólo párrafos, listas, subtítulos, negrita y enlaces. -->
						<div class="hl-descripcion">{@html p.descripcionHtml}</div>
					{:else}
						<div class="ts flex flex-col gap-half">
							{#each p.descripcion as parrafo (parrafo)}
								<p class="ts type-copy-16">{parrafo}</p>
							{/each}
						</div>
					{/if}
				</AccordionItem>
				<AccordionItem value="specs" title="Especificaciones">
					<dl class="hl-specs">
						<dt>Modelo</dt>
						<dd>{skuPublico(p.sku)}</dd>
						{#each p.specs as [k, v] (k)}
							<dt>{k}</dt>
							<dd>{v}</dd>
						{/each}
						<dt>Peso del bulto</dt>
						<dd>{String(p.peso).replace('.', ',')} kg</dd>
					</dl>
				</AccordionItem>
				<AccordionItem value="envios" title="Envíos, cambios y garantía">
					<p class="ts type-copy-16">
						Despachamos a todo el país por correo, o lo retirás en el local sin costo. Tenés 30 días
						para cambiarlo y la garantía corre desde la fecha de la factura.
					</p>
				</AccordionItem>
			</Accordion>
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

	<!-- Celular: el botón de compra queda siempre al alcance del pulgar. -->
	{#if disponible > 0}
		<div class="hl-barra">
			<div class="ts flex flex-col min-w-0">
				<span class="ts type-label-12 color-subtle">
					{cantidad}
					{cantidad === 1 ? 'unidad' : 'unidades'}
				</span>
				<span class="ts type-heading-16">{formatPrecio(total)}</span>
			</div>
			<Button variant="primary" size="lg" onclick={() => agregar()}>Agregar al carrito</Button>
		</div>
	{/if}
{/if}

<style>
	/* El contenido lo escribe HL con formato: no lleva clases. El reset del DS deja las listas
	   sin viñeta y los títulos sin peso, así que acá se les devuelve. */
	.hl-descripcion {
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
		gap: var(--ts-space-double);
		align-items: start;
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
		grid-template-columns: 1fr 1fr;
		gap: var(--ts-space-half);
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
		font-size: 13px;
		color: var(--color-gray-900);
	}
	.hl-confianza li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.hl-detalle {
		max-width: 820px;
	}
	.hl-specs {
		display: grid;
		grid-template-columns: minmax(120px, 220px) minmax(0, 1fr);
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
		color: var(--color-gray-800);
	}
	.hl-barra {
		display: none;
	}
	@media (max-width: 900px) {
		.hl-ficha {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ts-space-section);
		}
	}
	@media (max-width: 767px) {
		.hl-botones {
			grid-template-columns: 1fr;
		}
		.hl-barra {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			z-index: 20;
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: var(--ts-space-base);
			padding: var(--ts-space-half) var(--ts-space-base);
			padding-bottom: calc(var(--ts-space-half) + env(safe-area-inset-bottom, 0px));
			background: var(--color-background-100);
			border-top: 1px solid var(--color-gray-200);
		}
	}
</style>
