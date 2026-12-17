<script lang="ts">
	// Encabezado: el buscador es el centro, siempre visible, con sugerencias mientras se escribe.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Badge, Button, Drawer, Icon, Input } from '@taishods/ui';
	import { catalogo, imagenes, productosTexto } from '$lib/catalogo.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { formatPrecio } from '$lib/precio';
	import { buscar, marcaYModelo } from '$lib/sku';
	import MenuCategorias from './MenuCategorias.svelte';

	// @taisho-icons: drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout

	let consulta = $state(page.url.searchParams.get('q') ?? '');
	let foco = $state(false);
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

	let sugeridos = $derived(
		consulta.trim().length >= 2 ? buscar(catalogo.visibles, consulta).slice(0, 5) : []
	);
	let categoriasSugeridas = $derived(
		consulta.trim().length >= 2
			? catalogo.categoriasVisibles.filter((c) =>
					c.nombre.toLowerCase().includes(consulta.trim().toLowerCase())
				)
			: []
	);
	// Sin catálogo no se sugiere nada: diría «no encontramos» de algo que quizás está.
	let abierto = $derived(foco && consulta.trim().length >= 2 && !catalogo.caido);

	function enviar(e: SubmitEvent) {
		e.preventDefault();
		foco = false;
		goto(`/buscar?q=${encodeURIComponent(consulta.trim())}`);
	}
	// El blur llega antes que el clic en una sugerencia: se cierra recién después.
	const cerrarLuego = () => setTimeout(() => (foco = false), 150);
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

		<form class="hl-buscador" role="search" onsubmit={enviar}>
			<Input
				type="text"
				enterkeyhint="search"
				clearable
				size="lg"
				ariaLabel="Buscar productos"
				placeholder="Buscá por producto, marca o modelo"
				bind:value={consulta}
				onfocus={() => (foco = true)}
				onblur={cerrarLuego}
				autocomplete="off"
			>
				{#snippet prefix()}<Icon name="search" size={18} />{/snippet}
			</Input>
			{#if abierto}
				<div class="hl-sugerencias">
					{#each categoriasSugeridas as c (c.slug)}
						<a href={`/buscar?cat=${c.slug}`} class="hl-sugerencia">
							<Icon name={c.icono} size={18} />
							<span class="ts type-copy-14">En <strong>{c.nombre}</strong></span>
						</a>
					{/each}
					{#each sugeridos as p (p.slug)}
						<a href={`/p/${p.slug}`} class="hl-sugerencia">
							<img src={imagenes(p)[0]} alt="" width="40" height="40" />
							<span class="ts flex flex-col min-w-0 flex-1">
								<span class="ts type-copy-14 truncate">{p.titulo}</span>
								<span class="ts type-label-12 color-subtle">{marcaYModelo(p)}</span>
							</span>
							<span class="ts type-label-14-strong">{formatPrecio(p.precio)}</span>
						</a>
					{:else}
						{#if categoriasSugeridas.length === 0}
							<p class="ts type-copy-14 color-subtle p-half">
								No encontramos «{consulta.trim()}». Probá con la marca o el modelo.
							</p>
						{/if}
					{/each}
					{#if sugeridos.length > 0}
						<a
							href={`/buscar?q=${encodeURIComponent(consulta.trim())}`}
							class="hl-sugerencia hl-todos"
						>
							<span class="ts type-label-14">Ver todos los resultados</span>
							<Icon name="arrow-right" size={16} />
						</a>
					{/if}
				</div>
			{/if}
		</form>

		<div class="hl-acciones">
			<Button
				variant="ghost"
				shape="square"
				aria-label={oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
				onclick={alternarTema}
			>
				{#if oscuro}<Icon name="sun" size={20} />{:else}<Icon name="moon" size={20} />{/if}
			</Button>
			<Button variant="ghost" shape="square" aria-label="Mi cuenta" href="/cuenta">
				<Icon name="user" size={20} />
			</Button>
			<Button
				variant="secondary"
				aria-label={catalogo.caido ? 'Carrito' : `Carrito, ${productosTexto(carrito.unidades)}`}
				onclick={() => (carrito.abierto = true)}
			>
				{#snippet prefix()}<Icon name="shopping-cart" size={18} />{/snippet}
				<span class="hl-carrito-texto">Carrito</span>
				{#if carrito.unidades > 0}
					<Badge variant="danger" fill="solid" size="sm">{carrito.unidades}</Badge>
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
			<a href={`/buscar?cat=${categoriaNivel2.slug}`} class="hl-menu-item" onclick={cerrarMenu}>
				<span class="ts type-label-16 flex-1">Ver todo</span>
				<span class="ts type-copy-14 color-gray-900 tabular-nums">
					{catalogo.cuantosPorCategoria.get(categoriaNivel2.slug) ?? 0}
				</span>
				<Icon name="chevron-right" size={16} />
			</a>
			{#each subsNivel2 as s (s.slug)}
				<a
					href={`/buscar?cat=${categoriaNivel2.slug}&sub=${s.slug}`}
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
	.hl-sugerencias {
		position: absolute;
		z-index: 10;
		top: calc(100% + 6px);
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		padding: var(--ts-space-quarter);
		background: var(--color-background-100);
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-xl);
		box-shadow: var(--ts-shadow-lg);
	}
	.hl-sugerencia {
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		padding: var(--ts-space-half);
		border-radius: var(--ts-radius-lg);
		color: inherit;
		text-decoration: none;
	}
	.hl-sugerencia:hover,
	.hl-sugerencia:focus-visible {
		background: var(--color-gray-100);
	}
	.hl-sugerencia img {
		border-radius: var(--ts-radius-md);
		flex: none;
	}
	.hl-todos {
		justify-content: space-between;
		border-top: 1px solid var(--color-gray-200);
		border-radius: 0 0 var(--ts-radius-lg) var(--ts-radius-lg);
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
		/* En el celular las categorías van en el panel lateral. */
		.hl-solo-escritorio {
			display: none;
		}
		.hl-buscador {
			grid-column: 1 / -1;
			grid-row: 2;
			max-width: none;
		}
		.hl-marca-texto,
		.hl-carrito-texto {
			display: none;
		}
	}
</style>
