<script lang="ts">
	// Listado y resultados de búsqueda. Los filtros viven en la URL: se puede compartir el enlace
	// y el botón Atrás del navegador deshace el último filtro.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		Breadcrumbs,
		Button,
		CardGrid,
		Checkbox,
		Drawer,
		EmptyState,
		Icon,
		Select,
		Tag
	} from '@taishods/ui';
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import { catalogo } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import { formatPrecio, pctOferta } from '$lib/precio';
	import { origenDe, rutaCategoria } from '$lib/sitio';
	import { buscar } from '$lib/sku';

	const RANGOS = [
		{ id: '0-20000', nombre: 'Hasta $ 20.000', min: 0, max: 20000 },
		{ id: '20000-80000', nombre: '$ 20.000 a $ 80.000', min: 20000, max: 80000 },
		{ id: '80000-200000', nombre: '$ 80.000 a $ 200.000', min: 80000, max: 200000 },
		{ id: '200000-', nombre: 'Más de $ 200.000', min: 200000, max: Infinity }
	];
	const ORDENES = [
		{ value: 'relevancia', label: 'Más relevantes' },
		{ value: 'vendidos', label: 'Más vendidos' },
		{ value: 'menor', label: 'Menor precio' },
		{ value: 'mayor', label: 'Mayor precio' }
	];

	let sp = $derived(page.url.searchParams);
	let q = $derived(sp.get('q') ?? '');
	let cat = $derived(sp.get('cat') ?? '');
	let sub = $derived(sp.get('sub') ?? '');
	let marcas = $derived(sp.getAll('marca'));
	let rango = $derived(sp.get('precio') ?? '');
	let orden = $derived(sp.get('orden') ?? 'relevancia');
	const marca = (clave: string) => sp.get(clave) === '1';

	function cambiar(fn: (p: URLSearchParams) => void) {
		const nuevo = new URLSearchParams(sp);
		fn(nuevo);
		goto(`/buscar?${nuevo}`, { keepFocus: true, noScroll: true });
	}
	const alternar = (clave: string, valor: string) =>
		cambiar((p) => {
			const actuales = p.getAll(clave);
			p.delete(clave);
			for (const v of actuales.includes(valor)
				? actuales.filter((x) => x !== valor)
				: [...actuales, valor])
				p.append(clave, v);
		});
	const poner = (clave: string, valor: string | null) =>
		cambiar((p) => (valor ? p.set(clave, valor) : p.delete(clave)));

	// El envío gratis lo define HL; con 0 no hay, y el filtro no se ofrece.
	let gratisDesde = $derived(catalogo.envioGratisDesde);
	let base = $derived(buscar(catalogo.visibles, q));
	let resultados = $derived.by(() => {
		const r = RANGOS.find((x) => x.id === rango);
		const lista = base.filter(
			(p) =>
				(!cat || p.categoria === cat) &&
				(!sub || p.sub === sub) &&
				(marcas.length === 0 || marcas.includes(p.marca)) &&
				(!r || (p.precio >= r.min && p.precio < r.max)) &&
				(!marca('ofertas') || pctOferta(p) !== null) &&
				(!marca('outlet') || !!p.outlet || !!p.liquidacion) &&
				(!marca('mayorista') || (p.niveles?.length ?? 0) > 0) &&
				(!marca('gratis') || !gratisDesde || p.precio >= gratisDesde)
		);
		if (orden === 'menor') return [...lista].sort((a, b) => a.precio - b.precio);
		if (orden === 'mayor') return [...lista].sort((a, b) => b.precio - a.precio);
		if (orden === 'vendidos') return [...lista].sort((a, b) => b.vendidos - a.vendidos);
		return lista;
	});

	// Cuántos resultados daría cada opción: una opción que da cero se ve, pero apagada.
	const cuenta = (fn: (p: Producto) => boolean) => base.filter(fn).length;

	// Lo aplicado, como etiquetas que se quitan con un toque.
	let aplicados = $derived([
		...(cat
			? [
					{
						texto: catalogo.categoria(cat)?.nombre ?? cat,
						quitar: () => cambiar((p) => (p.delete('cat'), p.delete('sub')))
					}
				]
			: []),
		...(sub
			? [{ texto: catalogo.sub(cat, sub)?.nombre ?? sub, quitar: () => poner('sub', null) }]
			: []),
		...marcas.map((m) => ({ texto: m, quitar: () => alternar('marca', m) })),
		...(rango
			? [
					{
						texto: RANGOS.find((r) => r.id === rango)?.nombre ?? rango,
						quitar: () => poner('precio', null)
					}
				]
			: []),
		...(marca('ofertas') ? [{ texto: 'En oferta', quitar: () => poner('ofertas', null) }] : []),
		...(marca('outlet') ? [{ texto: 'Outlet', quitar: () => poner('outlet', null) }] : []),
		...(marca('mayorista')
			? [{ texto: 'Precio mayorista', quitar: () => poner('mayorista', null) }]
			: []),
		...(marca('gratis') && gratisDesde
			? [{ texto: 'Envío gratis', quitar: () => poner('gratis', null) }]
			: [])
	]);

	let titulo = $derived(
		q
			? `Resultados para «${q}»`
			: cat
				? (sub && catalogo.sub(cat, sub)?.nombre) || catalogo.categoria(cat)?.nombre || 'Productos'
				: marca('outlet')
					? 'Outlet'
					: marca('ofertas')
						? 'Ofertas'
						: 'Todos los productos'
	);
	let migas = $derived([
		{ label: 'Inicio', href: '/' },
		...(cat && q
			? [{ label: catalogo.categoria(cat)?.nombre ?? cat, href: `/buscar?cat=${cat}` }]
			: []),
		{ label: titulo, active: true }
	]);

	let filtrosAbiertos = $state(false);

	// ─── Para Google ───
	// Del buscador se indexa sólo el listado completo y cada categoría o subcategoría que
	// existe y muestra algo. Cualquier otra combinación (texto buscado, marca, precio, orden…)
	// son infinitas direcciones con los mismos productos: van con «noindex».
	let soloCategoria = $derived(
		[...sp.keys()].every((k) => k === 'cat' || k === 'sub') && (!sub || !!cat)
	);
	let seIndexa = $derived(
		soloCategoria &&
			resultados.length > 0 &&
			(!cat || !!catalogo.categoria(cat)) &&
			(!sub || !!catalogo.sub(cat, sub))
	);
	let canonica = $derived(origenDe(page.url) + (cat ? rutaCategoria(cat, sub) : '/buscar'));
	let bajada = $derived.by(() => {
		const de = [...new Set(resultados.map((p) => p.marca).filter(Boolean))].slice(0, 4);
		const cuantos = `${resultados.length} ${resultados.length === 1 ? 'producto' : 'productos'}`;
		return `${titulo} en Herramientas Litoral: ${cuantos}${de.length ? ` de ${de.join(', ')}` : ''}. Envío a todo el país, retiro en el local y precio por cantidad.`;
	});
</script>

<svelte:head>
	<title>{titulo} — Herramientas Litoral</title>
	{#if seIndexa}
		<link rel="canonical" href={canonica} />
		<meta name="description" content={bajada} />
	{:else}
		<meta name="robots" content="noindex, follow" />
	{/if}
</svelte:head>

{#snippet filtros()}
	<div class="ts flex flex-col gap-section">
		<fieldset class="hl-grupo">
			<legend class="ts type-label-14-strong">Categoría</legend>
			{#each catalogo.categoriasVisibles as c (c.slug)}
				{@const n = cuenta((p) => p.categoria === c.slug)}
				<button
					type="button"
					class="hl-opcion"
					class:activa={cat === c.slug}
					disabled={n === 0}
					onclick={() => poner('cat', cat === c.slug ? null : c.slug)}
				>
					<span>{c.nombre}</span><span class="ts color-subtle">{n}</span>
				</button>
			{/each}
		</fieldset>

		<fieldset class="hl-grupo">
			<legend class="ts type-label-14-strong">Marca</legend>
			{#each catalogo.marcas as m (m)}
				<Checkbox
					label={`${m} (${cuenta((p) => p.marca === m)})`}
					checked={marcas.includes(m)}
					onchange={() => alternar('marca', m)}
				/>
			{/each}
		</fieldset>

		<fieldset class="hl-grupo">
			<legend class="ts type-label-14-strong">Precio</legend>
			{#each RANGOS as r (r.id)}
				{@const n = cuenta((p) => p.precio >= r.min && p.precio < r.max)}
				<button
					type="button"
					class="hl-opcion"
					class:activa={rango === r.id}
					disabled={n === 0}
					onclick={() => poner('precio', rango === r.id ? null : r.id)}
				>
					<span>{r.nombre}</span><span class="ts color-subtle">{n}</span>
				</button>
			{/each}
		</fieldset>

		<fieldset class="hl-grupo">
			<legend class="ts type-label-14-strong">Beneficios</legend>
			<Checkbox
				label="En oferta"
				checked={marca('ofertas')}
				onchange={(v) => poner('ofertas', v ? '1' : null)}
			/>
			<Checkbox
				label="Precio mayorista"
				checked={marca('mayorista')}
				onchange={(v) => poner('mayorista', v ? '1' : null)}
			/>
			{#if gratisDesde}
				<Checkbox
					label="Envío gratis"
					checked={marca('gratis')}
					onchange={(v) => poner('gratis', v ? '1' : null)}
				/>
			{/if}
			<Checkbox
				label="Outlet"
				checked={marca('outlet')}
				onchange={(v) => poner('outlet', v ? '1' : null)}
			/>
		</fieldset>
	</div>
{/snippet}

<div class="ts flex flex-col gap-base">
	<Breadcrumbs items={migas} />

	<div class="ts flex flex-wrap items-end justify-between gap-base">
		<div>
			<h1 class="ts type-heading-32">{titulo}</h1>
			<p class="ts type-copy-14 color-subtle" aria-live="polite">
				{resultados.length}
				{resultados.length === 1 ? 'producto' : 'productos'}
				{#if gratisDesde && (marca('gratis') || resultados.some((p) => p.precio >= gratisDesde))}
					· envío gratis desde {formatPrecio(gratisDesde)}
				{/if}
			</p>
		</div>
		<div class="ts flex items-center gap-half">
			<Button variant="secondary" class="md:hidden" onclick={() => (filtrosAbiertos = true)}>
				{#snippet prefix()}<Icon name="sliders-horizontal" size={16} />{/snippet}
				Filtros{aplicados.length ? ` (${aplicados.length})` : ''}
			</Button>
			<div class="hl-orden">
				<Select
					aria-label="Ordenar por"
					options={ORDENES}
					value={orden}
					onchange={(v) => poner('orden', v === 'relevancia' ? null : String(v))}
				/>
			</div>
		</div>
	</div>

	{#if aplicados.length > 0}
		<div class="ts flex flex-wrap items-center gap-quarter">
			{#each aplicados as a (a.texto)}
				<Tag dismissible onclose={a.quitar} closeLabel={`Quitar ${a.texto}`}>{a.texto}</Tag>
			{/each}
			<Button
				variant="ghost"
				size="sm"
				onclick={() => goto(q ? `/buscar?q=${encodeURIComponent(q)}` : '/buscar')}
			>
				Limpiar todo
			</Button>
		</div>
	{/if}

	<div class="hl-listado">
		<aside class="hl-lateral" aria-label="Filtros">{@render filtros()}</aside>
		<div class="ts min-w-0">
			{#if resultados.length === 0 && marca('ofertas') && !catalogo.hayOfertas}
				<EmptyState
					icon="percent"
					title="Ahora no hay ofertas"
					description="Cuando haya una, la vas a ver acá. Mientras tanto, mirá el catálogo."
				>
					{#snippet actions()}
						<Button variant="primary" href="/buscar">Ver el catálogo</Button>
					{/snippet}
				</EmptyState>
			{:else if resultados.length === 0}
				<EmptyState
					icon="search-x"
					title="No encontramos productos con esos filtros"
					description="Probá quitando algún filtro, o buscá por la marca o el modelo."
				>
					{#snippet actions()}
						<Button variant="secondary" href="/buscar">Ver todos los productos</Button>
					{/snippet}
				</EmptyState>
			{:else}
				<!-- Columnas fijas: con auto-fit, un único resultado se estira a todo el ancho. -->
				<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
					{#each resultados as p (p.slug)}
						<ProductoCard producto={p} />
					{/each}
				</CardGrid>
			{/if}
		</div>
	</div>
</div>

<Drawer bind:open={filtrosAbiertos} side="left" size="sm" title="Filtros">
	{@render filtros()}
	{#snippet footer()}
		<Button variant="primary" class="w-full" onclick={() => (filtrosAbiertos = false)}>
			Ver {resultados.length}
			{resultados.length === 1 ? 'producto' : 'productos'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.hl-listado {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		gap: var(--ts-space-double);
		align-items: start;
	}
	.hl-lateral {
		position: sticky;
		top: 132px;
		max-height: calc(100dvh - 148px);
		overflow-y: auto;
		/* Al hacer scroll propio, el panel recorta lo que sobresale: la casilla y su anillo de foco
		   quedaban cortados contra el borde. El relleno les da lugar y el margen negativo conserva
		   la alineación con el título. */
		padding: 4px var(--ts-space-half) 4px 12px;
		margin: -4px 0 -4px -12px;
	}
	.hl-orden {
		min-width: 190px;
	}
	.hl-grupo {
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-quarter);
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	.hl-grupo legend {
		padding: 0 0 var(--ts-space-half);
	}
	.hl-opcion {
		display: flex;
		justify-content: space-between;
		gap: var(--ts-space-half);
		padding: 6px 10px;
		margin: 0 -10px;
		border: 0;
		border-radius: var(--ts-radius-md);
		background: none;
		color: var(--color-gray-900);
		font: inherit;
		font-size: 14px;
		text-align: start;
		cursor: pointer;
	}
	.hl-opcion:hover:not(:disabled) {
		background: var(--color-gray-100);
	}
	.hl-opcion.activa {
		background: var(--color-gray-100);
		color: var(--color-gray-1000);
		font-weight: 600;
	}
	.hl-opcion:disabled {
		opacity: 0.45;
		cursor: default;
	}
	@media (max-width: 767px) {
		.hl-listado {
			grid-template-columns: minmax(0, 1fr);
		}
		.hl-lateral {
			display: none;
		}
	}
</style>
