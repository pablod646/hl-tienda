<script lang="ts">
	import { rutaCategoria } from '$lib/rutas';
	// La barra de categorías del escritorio: Ofertas y Outlet, las categorías que entran en una
	// línea (en el orden de HL) y «Más categorías», siempre última, que abre un panel con TODAS:
	// a la izquierda se señala una categoría y a la derecha están sus subcategorías.
	// Lo que no entra en la línea baja y queda oculto por CSS (sin parpadeo al cargar); un
	// ResizeObserver sólo le pone `inert` para que el teclado no caiga en un enlace que no se ve.
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { Button, Icon } from '@taishods/ui';
	import { catalogo, productosTexto } from '$lib/catalogo.svelte';

	// @taisho-icons: chevron-up, chevron-down, drill, hammer, ruler, gauge, droplets, shield-check, briefcase-business, wrench, package, paint-roller, house, car, sprout

	let abierto = $state(false);
	let senalada = $state('');
	let lista = $state<HTMLUListElement>();
	let mas = $state<HTMLElement>();
	let panel = $state<HTMLDivElement>();

	let categorias = $derived(catalogo.categoriasVisibles);
	let actual = $derived(categorias.find((c) => c.slug === senalada) ?? categorias[0]);
	let subs = $derived(
		(actual?.subs ?? [])
			.map((s) => ({ ...s, n: catalogo.cuantosPorSub.get(`${actual!.slug}/${s.slug}`) ?? 0 }))
			.filter((s) => s.n > 0)
	);
	const enCategoria = (slug: string) => page.url.searchParams.get('cat') === slug;

	// Las pills que quedaron en la segunda línea (ocultas) no reciben foco.
	$effect(() => {
		if (!lista) return;
		const ul = lista;
		const marcar = () => {
			// La primera fila es la de la primera pill: lo que queda más abajo no se ve.
			const arriba = (ul.firstElementChild as HTMLElement | null)?.offsetTop ?? 0;
			for (const li of ul.children)
				(li as HTMLElement).inert = (li as HTMLElement).offsetTop > arriba;
		};
		// Después del reacomodo: en el mismo cuadro las pills todavía pueden estar donde estaban.
		const obs = new ResizeObserver(() => requestAnimationFrame(marcar));
		obs.observe(ul);
		const alCambiar = () => requestAnimationFrame(marcar);
		addEventListener('resize', alCambiar);
		void categorias.length;
		marcar();
		return () => {
			obs.disconnect();
			removeEventListener('resize', alCambiar);
		};
	});

	function abrir(enfocar = false) {
		senalada = page.url.searchParams.get('cat') ?? '';
		if (!categorias.some((c) => c.slug === senalada)) senalada = categorias[0]?.slug ?? '';
		abierto = true;
		if (enfocar)
			queueMicrotask(() =>
				panel?.querySelector<HTMLElement>('[data-columna="izq"] [aria-current]')?.focus()
			);
	}
	function cerrar(devolverFoco = false) {
		clearTimeout(espera);
		abierto = false;
		if (devolverFoco) mas?.querySelector('button')?.focus();
	}
	afterNavigate(() => (abierto = false));

	function teclaMas(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			abrir(true);
		}
	}
	// Al pasar el mouse se señala con una pausa: cruzar la lista en diagonal no cambia nada.
	let espera: ReturnType<typeof setTimeout> | undefined;
	const senalarLuego = (slug: string) => {
		clearTimeout(espera);
		espera = setTimeout(() => (senalada = slug), 150);
	};
	const cancelar = () => clearTimeout(espera);

	function mover(e: KeyboardEvent, columna: 'izq' | 'der') {
		const items = [
			...(panel?.querySelectorAll<HTMLElement>(`[data-columna="${columna}"] [data-item]`) ?? [])
		];
		const i = items.indexOf(e.currentTarget as HTMLElement);
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
		} else if (e.key === 'ArrowRight' && columna === 'izq') {
			e.preventDefault();
			panel?.querySelector<HTMLElement>('[data-columna="der"] [data-item]')?.focus();
		} else if (e.key === 'ArrowLeft' && columna === 'der') {
			e.preventDefault();
			panel?.querySelector<HTMLElement>('[data-columna="izq"] [aria-current]')?.focus();
		}
	}

	function afuera(e: PointerEvent) {
		if (!abierto) return;
		const t = e.target as Node;
		if (!panel?.contains(t) && !mas?.contains(t)) cerrar();
	}
	// Escape cierra sólo si el foco está en el panel o en «Más» (no le roba el foco al buscador).
	function escape(e: KeyboardEvent) {
		if (!abierto || e.key !== 'Escape') return;
		const foco = document.activeElement;
		const adentro = !!foco && (!!panel?.contains(foco) || !!mas?.contains(foco));
		cerrar(adentro);
	}
	// Salir del panel con Tab lo cierra.
	function salida(e: FocusEvent) {
		const a = e.relatedTarget as Node | null;
		if (a && !panel?.contains(a) && !mas?.contains(a)) cerrar();
	}
	$effect(() => () => clearTimeout(espera));
</script>

<svelte:window onpointerdown={afuera} onkeydown={escape} />

<nav class="ts flex items-center gap-quarter hl-barra" aria-label="Categorías">
	{#if catalogo.hayOfertas || catalogo.hayOutlet}
		{#if catalogo.hayOfertas}
			<a href="/buscar?ofertas=1" class="hl-categoria hl-destacada">Ofertas</a>
		{/if}
		{#if catalogo.hayOutlet}
			<a href="/buscar?outlet=1" class="hl-categoria hl-destacada">Outlet</a>
		{/if}
		<span class="ts w-1 h-16 bg-gray-300 flex-none" aria-hidden="true"></span>
	{/if}
	<ul
		class="ts flex flex-wrap flex-1 min-w-0 overflow-hidden gap-quarter hl-una-linea"
		bind:this={lista}
	>
		{#each categorias as c (c.slug)}
			<li>
				<a
					href={rutaCategoria(c.slug)}
					class="hl-categoria"
					aria-current={enCategoria(c.slug) ? 'page' : undefined}
				>
					{c.nombre}
				</a>
			</li>
		{/each}
	</ul>
	{#if categorias.length > 0}
		<div class="ts flex-none" bind:this={mas}>
			<Button
				variant="ghost"
				size="sm"
				shape="pill"
				aria-expanded={abierto}
				aria-controls={abierto ? 'panel-categorias' : undefined}
				onclick={() => (abierto ? cerrar() : abrir())}
				onkeydown={teclaMas}
			>
				Más categorías
				{#snippet suffix()}<Icon
						name={abierto ? 'chevron-up' : 'chevron-down'}
						size={16}
					/>{/snippet}
			</Button>
		</div>
	{/if}

	{#if abierto && actual}
		<div
			id="panel-categorias"
			role="region"
			aria-label="Todas las categorías"
			class="ts bg-background-100 border-b-gray-200 shadow-lg hl-panel"
			bind:this={panel}
			onfocusout={salida}
		>
			<div class="ts grid grid-cols-menu hl-panel-cuerpo">
				<ul class="ts flex flex-col p-half border-e-gray-200 hl-columna" data-columna="izq">
					{#each categorias as c (c.slug)}
						<li>
							<button
								type="button"
								data-item
								class="ts flex items-center gap-half w-full min-h-40 px-half radius-md type-label-14 align-start hover:bg-gray-100 focus-visible:bg-gray-100 data-activa:bg-gray-100 data-activa:type-label-14-strong"
								data-activa={actual.slug === c.slug ? '' : undefined}
								aria-current={actual.slug === c.slug ? 'true' : undefined}
								onpointerenter={() => senalarLuego(c.slug)}
								onpointerleave={cancelar}
								onfocus={() => (senalada = c.slug)}
								onclick={() => (senalada = c.slug)}
								onkeydown={(e) => mover(e, 'izq')}
							>
								<Icon name={c.icono} size={18} />
								<span class="ts flex-1 min-w-0">{c.nombre}</span>
								<Icon name="chevron-right" size={16} />
							</button>
						</li>
					{/each}
				</ul>
				<div class="ts flex flex-col gap-half p-base min-w-0 hl-columna" data-columna="der">
					<a
						href={rutaCategoria(actual.slug)}
						data-item
						class="ts flex items-center gap-half min-h-40 px-half radius-md type-heading-16 color-gray-1000 hover:bg-gray-100 focus-visible:bg-gray-100"
						onkeydown={(e) => mover(e, 'der')}
					>
						<span class="ts flex-1 min-w-0">Ver todo en {actual.nombre}</span>
						<span class="ts type-copy-14 color-gray-900 tabular-nums">
							{productosTexto(catalogo.cuantosPorCategoria.get(actual.slug) ?? 0)}
						</span>
						<Icon name="arrow-right" size={16} />
					</a>
					{#if subs.length > 0}
						<ul class="ts grid grid-cols-1 lg:grid-cols-2 gap-x-base">
							{#each subs as s (s.slug)}
								<li>
									<a
										href={rutaCategoria(actual.slug, s.slug)}
										data-item
										class="ts flex items-center justify-between gap-half min-h-40 px-half radius-md type-copy-14 color-gray-1000 hover:bg-gray-100 focus-visible:bg-gray-100"
										onkeydown={(e) => mover(e, 'der')}
									>
										<span class="ts min-w-0">{s.nombre}</span>
										<span class="ts color-gray-900 tabular-nums">{s.n}</span>
									</a>
								</li>
							{/each}
						</ul>
					{/if}
					<a
						href="/categorias"
						class="ts flex items-center gap-half mt-auto pt-half type-label-14 color-gray-900 hover:color-gray-1000"
					>
						<Icon name="list-tree" size={16} />
						Ver todas las categorías
					</a>
				</div>
			</div>
		</div>
	{/if}
</nav>

<style>
	.hl-barra {
		position: relative;
		max-width: 1280px;
		margin: 0 auto;
		padding: 0 var(--ts-space-base) var(--ts-space-half);
	}
	/* Una sola línea de pills: lo que no entra baja y queda fuera de la vista. */
	.hl-una-linea {
		height: 30px;
		align-content: flex-start;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hl-categoria {
		display: block;
		padding: 6px 12px;
		border-radius: 999px;
		font-size: 13px;
		font-weight: 500;
		line-height: 18px;
		color: var(--color-gray-900);
		text-decoration: none;
		white-space: nowrap;
	}
	.hl-categoria:hover,
	.hl-categoria[aria-current='page'] {
		background: var(--color-gray-100);
		color: var(--color-gray-1000);
	}
	.hl-destacada {
		color: var(--color-danger-900);
	}
	/* El panel cuelga del encabezado, a todo el ancho de la barra. */
	.hl-panel {
		position: absolute;
		top: 100%;
		left: var(--ts-space-base);
		right: var(--ts-space-base);
		z-index: 40;
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-xl);
	}
	/* Una fila del alto del panel: así cada columna hace su propio scroll. */
	.hl-panel-cuerpo {
		max-height: calc(100vh - 140px);
		grid-template-rows: minmax(0, 1fr);
	}
	.hl-columna {
		overflow-y: auto;
		margin: 0;
		list-style: none;
	}
	.hl-columna ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hl-panel a {
		text-decoration: none;
	}
</style>
