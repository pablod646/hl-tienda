<script lang="ts">
	// Listado y resultados de búsqueda. Los filtros viven en la URL: se puede compartir el enlace
	// y el botón Atrás del navegador deshace el último filtro.
	//
	// Buscar, filtrar, ordenar y contar las opciones de cada filtro lo hace el servidor del sitio
	// (`$lib/busqueda`, sobre el catálogo que tiene en memoria): acá llegan los productos de a
	// tandas, cuántos hay en total y las cantidades de los filtros.
	import { goto, invalidate } from '$app/navigation';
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
	import ProductoCardEsqueleto from '$lib/components/ProductoCardEsqueleto.svelte';
	import type { Snapshot } from './$types';
	import {
		COOKIE_ORDEN,
		leerFiltros,
		TANDA,
		TANDA_MAXIMA,
		type Beneficio,
		type DatosFiltros
	} from '$lib/busqueda';
	import { catalogo, imagenesChicas } from '$lib/catalogo.svelte';
	import PrecargaImagen from '$lib/components/PrecargaImagen.svelte';
	import type { Producto } from '$lib/datos';
	import {
		escribirCampo,
		escribirRango,
		leerCampo,
		manijas,
		paradasDePrecio,
		rangoDeCampos,
		rangoDeManijas,
		textoRango,
		type RangoPrecio
	} from '$lib/filtroPrecio';
	import { formatPrecio } from '$lib/precio';
	import { direccionDe, filtrosDe } from '$lib/rutas';
	import { origenDe, rutaCategoria } from '$lib/sitio';

	let { data } = $props();
	// La primera tanda viene con la página: se suma a lo que el navegador conoce antes de dibujar
	// nada, y de nuevo si cambia (otro filtro, otro orden, o el catálogo releído).
	// svelte-ignore state_referenced_locally
	catalogo.sumar(data.productos);
	$effect.pre(() => catalogo.sumar(data.productos));

	const ORDENES = [
		{ value: 'relevancia', label: 'Más relevantes' },
		{ value: 'vendidos', label: 'Más vendidos' },
		{ value: 'menor', label: 'Menor precio' },
		{ value: 'mayor', label: 'Mayor precio' }
	];

	// La categoría y la subcategoría viajan en el camino (`/herramientas-manuales/martillos`) y el
	// resto, después del «?»: acá se leen y se escriben todos juntos (ver `$lib/rutas`).
	let sp = $derived(filtrosDe(page.url));
	let elegido = $derived(leerFiltros(sp));
	let q = $derived(elegido.q);
	let cat = $derived(elegido.cat);
	/** Las subcategorías elegidas (de la categoría elegida): se suman, como las marcas. */
	let subs = $derived(elegido.subs);
	/** La única subcategoría elegida, para el título y la dirección que indexa Google. */
	let sub = $derived(subs.length === 1 ? subs[0] : '');
	let marcas = $derived(elegido.marcas);
	let rango = $derived(elegido.rango);
	// El orden elegido acompaña la visita: los enlaces de categoría del encabezado, del menú o de la
	// ficha llevan a /buscar sin él. Se recuerda en una cookie de sesión (el servidor, que es quien
	// ordena, tiene que verlo) y se usa cuando la dirección no trae uno (la dirección no cambia: lo
	// que se comparte y lo que indexa Google siguen igual). El que vale lo dice el servidor.
	let orden = $derived(data.orden ?? 'relevancia');
	const elegirOrden = (v: string) => {
		document.cookie = `${COOKIE_ORDEN}=${encodeURIComponent(v)}; path=/; SameSite=Lax`;
		const nuevo = new URLSearchParams(sp);
		if (v === 'relevancia') nuevo.delete('orden');
		else nuevo.set('orden', v);
		// Si la dirección queda igual (ya no traía orden), sólo cambió lo recordado: se relee.
		if (nuevo.toString() === sp.toString()) invalidate('tienda:orden');
		else goto(direccionDe(nuevo), { keepFocus: true, noScroll: true });
	};
	const marca = (clave: Beneficio) => elegido[clave];

	function cambiar(fn: (p: URLSearchParams) => void, replaceState = false) {
		const nuevo = new URLSearchParams(sp);
		fn(nuevo);
		goto(direccionDe(nuevo), { keepFocus: true, noScroll: true, replaceState });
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
	/** Cuántos productos dan la búsqueda y los filtros puestos (no cuántos se ven). */
	let total = $derived(data.total ?? 0);

	// Cuántos productos da cada opción con los demás filtros puestos: una que da cero se ve, pero
	// apagada (salvo la elegida, que se tiene que poder quitar). Lo cuenta el servidor.
	const SIN_FILTROS: DatosFiltros = {
		categorias: { todas: 0, por: {} },
		subs: {},
		marcas: [],
		precio: { n: 0, min: 0, max: 0, positivos: [] },
		beneficios: { ofertas: 0, mayorista: 0, gratis: 0, outlet: 0 },
		hayEnvioGratis: false,
		marcasDeResultados: []
	};
	let cuentas = $derived(data.filtros ?? SIN_FILTROS);
	const cuantosBeneficio = (b: Beneficio) => cuentas.beneficios[b];

	// ─── Marcas ───
	// Las que dan 0 no se muestran (salvo las elegidas). Primero las elegidas y las 8 con más
	// productos; «Ver todas» abre la lista entera en orden alfabético, con buscador si es larga.
	const TOPE_MARCAS = 8;
	let todasLasMarcas = $state(false);
	let buscaMarca = $state('');
	let conteoMarcas = $derived(cuentas.marcas);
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

	// ─── Precio ───
	// La barra y los campos Desde / Hasta muestran lo mismo: arrastrar escribe los campos y escribir
	// mueve la manija. Se filtra al soltar la manija, con Enter o al salir del campo.
	// Entre qué precios se puede elegir con los demás filtros puestos: del servidor llegan el más
	// barato y el más caro (las puntas del slider), no la lista de precios.
	let hayPrecios = $derived(cuentas.precio.n > 0);
	let precioMin = $derived(cuentas.precio.min);
	let precioMax = $derived(cuentas.precio.max);
	/** Lo escrito en los campos: sigue a la dirección hasta que se toca. */
	let desdeTxt = $derived(escribirCampo(rango.desde));
	let hastaTxt = $derived(escribirCampo(rango.hasta));
	let enCampos = $derived(rangoDeCampos(leerCampo(desdeTxt), leerCampo(hastaTxt)));
	// Un valor escrito a mano se suma como parada: el slider sólo se detiene en sus paradas.
	let paradas = $derived(paradasDePrecio(cuentas.precio.positivos, enCampos));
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
			? [{ label: catalogo.categoria(cat)?.nombre ?? cat, href: rutaCategoria(cat) }]
			: []),
		{ label: titulo, active: true }
	]);

	/** Saca los filtros; conserva lo buscado y el orden. */
	function limpiarFiltros() {
		const p = new URLSearchParams();
		if (q) p.set('q', q);
		if (orden !== 'relevancia') p.set('orden', orden);
		goto(direccionDe(p), { keepFocus: true, noScroll: true });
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
			total > 0 &&
			(!cat || !!catalogo.categoria(cat)) &&
			(!sub || !!catalogo.sub(cat, sub))
	);
	let canonica = $derived(origenDe(page.url) + (cat ? rutaCategoria(cat, sub) : '/buscar'));
	let bajada = $derived.by(() => {
		const de = cuentas.marcasDeResultados;
		const cuantos = `${total} ${total === 1 ? 'producto' : 'productos'}`;
		return `${titulo} en Herramientas Litoral: ${cuantos}${de.length ? ` de ${de.join(', ')}` : ''}. Envío a todo el país, retiro en el local y precio por cantidad.`;
	});

	// Los resultados llegan de a tandas: la primera viene con la página (la arma también el
	// servidor), y las siguientes se le piden a /api/buscar solas al acercarse al final (o con
	// «Ver más productos»). Cambiar un filtro, el orden o la búsqueda vuelve a la primera tanda.
	// Cuántos se veían se guarda por filtro (`clave`), así que al volver de una ficha con Atrás se
	// cae donde se estaba: se piden de una los que faltan.
	let clave = $derived(`${sp}|${orden}`);
	let primeros = $derived((data.productos ?? []).map((p) => p.slug));
	/** Las tandas que se pidieron después, de este mismo listado. */
	let siguientes = $state<{ clave: string; slugs: string[] }>({ clave: '', slugs: [] });
	let slugs = $derived([...primeros, ...(siguientes.clave === clave ? siguientes.slugs : [])]);
	let mostrados = $derived(catalogo.deSlugs(slugs));
	/** Cuántos llegaron ya (lo que se pide a continuación empieza ahí). */
	let cuantas = $derived(new Set(slugs).size);
	let quedan = $derived(Math.max(0, total - cuantas));
	/** Lo que se está pidiendo: mientras llega, cada producto es un esqueleto de tarjeta. */
	let pedido = $state<{ clave: string; n: number } | null>(null);
	let llegando = $derived(pedido?.clave === clave ? Math.min(pedido.n, quedan) : 0);

	async function pedir(n: number) {
		if (pedido?.clave === clave || n <= 0) return;
		const de = clave;
		const desde = cuantas;
		const antes = siguientes.clave === de ? siguientes.slugs : [];
		pedido = { clave: de, n };
		try {
			const nuevos: string[] = [];
			// De a `TANDA_MAXIMA` como mucho: al volver a un listado largo son varias consultas.
			while (nuevos.length < n) {
				const p = new URLSearchParams(sp);
				// El orden va siempre escrito: es el de este listado, aunque sea el recordado.
				p.set('orden', orden);
				p.set('desde', String(desde + nuevos.length));
				p.set('n', String(Math.min(n - nuevos.length, TANDA_MAXIMA)));
				const res = await fetch(`/api/buscar?${p}`);
				const r = res.ok ? await res.json() : null;
				// Mientras tanto se cambió un filtro: esto ya no es lo que se está mirando.
				if (de !== clave) return;
				if (!Array.isArray(r?.productos) || r.productos.length === 0) break;
				catalogo.sumar(r.productos);
				nuevos.push(...(r.productos as Producto[]).map((x) => x.slug));
			}
			if (nuevos.length) siguientes = { clave: de, slugs: [...antes, ...nuevos] };
		} catch {
			// Sin red: el botón «Ver más productos» sigue ahí para volver a intentar.
		} finally {
			if (pedido?.clave === de) pedido = null;
		}
	}
	const verMas = () => pedir(TANDA);

	export const snapshot: Snapshot<{ clave: string; n: number }> = {
		capture: () => ({ clave, n: cuantas }),
		restore: (v) => {
			if (v?.clave === clave) pedir(Math.min(v.n, total) - cuantas);
		}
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

<!-- Las dos primeras fotos: en el celular van dos tarjetas por fila y son lo primero que se ve. -->
{#each mostrados.slice(0, 2) as p (p.slug)}
	<PrecargaImagen src={imagenesChicas(p)[0]} />
{/each}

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
			{@render categoria('', 'Todas', cuentas.categorias.todas)}
			{#each catalogo.categoriasVisibles as c (c.slug)}
				{@render categoria(c.slug, c.nombre, cuentas.categorias.por[c.slug] ?? 0)}
			{/each}
		</RadioGroup>

		{#if subsDeCat.length}
			<CheckboxGroup label={catalogo.categoria(cat)?.nombre ?? 'Tipo'} size={tactil ? 'lg' : 'md'}>
				{#each subsDeCat as s (s.slug)}
					{@const n = cuentas.subs[s.slug] ?? 0}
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
			<p class="ts type-label-14-strong">
				Precio{catalogo.hayTransferencia ? ' con transferencia' : ''}
			</p>
			{#if hayPrecios || escribirRango(rango)}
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
				{total}
				{total === 1 ? 'producto' : 'productos'}
				{#if gratisDesde && (marca('gratis') || cuentas.hayEnvioGratis)}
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
			{#if total === 0 && marca('ofertas') && !catalogo.hayOfertas}
				<EmptyState
					icon="percent"
					title="Ahora no hay ofertas"
					description="Cuando haya una, la vas a ver acá. Mientras tanto, mirá el catálogo."
				>
					{#snippet actions()}
						<Button variant="primary" href="/buscar">Ver el catálogo</Button>
					{/snippet}
				</EmptyState>
			{:else if total === 0}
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
				<CardGrid columns={{ base: 2, lg: 4 }}>
					{#each mostrados as p, i (p.slug)}
						<ProductoCardDiferida producto={p} inmediata={i < TANDA} />
					{/each}
					<!-- Los que se pidieron y todavía no llegaron. -->
					{#each { length: llegando }, i (i)}
						<div class="ts h-full"><ProductoCardEsqueleto /></div>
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
				disabled={!total}
				onclick={() => (filtrosAbiertos = false)}
			>
				{total ? `Ver ${total} ${total === 1 ? 'producto' : 'productos'}` : 'Sin productos'}
			</Button>
		</div>
	{/snippet}
</Drawer>
