<script lang="ts">
	// Favoritos: las publicaciones que guardó esta persona, con o sin cuenta. La lista la tiene
	// `favoritos` (direcciones y títulos); precio, foto y stock se le piden al servidor, como hace
	// el carrito. Lo que ya no está publicado queda aparte, con su título, para poder quitarlo.
	import { page } from '$app/state';
	import { Button, CardGrid, EmptyState, Icon, Note, Separator } from '@taishods/ui';
	import ProductoCardDiferida from '$lib/components/ProductoCardDiferida.svelte';
	import ProductoCardEsqueleto from '$lib/components/ProductoCardEsqueleto.svelte';
	import { MAXIMO_SLUGS } from '$lib/busqueda';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo } from '$lib/catalogo.svelte';
	import type { Producto } from '$lib/datos';
	import { favoritosTexto } from '$lib/favoritos';
	import { favoritos } from '$lib/favoritos.svelte';

	// Los que ya se le pidieron al servidor, y si alguno de esos pedidos falló.
	let pedidos = $state.raw(new Set<string>());
	let fallo = $state(false);
	let reintentando = $state(false);

	async function traer(slugs: string[]) {
		try {
			const llegaron: Producto[] = [];
			for (let i = 0; i < slugs.length; i += MAXIMO_SLUGS) {
				const parte = slugs
					.slice(i, i + MAXIMO_SLUGS)
					.map(encodeURIComponent)
					.join(',');
				const res = await fetch(`/api/productos?slugs=${parte}`);
				const r = res.ok ? await res.json() : null;
				if (!Array.isArray(r?.productos)) throw new Error(`productos: ${res.status}`);
				llegaron.push(...r.productos);
			}
			catalogo.sumar(llegaron);
			const vinieron = new Set(llegaron.map((p) => p.slug));
			catalogo.ausentar(slugs.filter((s) => !vinieron.has(s)));
			pedidos = new Set([...pedidos, ...slugs]);
		} catch {
			fallo = true;
		}
	}
	$effect(() => {
		if (!favoritos.listo || fallo) return;
		const faltan = favoritos.lista.map((f) => f.slug).filter((s) => !pedidos.has(s));
		if (faltan.length) void traer(faltan);
	});
	async function reintentar() {
		reintentando = true;
		fallo = false;
		await favoritos.reintentar();
		reintentando = false;
	}

	// Cada favorito con su producto de hoy, si está publicado.
	let filas = $derived(favoritos.lista.map((f) => ({ f, producto: catalogo.porSlug(f.slug) })));
	let disponibles = $derived(
		filas.flatMap(({ f, producto }) => (producto ? [{ f, producto }] : []))
	);
	// Los que el servidor contestó que no están (o HL dice que se pausaron).
	let idos = $derived(filas.filter(({ f, producto }) => !producto && pedidos.has(f.slug)));
	let llegando = $derived(
		filas.filter(({ f, producto }) => !producto && !pedidos.has(f.slug)).length
	);
</script>

<svelte:head><title>Favoritos — Herramientas Litoral</title></svelte:head>

<div class="ts w-full flex flex-col gap-section">
	<div class="ts flex flex-col gap-quarter">
		<h1 class="ts type-heading-32">Favoritos</h1>
		{#if favoritos.listo && favoritos.contador > 0}
			<p class="ts type-copy-14 color-subtle">{favoritosTexto(favoritos.contador)}</p>
		{/if}
	</div>

	{#if !page.data.favoritos}
		<EmptyState
			icon="heart"
			title="Los favoritos no están disponibles por ahora"
			description="Probá de nuevo en un rato."
		>
			{#snippet actions()}
				<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
			{/snippet}
		</EmptyState>
	{:else if !favoritos.listo}
		<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
			{#each { length: 4 }, i (i)}
				<div class="ts h-full"><ProductoCardEsqueleto /></div>
			{/each}
		</CardGrid>
	{:else if favoritos.error}
		<Note variant="danger">
			No pudimos cargar tus favoritos. Probá de nuevo en un momento.
			{#snippet actions()}
				<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
					Reintentar
				</Button>
			{/snippet}
		</Note>
	{:else if favoritos.contador === 0}
		<EmptyState
			icon="heart"
			title="Todavía no guardaste nada"
			description="Tocá el corazón en una publicación para encontrarla acá después."
		>
			{#snippet actions()}
				<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
			{/snippet}
		</EmptyState>
	{:else}
		{#if !favoritos.conCuenta && page.data.cuentas}
			<Note>
				Están guardados en este navegador. Ingresá a tu cuenta para verlos en todos tus
				dispositivos.
				{#snippet actions()}
					<Button variant="secondary" size="sm" href="/cuenta/ingresar?volver=%2Ffavoritos">
						Ingresar
					</Button>
				{/snippet}
			</Note>
		{/if}
		{#if fallo}
			<Note variant="danger">
				No pudimos cargar los productos. Probá de nuevo en un momento.
				{#snippet actions()}
					<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
						Reintentar
					</Button>
				{/snippet}
			</Note>
		{/if}

		{#if disponibles.length > 0 || llegando > 0}
			<CardGrid columns={{ base: 2, md: 3, lg: 4 }}>
				{#each disponibles as { f, producto }, i (f.slug)}
					<div class="ts flex flex-col gap-half min-w-0">
						<div class="ts flex-1 min-w-0">
							<ProductoCardDiferida {producto} inmediata={i < 8} />
						</div>
						<div class="ts flex flex-col gap-quarter">
							{#if producto.stock <= 0}
								<Button variant="secondary" size="sm" class="w-full" disabled>Sin stock</Button>
							{:else if carrito.cantidadDe(f.slug) > 0}
								<Button
									variant="secondary"
									size="sm"
									class="w-full"
									onclick={() => (carrito.abierto = true)}
								>
									Ver carrito
								</Button>
							{:else}
								<Button
									variant="secondary"
									size="sm"
									class="w-full"
									onclick={() => {
										carrito.agregar(f.slug);
										carrito.abierto = true;
									}}
								>
									Agregar al carrito
								</Button>
							{/if}
							<Button
								variant="ghost"
								size="sm"
								class="w-full"
								aria-label={`Quitar de favoritos: ${producto.titulo}`}
								onclick={() => favoritos.quitar(f.slug)}
							>
								Quitar
							</Button>
						</div>
					</div>
				{/each}
				{#each { length: fallo ? 0 : llegando }, i (i)}
					<div class="ts h-full"><ProductoCardEsqueleto /></div>
				{/each}
			</CardGrid>
		{/if}

		{#if idos.length > 0}
			<section class="ts flex flex-col gap-base" aria-labelledby="titulo-idos">
				<div class="ts flex flex-col gap-quarter">
					<h2 class="ts type-heading-20" id="titulo-idos">Ya no están disponibles</h2>
					<p class="ts type-copy-14 color-subtle">
						Si vuelven a la tienda, los vas a ver arriba de nuevo.
					</p>
				</div>
				<ul class="ts flex flex-col">
					{#each idos as { f }, i (f.slug)}
						{#if i > 0}<li aria-hidden="true"><Separator /></li>{/if}
						<li class="ts flex items-center gap-half py-half min-w-0">
							<Icon name="heart-off" size={18} class="color-subtle flex-shrink-0" />
							<span class="ts type-copy-14 flex-1 min-w-0 truncate">
								{f.titulo || 'Publicación que ya no está'}
							</span>
							<Button
								variant="ghost"
								size="sm"
								aria-label={`Quitar de favoritos: ${f.titulo || 'esta publicación'}`}
								onclick={() => favoritos.quitar(f.slug)}
							>
								Quitar
							</Button>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>
