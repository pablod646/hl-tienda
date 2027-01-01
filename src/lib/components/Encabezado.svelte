<script lang="ts">
	import { rutaCategoria, rutaProducto } from '$lib/rutas';
	// Encabezado: el buscador es el centro, siempre visible, con sugerencias mientras se escribe.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		Badge,
		Button,
		Combobox,
		Drawer,
		Icon,
		Menu,
		MenuItem,
		MenuSeparator,
		type SelectOption
	} from '@taishods/ui';
	import { catalogo, productosTexto } from '$lib/catalogo.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { favoritosTexto } from '$lib/favoritos';
	import { favoritos } from '$lib/favoritos.svelte';
	import { formatPrecio } from '$lib/precio';
	import { marcaYModelo } from '$lib/sku';
	import MenuCategorias from './MenuCategorias.svelte';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout

	// Celular: las categorías se abren en un panel lateral.
	let menuAbierto = $state(false);
	// Segundo nivel del panel del celular: la categoría que se abrió (sus subcategorías).
	let nivel2 = $state<string | null>(null);
	let categoriaNivel2 = $derived(catalogo.categoriasVisibles.find((c) => c.slug === nivel2));
	let subsNivel2 = $derived(
		(categoriaNivel2?.subs ?? [])
			.map((s) => ({ ...s, n: catalogo.cuantosPorSub.get(`${nivel2}/${s.slug}`) ?? 0 }))
			.filter((s) => s.n > 0)
	);
	let listaMenu = $state<HTMLElement>();
	function entrar(slug: string) {
		nivel2 = slug;
		queueMicrotask(() => listaMenu?.querySelector<HTMLElement>('a, button')?.focus());
	}
	function volver() {
		const de = nivel2;
		nivel2 = null;
		queueMicrotask(() =>
			listaMenu?.querySelector<HTMLElement>(`[data-categoria="${de}"]`)?.focus()
		);
	}
	const cerrarMenu = () => (menuAbierto = false);
	// Cada vez que se abre, arranca en el primer nivel.
	$effect(() => {
		if (!menuAbierto) nivel2 = null;
	});
	let oscuro = $state(false);

	// La cuenta: con sesión, un menú con el nombre; sin sesión, «Ingresar» (sólo si la tienda
	// ofrece cuentas). Al entrar se vuelve a la página en la que estaba: eso se agrega recién al
	// hacer clic. En el enlace no va, porque Google encontraba una dirección de ingreso distinta
	// por cada página del sitio (700 «bloqueadas por robots.txt» en Search Console).
	let formSalir = $state<HTMLFormElement>();
	let saludo = $derived.by(() => {
		const nombre = String(page.data.cliente?.nombre ?? '')
			.trim()
			.split(/\s+/)[0];
		return nombre ? `Hola, ${nombre}` : 'Mi cuenta';
	});
	function irAIngresar(e: MouseEvent) {
		// Con Ctrl, ⌘ o el botón del medio se abre en otra pestaña: ahí va sin «volver».
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
			return;
		const aca = page.url.pathname + page.url.search;
		if (aca === '/' || aca.startsWith('/cuenta')) return;
		e.preventDefault();
		void goto(`/cuenta/ingresar?volver=${encodeURIComponent(aca)}`);
	}

	$effect(() => {
		oscuro = document.documentElement.classList.contains('dark');
	});

	function alternarTema() {
		oscuro = !oscuro;
		document.documentElement.classList.toggle('dark', oscuro);
		try {
			localStorage.setItem('hl-tienda-tema', oscuro ? 'dark' : 'light');
		} catch {
			// Sin almacenamiento: el tema dura lo que dure la pestaña.
		}
	}

	// El buscador es un Combobox del DS: lo que se escribe filtra (lo filtra el servidor, con la
	// misma búsqueda de /buscar) y cada opción es una dirección. La primera es siempre «Buscar …»:
	// el Combobox deja marcada la primera al escribir, así que Enter busca lo escrito.
	let consulta = $state(page.url.searchParams.get('q') ?? '');
	// Lo último que se buscó: es lo que queda en el campo.
	let elegido = $state(page.url.searchParams.get('q') ?? '');
	let campo = $state<HTMLInputElement | null>(null);
	const urlBusqueda = (t: string) => `/buscar?q=${encodeURIComponent(t.trim())}`;

	// Los productos sugeridos se le piden al servidor (el navegador no tiene el catálogo), con una
	// pausa corta al escribir. Una respuesta que llega tarde, de algo que ya no es lo escrito, se
	// descarta. Mientras llega la nueva queda a la vista la anterior: la lista no parpadea.
	const PAUSA_MS = 150;
	const yaPedidas = new Map<string, string[]>();
	let respondido = $state<{ q: string; slugs: string[] } | null>(null);
	let escrito = $derived(consulta.trim());
	$effect(() => {
		const q = escrito;
		if (q.length < 2) {
			respondido = null;
			return;
		}
		const sabidos = yaPedidas.get(q.toLowerCase());
		if (sabidos) {
			respondido = { q, slugs: sabidos };
			return;
		}
		let vigente = true;
		const t = setTimeout(async () => {
			try {
				const res = await fetch(`/api/sugerir?q=${encodeURIComponent(q)}`);
				const r = res.ok ? await res.json() : null;
				if (!vigente || !Array.isArray(r?.productos)) return;
				catalogo.sumar(r.productos);
				const slugs = (r.productos as { slug: string }[]).map((p) => p.slug);
				if (yaPedidas.size > 50) yaPedidas.clear();
				yaPedidas.set(q.toLowerCase(), slugs);
				respondido = { q, slugs };
			} catch {
				// Sin respuesta no hay sugerencias: «Buscar …» sigue llevando a los resultados.
			}
		}, PAUSA_MS);
		return () => {
			vigente = false;
			clearTimeout(t);
		};
	});
	/** Todavía no llegó la respuesta para lo que está escrito. */
	let esperando = $derived(escrito.length >= 2 && respondido?.q !== escrito);
	let sugeridos = $derived(escrito.length >= 2 ? catalogo.deSlugs(respondido?.slugs) : []);
	let categoriasSugeridas = $derived(
		consulta.trim().length >= 2
			? catalogo.categoriasVisibles.filter((c) =>
					c.nombre.toLowerCase().includes(consulta.trim().toLowerCase())
				)
			: []
	);
	let opciones = $derived<SelectOption[]>(
		!consulta.trim()
			? []
			: [
					{
						value: urlBusqueda(consulta),
						label: `Buscar «${consulta.trim()}»`,
						icon: 'search',
						// Sin catálogo, o mientras llega la respuesta, no se dice que no hay: quizás está.
						description:
							consulta.trim().length >= 2 &&
							!catalogo.caido &&
							!esperando &&
							!sugeridos.length &&
							!categoriasSugeridas.length
								? 'Sin sugerencias. Probá con la marca o el modelo.'
								: undefined
					},
					...(catalogo.caido ? [] : categoriasSugeridas).map((c) => ({
						value: rutaCategoria(c.slug),
						label: c.nombre,
						icon: c.icono,
						group: 'Categorías'
					})),
					...(catalogo.caido ? [] : sugeridos).map((p) => ({
						value: rutaProducto(p),
						label: p.titulo,
						description: marcaYModelo(p),
						meta: formatPrecio(catalogo.porTransferencia(p.precio)),
						group: 'Productos'
					}))
				]
	);

	function ir(valor: string) {
		// Al salir del campo el Combobox también confirma (si lo escrito es igual a una opción):
		// irse a otro lado no es elegir.
		const eligio = document.hasFocus() && document.activeElement === campo;
		const buscado = valor === urlBusqueda(consulta) ? consulta.trim() : '';
		// En el campo queda lo buscado, no el nombre de la opción elegida.
		elegido = buscado;
		if (!valor) consulta = '';
		else if (eligio) goto(valor);
	}
</script>

<header class="hl-encabezado">
	<div class="hl-fila">
		<div class="hl-menu">
			<Button
				variant="ghost"
				shape="square"
				aria-label="Categorías"
				onclick={() => (menuAbierto = true)}
			>
				<Icon name="menu" size={22} />
			</Button>
		</div>
		<a href="/" class="hl-marca" aria-label="Herramientas Litoral, inicio">
			<Icon name="hl-logo" size={34} />
			<span class="ts type-heading-16 hl-marca-texto">Herramientas Litoral</span>
		</a>

		<div class="hl-buscador" role="search">
			<Combobox
				size="lg"
				clearable
				aria-label="Buscar productos"
				placeholder="Buscá por producto, marca o modelo"
				emptyText="Escribí un producto, una marca o un modelo."
				bind:ref={campo}
				options={opciones}
				onsearch={(t) => (consulta = t)}
				bind:value={elegido}
				onchange={ir}
			>
				{#snippet prefix()}<Icon name="search" size={18} />{/snippet}
			</Combobox>
		</div>

		<div class="hl-acciones">
			<!-- En el celular el modo claro/oscuro va al pie del panel de categorías: acá no entra. -->
			<div class="hl-tema">
				<Button
					variant="ghost"
					shape="square"
					aria-label={oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
					onclick={alternarTema}
				>
					{#if oscuro}<Icon name="sun" size={20} />{:else}<Icon name="moon" size={20} />{/if}
				</Button>
			</div>
			{#if page.data.favoritos}
				<Button
					variant="ghost"
					href="/favoritos"
					aria-label={favoritos.contador > 0
						? `Favoritos, ${favoritosTexto(favoritos.contador)}`
						: 'Favoritos'}
				>
					{#snippet prefix()}<Icon name="heart" size={20} />{/snippet}
					{#if favoritos.contador > 0}
						<Badge size="sm">{favoritos.contador}</Badge>
					{/if}
				</Button>
			{/if}
			{#if page.data.cliente}
				<Menu placement="bottom-end" ariaLabel="Mi cuenta">
					{#snippet trigger(attrs)}
						<Button
							variant="ghost"
							aria-label={saludo === 'Mi cuenta' ? 'Mi cuenta' : `${saludo}: mi cuenta`}
							{...attrs}
						>
							{#snippet prefix()}<Icon name="user" size={20} />{/snippet}
							<span class="hl-cuenta-texto">{saludo}</span>
						</Button>
					{/snippet}
					<MenuItem href="/cuenta">
						{#snippet icon()}<Icon name="user" size={16} />{/snippet}
						Mi cuenta
					</MenuItem>
					<MenuItem href="/cuenta/pedidos">
						{#snippet icon()}<Icon name="package" size={16} />{/snippet}
						Mis pedidos
					</MenuItem>
					{#if page.data.favoritos}
						<MenuItem href="/favoritos">
							{#snippet icon()}<Icon name="heart" size={16} />{/snippet}
							Mis favoritos
						</MenuItem>
					{/if}
					<MenuItem href="/cuenta/datos">
						{#snippet icon()}<Icon name="id-card" size={16} />{/snippet}
						Mis datos
					</MenuItem>
					{#if page.data.datosCuenta}
						<MenuItem href="/cuenta/direcciones">
							{#snippet icon()}<Icon name="map-pin" size={16} />{/snippet}
							Mis direcciones
						</MenuItem>
						<MenuItem href="/cuenta/facturacion">
							{#snippet icon()}<Icon name="receipt" size={16} />{/snippet}
							Facturación
						</MenuItem>
					{/if}
					<MenuSeparator />
					<MenuItem onselect={() => formSalir?.requestSubmit()}>
						{#snippet icon()}<Icon name="log-out" size={16} />{/snippet}
						Salir
					</MenuItem>
				</Menu>
				<form method="POST" action="/cuenta/salir" bind:this={formSalir} hidden></form>
			{:else if page.data.cuentas}
				<Button variant="ghost" aria-label="Ingresar" href="/cuenta/ingresar" onclick={irAIngresar}>
					{#snippet prefix()}<Icon name="user" size={20} />{/snippet}
					<span class="hl-cuenta-texto">Ingresar</span>
				</Button>
			{/if}
			<Button
				variant="secondary"
				aria-label={catalogo.caido ? 'Carrito' : `Carrito, ${productosTexto(carrito.contador)}`}
				onclick={() => (carrito.abierto = true)}
			>
				{#snippet prefix()}<Icon name="shopping-cart" size={18} />{/snippet}
				<span class="hl-carrito-texto">Carrito</span>
				{#if carrito.contador > 0}
					<Badge variant="danger" fill="solid" size="sm">{carrito.contador}</Badge>
				{/if}
			</Button>
		</div>
	</div>

	<div class="hl-solo-escritorio"><MenuCategorias /></div>
</header>

<Drawer
	bind:open={menuAbierto}
	side="left"
	size="sm"
	title={categoriaNivel2?.nombre ?? 'Categorías'}
>
	{#if categoriaNivel2}
		<nav class="hl-menu-lista" aria-label={categoriaNivel2.nombre} bind:this={listaMenu}>
			<div class="ts pb-half">
				<Button variant="ghost" size="sm" onclick={volver}>
					{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
					Categorías
				</Button>
			</div>
			<a href={rutaCategoria(categoriaNivel2.slug)} class="hl-menu-item" onclick={cerrarMenu}>
				<span class="ts type-label-16 flex-1">Ver todo</span>
				<span class="ts type-copy-14 color-gray-900 tabular-nums">
					{catalogo.cuantosPorCategoria.get(categoriaNivel2.slug) ?? 0}
				</span>
				<Icon name="chevron-right" size={16} />
			</a>
			{#each subsNivel2 as s (s.slug)}
				<a
					href={rutaCategoria(categoriaNivel2.slug, s.slug)}
					class="hl-menu-item"
					aria-current={page.url.searchParams.get('sub') === s.slug ? 'page' : undefined}
					onclick={cerrarMenu}
				>
					<span class="ts type-copy-16 flex-1">{s.nombre}</span>
					<span class="ts type-copy-14 color-gray-900 tabular-nums">{s.n}</span>
				</a>
			{/each}
		</nav>
	{:else}
		<nav class="hl-menu-lista" aria-label="Categorías" bind:this={listaMenu}>
			{#if catalogo.hayOfertas}
				<a href="/buscar?ofertas=1" class="hl-menu-item hl-destacada" onclick={cerrarMenu}>
					<Icon name="percent" size={20} />
					<span class="ts type-copy-16 flex-1">Ofertas</span>
					<Icon name="chevron-right" size={16} />
				</a>
			{/if}
			{#if catalogo.hayOutlet}
				<a href="/buscar?outlet=1" class="hl-menu-item hl-destacada" onclick={cerrarMenu}>
					<Icon name="tag" size={20} />
					<span class="ts type-copy-16 flex-1">Outlet</span>
					<Icon name="chevron-right" size={16} />
				</a>
			{/if}
			{#each catalogo.categoriasVisibles as c (c.slug)}
				<button
					type="button"
					class="hl-menu-item"
					data-categoria={c.slug}
					onclick={() => entrar(c.slug)}
				>
					<Icon name={c.icono} size={20} />
					<span class="ts type-copy-16 flex-1">{c.nombre}</span>
					<Icon name="chevron-right" size={16} />
				</button>
			{/each}
			<a href="/buscar" class="hl-menu-item" onclick={cerrarMenu}>
				<Icon name="layout-grid" size={20} />
				<span class="ts type-copy-16 flex-1">Todos los productos</span>
				<Icon name="chevron-right" size={16} />
			</a>
			<a href="/categorias" class="hl-menu-item" onclick={cerrarMenu}>
				<Icon name="list-tree" size={20} />
				<span class="ts type-copy-16 flex-1">Ver todas las categorías</span>
				<Icon name="chevron-right" size={16} />
			</a>
			<button type="button" class="hl-menu-item" onclick={alternarTema}>
				{#if oscuro}<Icon name="sun" size={20} />{:else}<Icon name="moon" size={20} />{/if}
				<span class="ts type-copy-16 flex-1">{oscuro ? 'Modo claro' : 'Modo oscuro'}</span>
			</button>
		</nav>
	{/if}
</Drawer>

<style>
	.hl-encabezado {
		position: sticky;
		top: 0;
		z-index: 30;
		background: color-mix(in srgb, var(--color-background-100) 88%, transparent);
		backdrop-filter: saturate(1.4) blur(14px);
		border-bottom: 1px solid var(--color-gray-200);
	}
	.hl-fila {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--ts-space-base);
		max-width: 1280px;
		margin: 0 auto;
		padding: var(--ts-space-half) var(--ts-space-base);
	}
	.hl-marca {
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		color: inherit;
		text-decoration: none;
	}
	.hl-buscador {
		position: relative;
		max-width: 680px;
		width: 100%;
		justify-self: center;
	}
	/* En el celular el DS recorta el dato de la derecha («$ 84.99…»): un precio va siempre entero y
	   lo que se acorta es el nombre. */
	.hl-buscador :global([data-select-option-meta]) {
		flex-shrink: 0;
		max-width: none;
	}
	.hl-menu {
		display: none;
	}
	.hl-menu-lista {
		display: flex;
		flex-direction: column;
	}
	.hl-menu-item {
		width: 100%;
		background: none;
		border: 0;
		border-bottom: 1px solid var(--color-gray-200);
		font: inherit;
		text-align: start;
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		min-height: 52px;
		padding: 0 var(--ts-space-half);
		color: inherit;
		text-decoration: none;
	}
	.hl-menu-item[aria-current='page'] {
		font-weight: 600;
	}
	.hl-acciones {
		display: flex;
		align-items: center;
		gap: var(--ts-space-quarter);
	}
	.hl-destacada {
		color: var(--color-danger-900);
	}
	/* Celular: el buscador baja a su propia fila, a todo el ancho. */
	@media (max-width: 767px) {
		.hl-fila {
			grid-template-columns: auto minmax(0, 1fr) auto;
			gap: var(--ts-space-half);
		}
		.hl-menu {
			display: block;
		}
		/* En el celular las categorías van en el panel lateral, y el modo claro/oscuro también. */
		.hl-solo-escritorio,
		.hl-tema {
			display: none;
		}
		.hl-buscador {
			grid-column: 1 / -1;
			grid-row: 2;
			max-width: none;
		}
		.hl-marca-texto,
		.hl-carrito-texto,
		.hl-cuenta-texto {
			display: none;
		}
	}
</style>
