<script lang="ts">
	// Listado y resultados de búsqueda. Los filtros viven en la URL: se puede compartir el enlace
	// y el botón Atrás del navegador deshace el último filtro.
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		Breadcrumbs,
		Button,
		CardGrid,
		Checkbox,
		CheckboxGroup,
		Drawer,
		EmptyState,
		Icon,
		Input,
		Radio,
		RadioGroup,
		Select,
		Slider,
		Tag
	} from '@taishods/ui';
	import ProductoCardDiferida from '$lib/components/ProductoCardDiferida.svelte';
	import type { Snapshot } from './$types';
	import { catalogo } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import {
		entraEnRango,
		escribirCampo,
		escribirRango,
		leerCampo,
		leerRango,
		manijas,
		paradasDePrecio,
		rangoDeCampos,
		rangoDeManijas,
		textoRango,
		type RangoPrecio
	} from '$lib/filtroPrecio';
	import { formatPrecio, pctOferta } from '$lib/precio';
	import { origenDe, rutaCategoria } from '$lib/sitio';
	import { buscar } from '$lib/sku';

	const ORDENES = [
		{ value: 'relevancia', label: 'Más relevantes' },
		{ value: 'vendidos', label: 'Más vendidos' },
		{ value: 'menor', label: 'Menor precio' },
		{ value: 'mayor', label: 'Mayor precio' }
	];

	let sp = $derived(page.url.searchParams);
	let q = $derived(sp.get('q') ?? '');
	let cat = $derived(sp.get('cat') ?? '');
	/** Las subcategorías elegidas (de la categoría elegida): se suman, como las marcas. */
	let subs = $derived(cat ? sp.getAll('sub') : []);
	/** La única subcategoría elegida, para el título y la dirección que indexa Google. */
	let sub = $derived(subs.length === 1 ? subs[0] : '');
	let marcas = $derived(sp.getAll('marca'));
	let rango = $derived(leerRango(sp.get('precio') ?? ''));
	// El orden elegido acompaña la visita: los enlaces de categoría del encabezado, del menú o de la
	// ficha llevan a /buscar sin él. Se recuerda en la sesión y se usa cuando la dirección no trae
	// uno (la dirección no cambia: lo que se comparte y lo que indexa Google siguen igual).
	const CLAVE_ORDEN = 'hl.orden';
	let ordenRecordado = $state(browser ? sessionStorage.getItem(CLAVE_ORDEN) : null);
	let orden = $derived(sp.get('orden') ?? ordenRecordado ?? 'relevancia');
	const elegirOrden = (v: string) => {
		ordenRecordado = v;
		sessionStorage.setItem(CLAVE_ORDEN, v);
		poner('orden', v === 'relevancia' ? null : v);
	};
	const marca = (clave: string) => sp.get(clave) === '1';

	function cambiar(fn: (p: URLSearchParams) => void, replaceState = false) {
		const nuevo = new URLSearchParams(sp);
		fn(nuevo);
		goto(`/buscar?${nuevo}`, { keepFocus: true, noScroll: true, replaceState });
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
	// Los beneficios: cada uno, qué productos cumple.
	const BENEFICIOS = {
		ofertas: (p: Producto) => pctOferta(p) !== null,
		mayorista: (p: Producto) => (p.niveles?.length ?? 0) > 0,
		gratis: (p: Producto) => !gratisDesde || p.precio >= gratisDesde,
		outlet: (p: Producto) => !!p.outlet || !!p.liquidacion
	};
	type Beneficio = keyof typeof BENEFICIOS;
	type Grupo = 'categoria' | 'sub' | 'marca' | 'precio' | Beneficio;
	/** Si pasa los filtros puestos. `sin`: el filtro que no se mira, para contar sus opciones. */
	const pasa = (p: Producto, sin?: Grupo) =>
		(sin === 'categoria' || !cat || p.categoria === cat) &&
		// Contar otra categoría no mira las subcategorías: elegirla las suelta.
		(sin === 'sub' || sin === 'categoria' || subs.length === 0 || subs.includes(p.sub ?? '')) &&
		(sin === 'marca' || marcas.length === 0 || marcas.includes(p.marca)) &&
		(sin === 'precio' || entraEnRango(p.precio, rango)) &&
		(Object.keys(BENEFICIOS) as Beneficio[]).every(
			(b) => sin === b || !marca(b) || BENEFICIOS[b](p)
		);

	let resultados = $derived.by(() => {
		const lista = base.filter((p) => pasa(p));
		if (orden === 'menor') return [...lista].sort((a, b) => a.precio - b.precio);
		if (orden === 'mayor') return [...lista].sort((a, b) => b.precio - a.precio);
		if (orden === 'vendidos') return [...lista].sort((a, b) => b.vendidos - a.vendidos);
		return lista;
	});

	// Cuántos productos da cada opción con los demás filtros puestos: una que da cero se ve, pero
	// apagada (salvo la elegida, que se tiene que poder quitar).
	let paraCategoria = $derived(base.filter((p) => pasa(p, 'categoria')));
	let paraMarca = $derived(base.filter((p) => pasa(p, 'marca')));
	const cuantosBeneficio = (b: Beneficio) =>
		base.filter((p) => pasa(p, b) && BENEFICIOS[b](p)).length;

	// ─── Marcas ───
	// Las que dan 0 no se muestran (salvo las elegidas). Primero las elegidas y las 8 con más
	// productos; «Ver todas» abre la lista entera en orden alfabético, con buscador si es larga.
	const TOPE_MARCAS = 8;
	let todasLasMarcas = $state(false);
	let buscaMarca = $state('');
	let conteoMarcas = $derived(
		catalogo.marcas
			.map((m) => ({ m, n: paraMarca.filter((p) => p.marca === m).length }))
			.filter((x) => x.n > 0 || marcas.includes(x.m))
	);
	let marcasVisibles = $derived.by(() => {
		if (todasLasMarcas) {
			const t = buscaMarca.trim().toLowerCase();
			return conteoMarcas
				.filter((x) => !t || x.m.toLowerCase().includes(t))
				.sort((a, b) => a.m.localeCompare(b.m, 'es'));
		}
		const elegidas = conteoMarcas.filter((x) => marcas.includes(x.m));
		const resto = conteoMarcas
			.filter((x) => !marcas.includes(x.m))
			.sort((a, b) => b.n - a.n)
			.slice(0, TOPE_MARCAS);
		return [...elegidas, ...resto];
	});

	// ─── Categorías ───
	// La categoría es la navegación: una sola. Dentro de ella, sus subcategorías son un filtro más y
	// se pueden tildar varias (taladros y amoladoras), como las marcas.
	// Cambiar de categoría suelta las subcategorías: son de la anterior y no darían ningún resultado.
	const elegirCategoria = (c: string | null) =>
		cambiar((p) => {
			p.delete('cat');
			p.delete('sub');
			if (c) p.set('cat', c);
		});
	let subsDeCat = $derived(
		(catalogo.categoria(cat)?.subs ?? []).filter((s) =>
			catalogo.cuantosPorSub.get(`${cat}/${s.slug}`)
		)
	);
	let paraSub = $derived(base.filter((p) => pasa(p, 'sub')));

	// ─── Precio ───
	// La barra y los campos Desde / Hasta muestran lo mismo: arrastrar escribe los campos y escribir
	// mueve la manija. Se filtra al soltar la manija, con Enter o al salir del campo.
	let preciosPosibles = $derived(base.filter((p) => pasa(p, 'precio')).map((p) => p.precio));
	let precioMin = $derived(preciosPosibles.length ? Math.min(...preciosPosibles) : 0);
	let precioMax = $derived(preciosPosibles.length ? Math.max(...preciosPosibles) : 0);
	/** Lo escrito en los campos: sigue a la dirección hasta que se toca. */
	let desdeTxt = $derived(escribirCampo(rango.desde));
	let hastaTxt = $derived(escribirCampo(rango.hasta));
	let enCampos = $derived(rangoDeCampos(leerCampo(desdeTxt), leerCampo(hastaTxt)));
	// Un valor escrito a mano se suma como parada: el slider sólo se detiene en sus paradas.
	let paradas = $derived(paradasDePrecio(preciosPosibles, enCampos));
	let tramo = $derived<[number, number]>(manijas(enCampos, paradas));
	const ponerPrecio = (r: RangoPrecio) => {
		const nuevo = escribirRango(r);
		desdeTxt = escribirCampo(r.desde);
		hastaTxt = escribirCampo(r.hasta);
		if (nuevo === escribirRango(rango)) return;
		// Ajustar el precio varias veces es un solo paso para el botón Atrás.
		cambiar((p) => (nuevo ? p.set('precio', nuevo) : p.delete('precio')), sp.has('precio'));
	};
	const arrastrar = (t: [number, number]) => {
		const r = rangoDeManijas(t, paradas);
		desdeTxt = escribirCampo(r.desde);
		hastaTxt = escribirCampo(r.hasta);
	};
	// Fuera de lo que hay (menos que el más barato, más que el más caro) es lo mismo que sin límite.
	const aplicarCampos = () =>
		ponerPrecio({
			desde: enCampos.desde && enCampos.desde > precioMin ? enCampos.desde : null,
			hasta: enCampos.hasta && enCampos.hasta < precioMax ? enCampos.hasta : null
		});
	const enterAplica = (e: KeyboardEvent) => {
		if (e.key === 'Enter') aplicarCampos();
	};

	// Lo aplicado, como etiquetas que se quitan con un toque.
	let aplicados = $derived([
		...(cat
			? [
					{
						clave: 'cat',
						texto: catalogo.categoria(cat)?.nombre ?? cat,
						quitar: () => elegirCategoria(null)
					}
				]
			: []),
		...subs.map((s) => ({
			clave: `sub-${s}`,
			texto: catalogo.sub(cat, s)?.nombre ?? s,
			quitar: () => alternar('sub', s)
		})),
		...marcas.map((m) => ({ clave: `marca-${m}`, texto: m, quitar: () => alternar('marca', m) })),
		...(escribirRango(rango)
			? [
					{
						clave: 'precio',
						texto: textoRango(rango),
						quitar: () => poner('precio', null)
					}
				]
			: []),
		...(marca('ofertas')
			? [{ clave: 'En oferta', texto: 'En oferta', quitar: () => poner('ofertas', null) }]
			: []),
		...(marca('outlet')
			? [{ clave: 'Outlet', texto: 'Outlet', quitar: () => poner('outlet', null) }]
			: []),
		...(marca('mayorista')
			? [
					{
						clave: 'Precio mayorista',
						texto: 'Precio mayorista',
						quitar: () => poner('mayorista', null)
					}
				]
			: []),
		...(marca('gratis') && gratisDesde
			? [{ clave: 'Envío gratis', texto: 'Envío gratis', quitar: () => poner('gratis', null) }]
			: [])
	]);

	let titulo = $derived(
		q
			? `Resultados para «${q}»`
			: cat
				? (subs.length === 2 && subs.map((s) => catalogo.sub(cat, s)?.nombre ?? s).join(' y ')) ||
					(sub && catalogo.sub(cat, sub)?.nombre) ||
					catalogo.categoria(cat)?.nombre ||
					'Productos'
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

	/** Saca los filtros; conserva lo buscado y el orden. */
	function limpiarFiltros() {
		const p = new URLSearchParams();
		if (q) p.set('q', q);
		if (orden !== 'relevancia') p.set('orden', orden);
		goto(`/buscar${p.size ? `?${p}` : ''}`, { keepFocus: true, noScroll: true });
	}

	let filtrosAbiertos = $state(false);

	// ─── Para Google ───
	// Del buscador se indexa sólo el listado completo y cada categoría o subcategoría que
	// existe y muestra algo. Cualquier otra combinación (texto buscado, marca, precio, orden…)
	// son infinitas direcciones con los mismos productos: van con «noindex».
	let soloCategoria = $derived(
		// Con varias subcategorías es una combinación más: no se indexa.
		[...sp.keys()].every((k) => k === 'cat' || k === 'sub') &&
			sp.getAll('sub').length <= 1 &&
			(!sp.has('sub') || !!cat)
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

	// Los resultados se dibujan de a tandas: la primera la arma también el servidor, y las
	// siguientes llegan solas al acercarse al final (o con «Ver más productos»). Cambiar un
	// filtro, el orden o la búsqueda vuelve a la primera tanda. Cuántas se veían se guarda por
	// filtro (`clave`), así que al volver de una ficha con Atrás se cae donde se estaba.
	const TANDA = 12;
	let tandas = $state({ clave: '', n: TANDA });
	let clave = $derived(page.url.search);
	let cuantas = $derived(tandas.clave === clave ? tandas.n : TANDA);
	let mostrados = $derived(resultados.slice(0, cuantas));
	let quedan = $derived(resultados.length - mostrados.length);
	const verMas = () => (tandas = { clave, n: cuantas + TANDA });

	export const snapshot: Snapshot<{ clave: string; n: number }> = {
		capture: () => ({ clave, n: cuantas }),
		restore: (v) => (tandas = v)
	};

	// Un marcador al pie de la grilla pide la tanda siguiente una pantalla antes de llegar.
	// Recién desde que la persona baja la página: al abrirla, mientras la grilla todavía no tomó
	// su alto, el pie puede quedar «cerca» y se pedirían tandas que nadie va a mirar.
	let pie = $state<HTMLDivElement>();
	let bajo = $state(false);
	$effect(() => {
		const alBajar = () => (bajo = true);
		window.addEventListener('scroll', alBajar, { once: true, passive: true });
		return () => window.removeEventListener('scroll', alBajar);
	});
	$effect(() => {
		// Se vuelve a armar con cada tanda: si el pie sigue cerca, pide la siguiente.
		void cuantas;
		if (!bajo || !pie || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver((e) => e[e.length - 1].isIntersecting && verMas(), {
			rootMargin: '100% 0px'
		});
		io.observe(pie);
		return () => io.disconnect();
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

{#snippet beneficio(clave: Beneficio, texto: string)}
	{@const n = cuantosBeneficio(clave)}
	<Checkbox
		label={`${texto} (${n})`}
		disabled={n === 0 && !marca(clave)}
		checked={marca(clave)}
		onchange={(v) => poner(clave, v ? '1' : null)}
	/>
{/snippet}

{#snippet categoria(valor: string, nombre: string, n: number)}
	<Radio value={valor} label={nombre} disabled={n === 0 && cat !== valor}>
		{#snippet suffix()}<span class="ts color-subtle tabular-nums">{n}</span>{/snippet}
	</Radio>
{/snippet}

<!-- `tactil`: en el panel del celular, con controles más grandes. -->
{#snippet filtros(tactil: boolean)}
	<div class="ts flex flex-col gap-section">
		<RadioGroup
			label="Categoría"
			size={tactil ? 'lg' : 'md'}
			bind:value={() => cat, (v) => elegirCategoria(v || null)}
		>
			{@render categoria('', 'Todas', paraCategoria.length)}
			{#each catalogo.categoriasVisibles as c (c.slug)}
				{@render categoria(
					c.slug,
					c.nombre,
					paraCategoria.filter((p) => p.categoria === c.slug).length
				)}
			{/each}
		</RadioGroup>

		{#if subsDeCat.length}
			<CheckboxGroup label={catalogo.categoria(cat)?.nombre ?? 'Tipo'} size={tactil ? 'lg' : 'md'}>
				{#each subsDeCat as s (s.slug)}
					{@const n = paraSub.filter((p) => p.sub === s.slug).length}
					<Checkbox
						label={`${s.nombre} (${n})`}
						disabled={n === 0 && !subs.includes(s.slug)}
						checked={subs.includes(s.slug)}
						onchange={() => alternar('sub', s.slug)}
					/>
				{/each}
			</CheckboxGroup>
		{/if}

		<div class="ts flex flex-col gap-half">
			<p class="ts type-label-14-strong">Precio</p>
			{#if preciosPosibles.length || escribirRango(rango)}
				{#if paradas.length >= 3}
					<!-- El aire de los costados es para que la manija no quede contra el borde del panel. -->
					<div class="ts px-4 pb-half">
						<Slider
							range
							size={tactil ? 'lg' : 'md'}
							ariaLabel="Precio"
							values={paradas}
							bind:value={tramo}
							valueFormat={formatPrecio}
							onchange={arrastrar}
							oncommit={(t) => ponerPrecio(rangoDeManijas(t, paradas))}
						/>
					</div>
				{/if}
				<div class="ts grid grid-cols-2 gap-half">
					<Input
						label="Desde"
						size={tactil ? 'lg' : 'sm'}
						inputmode="numeric"
						placeholder={escribirCampo(precioMin)}
						bind:value={desdeTxt}
						onkeydown={enterAplica}
						onblur={aplicarCampos}
					>
						{#snippet prefix()}${/snippet}
					</Input>
					<Input
						label="Hasta"
						size={tactil ? 'lg' : 'sm'}
						inputmode="numeric"
						placeholder={escribirCampo(precioMax)}
						bind:value={hastaTxt}
						onkeydown={enterAplica}
						onblur={aplicarCampos}
					>
						{#snippet prefix()}${/snippet}
					</Input>
				</div>
			{:else}
				<p class="ts type-copy-14 color-subtle">Sin productos con los otros filtros.</p>
			{/if}
		</div>

		{#if conteoMarcas.length}
			<CheckboxGroup label="Marca" size={tactil ? 'lg' : 'md'}>
				{#if todasLasMarcas && conteoMarcas.length > 15}
					<Input
						size={tactil ? 'lg' : 'sm'}
						ariaLabel="Buscar marca"
						placeholder="Buscar marca"
						clearable
						bind:value={buscaMarca}
					>
						{#snippet prefix()}<Icon name="search" size={16} />{/snippet}
					</Input>
				{/if}
				{#each marcasVisibles as { m, n } (m)}
					<Checkbox
						label={`${m} (${n})`}
						checked={marcas.includes(m)}
						onchange={() => alternar('marca', m)}
					/>
				{:else}
					<p class="ts type-copy-14 color-subtle">Ninguna marca con ese nombre.</p>
				{/each}
				{#if conteoMarcas.length > TOPE_MARCAS + marcas.length}
					<div>
						<Button
							variant="ghost"
							size="sm"
							onclick={() => {
								todasLasMarcas = !todasLasMarcas;
								buscaMarca = '';
							}}
						>
							{todasLasMarcas ? 'Ver menos' : `Ver todas las marcas (${conteoMarcas.length})`}
						</Button>
					</div>
				{/if}
			</CheckboxGroup>
		{/if}

		<CheckboxGroup label="Beneficios" size={tactil ? 'lg' : 'md'}>
			{@render beneficio('ofertas', 'En oferta')}
			{@render beneficio('mayorista', 'Precio mayorista')}
			{#if gratisDesde}{@render beneficio('gratis', 'Envío gratis')}{/if}
			{@render beneficio('outlet', 'Outlet')}
		</CheckboxGroup>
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
		<div class="ts flex items-center gap-half w-full md:w-auto">
			<Button variant="secondary" class="md:hidden" onclick={() => (filtrosAbiertos = true)}>
				{#snippet prefix()}<Icon name="sliders-horizontal" size={16} />{/snippet}
				Filtros{aplicados.length ? ` (${aplicados.length})` : ''}
			</Button>
			<div class="ts flex-1 md:flex-none md:w-192">
				<Select
					aria-label="Ordenar por"
					options={ORDENES}
					value={orden}
					onchange={(v) => elegirOrden(String(v))}
				/>
			</div>
		</div>
	</div>

	{#if aplicados.length > 0}
		<div class="ts flex flex-wrap items-center gap-quarter">
			{#each aplicados as a (a.clave)}
				<Tag dismissible onclose={a.quitar} closeLabel={`Quitar ${a.texto}`}>{a.texto}</Tag>
			{/each}
			<Button variant="ghost" size="sm" onclick={limpiarFiltros}>Limpiar filtros</Button>
		</div>
	{/if}

	<div class="ts grid grid-cols-1 md:grid-cols-filtros gap-double items-start">
		<aside class="ts max-md:hidden" aria-label="Filtros">{@render filtros(false)}</aside>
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
						{@const ultimo = aplicados.at(-1)}
						{#if ultimo}
							<Button variant="primary" onclick={ultimo.quitar}>Quitar {ultimo.texto}</Button>
							{#if aplicados.length > 1}
								<Button variant="secondary" onclick={limpiarFiltros}>Limpiar filtros</Button>
							{/if}
						{:else}
							<Button variant="secondary" href="/buscar">Ver todos los productos</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{:else}
				<!-- Columnas fijas: con auto-fit, un único resultado se estira a todo el ancho. -->
				<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
					{#each mostrados as p, i (p.slug)}
						<ProductoCardDiferida producto={p} inmediata={i < TANDA} />
					{/each}
				</CardGrid>
				{#if quedan > 0}
					<div bind:this={pie} class="ts flex justify-center pt-section">
						<Button variant="secondary" size="lg" onclick={verMas}>
							Ver más productos ({quedan === 1 ? 'queda 1' : `quedan ${quedan}`})
						</Button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>

<Drawer bind:open={filtrosAbiertos} side="left" size="sm" title="Filtros">
	{@render filtros(true)}
	{#snippet footer()}
		<div class="ts flex gap-half w-full">
			<Button variant="secondary" disabled={!aplicados.length} onclick={limpiarFiltros}>
				Limpiar
			</Button>
			<Button
				variant="primary"
				class="flex-1"
				disabled={!resultados.length}
				onclick={() => (filtrosAbiertos = false)}
			>
				{resultados.length
					? `Ver ${resultados.length} ${resultados.length === 1 ? 'producto' : 'productos'}`
					: 'Sin productos'}
			</Button>
		</div>
	{/snippet}
</Drawer>
