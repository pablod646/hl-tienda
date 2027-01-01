<script lang="ts">
	import '../app.css';
	import { afterNavigate, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { injectAnalytics } from '@vercel/analytics/sveltekit';
	import { Icon, Separator, Toaster } from '@taishods/ui';
	import { antesDeEnviar } from '$lib/analitica';
	import Encabezado from '$lib/components/Encabezado.svelte';
	import CarritoLateral from '$lib/components/CarritoLateral.svelte';
	import PantallaError from '$lib/components/PantallaError.svelte';
	import { carrito, PEDIDO_EN_CURSO } from '$lib/carrito.svelte';
	import { catalogo } from '$lib/catalogo.svelte';
	import { favoritos } from '$lib/favoritos.svelte';
	import { avisos } from '$lib/avisos.svelte';
	import { volverAOriginal } from '$lib/foto';
	import { reloj } from '$lib/reloj.svelte';
	import { origenDe, sinCatalogo } from '$lib/sitio';
	import { enlaceWhatsapp, leerContacto, mostrarWhatsapp } from '$lib/contacto';

	// @taisho-icons: cloud-off

	// Visitas y páginas vistas (Vercel Web Analytics). Sólo corre en el navegador.
	injectAnalytics({ beforeSend: antesDeEnviar });

	let { data, children } = $props();

	// Cuándo se leyó el catálogo por última vez (ver `releerSiViejo`). Va antes del efecto que lo
	// escribe: declarado después, el efecto corre primero y falla (la página quedaba en blanco).
	let leido = Date.now();

	// Lo que el sitio entero sabe del catálogo (categorías, cuántos productos hay en cada una, si
	// hay ofertas…) lo trae el servidor: se pone antes de dibujar nada, y de nuevo si cambia. Los
	// productos los trae cada página, sólo los que muestra, y los suma (`catalogo.sumar`).
	// svelte-ignore state_referenced_locally
	catalogo.poner(data);
	$effect.pre(() => {
		catalogo.poner(data);
		leido = Date.now();
	});

	// El catálogo (stock, precios, publicaciones) se carga al abrir el sitio y SvelteKit no lo vuelve
	// a pedir al pasar de una página a otra: una publicación que volvió a tener stock seguía
	// pausada hasta recargar. Se relee al navegar y al volver a la pestaña, si tiene más de un
	// minuto (lo mismo que lo guarda el servidor: antes sería el mismo). Los productos del carrito
	// no son de ninguna página: los vuelve a pedir el carrito.
	const VIEJO_MS = 60_000;
	function releerSiViejo() {
		if (Date.now() - leido > VIEJO_MS) {
			leido = Date.now();
			invalidate('tienda:catalogo');
			void carrito.actualizar();
		}
	}
	afterNavigate(releerSiViejo);
	$effect(() => {
		const alVolver = () => document.visibilityState === 'visible' && releerSiViejo();
		document.addEventListener('visibilitychange', alVolver);
		return () => document.removeEventListener('visibilitychange', alVolver);
	});

	// Un navegador que no abre AVIF ve las fotos originales.
	$effect(volverAOriginal);

	$effect(() => carrito.cargar());
	// Los favoritos: de la cuenta si alguien entró, y si no los de este navegador.
	$effect(() => favoritos.iniciar(!!data.cliente && !!data.favoritos));
	// Los avisos de stock pedidos: los de la cuenta, o los que recuerda este navegador.
	$effect(() => {
		if (data.avisos) avisos.iniciar(!!data.cliente);
	});

	// Sin catálogo (la base no contestó) cada página muestra el aviso en lugar de su contenido,
	// salvo la de un pedido, que no lo necesita. «Ver mi pedido» sólo si hay uno en curso.
	// `sinDatos`: la página necesitaba productos del servidor y no los hay (la base dejó de
	// contestar con el sitio abierto: el encabezado y el carrito siguen con lo que tenían).
	let caido = $derived((catalogo.caido || !!page.data.sinDatos) && !sinCatalogo(page.url.pathname));
	let pedidoEnCurso = $state<string | null>(null);
	$effect(() => {
		if (!caido) return;
		try {
			pedidoEnCurso = localStorage.getItem(PEDIDO_EN_CURSO);
		} catch {
			pedidoEnCurso = null;
		}
	});
	async function reintentarCatalogo() {
		leido = Date.now();
		await invalidate('tienda:catalogo');
		void carrito.actualizar();
		return !catalogo.caido && !page.data.sinDatos;
	}
	// WhatsApp y mail de la tienda (se cargan en HL): la columna del pie sólo aparece si hay alguno.
	let contacto = $derived(leerContacto(data.contacto));
	let hayContacto = $derived(!!contacto.whatsapp || !!contacto.mail);
	// Las páginas que ponen su propia descripción: dos confunden a Google.
	let conDescripcion = $derived(
		page.route.id === '/p/[slug]' ||
			page.url.pathname.startsWith('/ayuda/') ||
			page.url.pathname.startsWith('/marca/') ||
			page.url.pathname === '/marcas' ||
			page.route.id === '/buscar' ||
			page.url.pathname === '/arrepentimiento'
	);
	// El reloj de las ofertas: cuentas regresivas y vuelta al precio normal cuando terminan.
	$effect(() => reloj.arrancar());
</script>

<svelte:head>
	<title
		>{caido
			? 'Catálogo no disponible — Herramientas Litoral'
			: page.route.id === '/'
				? 'Herramientas Litoral — Herramientas eléctricas, manuales y de taller'
				: 'Herramientas Litoral — Tienda'}</title
	>
	{#if caido}<meta name="robots" content="noindex" />{/if}
	<meta property="og:site_name" content="Herramientas Litoral" />
	<meta property="og:locale" content="es_AR" />
	<!-- La ficha y el buscador ponen la suya: dos descripciones confunden a Google. -->
	{#if page.url.pathname === '/' || page.url.pathname === '/categorias'}
		<link rel="canonical" href={origenDe(page.url) + page.url.pathname} />
	{/if}
	{#if !conDescripcion}
		<meta
			name="description"
			content="Herramientas eléctricas, manuales y de taller con envío a todo el país y precios por cantidad."
		/>
	{/if}
</svelte:head>

<div class="hl-sitio">
	{#if data.demo}
		<p class="hl-aviso ts type-label-12">
			<Icon name="flask-conical" size={14} /> Sin base conectada: los productos, precios y stock que se
			ven son de ejemplo.
		</p>
	{/if}
	<Encabezado />
	<main class="hl-pagina">
		{#if caido}
			{#key page.url.pathname}
				<PantallaError
					icono="cloud-off"
					titulo="No podemos mostrarte los productos"
					texto="Tenemos un problema temporal. Probá de nuevo en un momento."
					secundaria={pedidoEnCurso
						? { texto: 'Ver mi pedido', href: `/pedido/${encodeURIComponent(pedidoEnCurso)}` }
						: undefined}
					onreintentar={reintentarCatalogo}
				/>
			{/key}
		{:else}
			{@render children()}
		{/if}
	</main>

	<footer class="hl-pie">
		<div class="hl-pie-grilla" class:con-contacto={hayContacto}>
			<div class="ts flex flex-col gap-half">
				<p class="ts flex items-center gap-half type-heading-16">
					<Icon name="hl-logo" size={28} /> Herramientas Litoral
				</p>
				<p class="ts type-copy-14 color-subtle">
					Herramientas para el taller, la obra y el hogar, con envío a todo el país.
				</p>
			</div>
			<div class="ts flex flex-col gap-half">
				<p class="ts type-label-14-strong">Comprar</p>
				<a class="ts type-copy-14 color-subtle" href="/buscar">Todos los productos</a>
				<a class="ts type-copy-14 color-subtle" href="/marcas">Marcas</a>
				{#if catalogo.hayOfertas}
					<a class="ts type-copy-14 color-subtle" href="/buscar?ofertas=1">Ofertas</a>
				{/if}
				{#if catalogo.hayOutlet}
					<a class="ts type-copy-14 color-subtle" href="/buscar?outlet=1">Outlet</a>
				{/if}
			</div>
			<div class="ts flex flex-col gap-half">
				<p class="ts type-label-14-strong">Ayuda</p>
				<a class="ts type-copy-14 color-subtle" href="/ayuda/envios">Envíos y retiro en el local</a>
				<a class="ts type-copy-14 color-subtle" href="/ayuda/cambios">Cambios y devoluciones</a>
				<a class="ts type-copy-14 color-subtle" href="/ayuda/garantia">Garantía</a>
				<a class="ts type-copy-14 color-subtle" href="/arrepentimiento">Botón de arrepentimiento</a>
				<a class="ts type-copy-14 color-subtle" href="/terminos">Términos y condiciones</a>
				<a class="ts type-copy-14 color-subtle" href="/privacidad">Política de privacidad</a>
			</div>
			<div class="ts flex flex-col gap-half">
				<p class="ts type-label-14-strong">Pagás como quieras</p>
				<span class="ts flex items-center gap-half type-copy-14 color-subtle">
					<Icon name="credit-card" size={16} /> Mercado Pago{catalogo.maxCuotas
						? `, hasta ${catalogo.maxCuotas.cuotas} cuotas fijas`
						: ''}
				</span>
				<span class="ts flex items-center gap-half type-copy-14 color-subtle">
					<Icon name="landmark" size={16} /> Transferencia bancaria
				</span>
				<span class="ts flex items-center gap-half type-copy-14 color-subtle">
					<Icon name="shield-check" size={16} /> Compra protegida y factura
				</span>
			</div>
			{#if hayContacto}
				<div class="ts flex flex-col gap-half">
					<p class="ts type-label-14-strong">Contacto</p>
					{#if contacto.whatsapp}
						<a
							class="ts flex items-center gap-half type-copy-14 color-subtle"
							href={enlaceWhatsapp(contacto.whatsapp)}
							target="_blank"
							rel="noopener"
						>
							<Icon name="message-circle" size={16} />
							<span class="ts min-w-0">WhatsApp {mostrarWhatsapp(contacto.whatsapp)}</span>
						</a>
					{/if}
					{#if contacto.mail}
						<a
							class="ts flex items-center gap-half type-copy-14 color-subtle"
							href={`mailto:${contacto.mail}`}
						>
							<Icon name="mail" size={16} />
							<span class="ts min-w-0 break-words">{contacto.mail}</span>
						</a>
					{/if}
				</div>
			{/if}
		</div>
		<div class="hl-pie-creditos">
			<Separator />
			<p class="ts flex items-center gap-quarter type-copy-12 color-subtle">
				<Icon name="taisho-logo" size={16} />
				<span>
					Creado por <a href="https://taisho.design" target="_blank" rel="noopener">
						taisho.design
					</a> con TaishoDS
				</span>
			</p>
		</div>
	</footer>
</div>

<CarritoLateral />
<Toaster />

<style>
	.hl-sitio {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
	main {
		flex: 1;
		width: 100%;
	}
	.hl-aviso {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		margin: 0;
		padding: 6px var(--ts-space-base);
		background: var(--color-gray-1000);
		color: var(--color-background-100);
	}
	.hl-pie {
		border-top: 1px solid var(--color-gray-200);
		background: var(--color-background-100);
	}
	.hl-pie-grilla {
		display: grid;
		grid-template-columns: 1.4fr repeat(3, 1fr);
		gap: var(--ts-space-section);
		max-width: 1280px;
		margin: 0 auto;
		padding: var(--ts-space-double) var(--ts-space-base);
	}
	.hl-pie-creditos {
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-base);
		max-width: 1280px;
		margin: 0 auto;
		padding: 0 var(--ts-space-base) var(--ts-space-base);
	}
	.hl-pie a {
		text-decoration: none;
	}
	.hl-pie a:hover {
		color: var(--color-gray-1000);
	}
	/* Para que un mail largo corte en su columna en vez de ensancharla. */
	.hl-pie-grilla > div {
		min-width: 0;
	}
	.hl-pie-grilla :global(svg) {
		flex-shrink: 0;
	}
	/* Con la columna «Contacto» son cinco: en una fila sólo desde 1024 px; antes, la marca ocupa
	   todo el ancho y las otras cuatro van de a dos. */
	.hl-pie-grilla.con-contacto {
		grid-template-columns: 1.4fr repeat(4, 1fr);
	}
	@media (max-width: 1023px) {
		.hl-pie-grilla.con-contacto {
			grid-template-columns: 1fr 1fr;
		}
		.hl-pie-grilla.con-contacto > div:first-child {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 767px) {
		.hl-pie-grilla {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
