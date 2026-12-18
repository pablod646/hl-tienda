<script lang="ts">
	// Una tarjeta de producto que existe sólo cerca de la pantalla: a más de una pantalla de
	// distancia (arriba o abajo) se dibuja su esqueleto, que no pide fotos ni arma el carrusel.
	// Así una lista larga no sobrecarga el navegador. Al salir, el esqueleto conserva el alto que
	// tenía la tarjeta, para que la página no salte. El brillo del esqueleto corre sólo mientras
	// se ve: fuera de la pantalla queda quieto.
	//
	// `inmediata`: se dibuja la tarjeta de entrada (la primera tanda, que también arma el
	// servidor para los buscadores) y recién después se empieza a mirar dónde está.
	import ProductoCard from '$lib/components/ProductoCard.svelte';
	import ProductoCardEsqueleto from '$lib/components/ProductoCardEsqueleto.svelte';
	import type { Producto } from '$lib/datos';

	let { producto, inmediata = false }: { producto: Producto; inmediata?: boolean } = $props();

	let caja = $state<HTMLDivElement>();
	// svelte-ignore state_referenced_locally
	let cerca = $state(inmediata);
	let alto = $state(0);
	let enPantalla = $state(false);

	$effect(() => {
		if (!caja || typeof IntersectionObserver === 'undefined') {
			cerca = true;
			return;
		}
		const io = new IntersectionObserver((e) => (cerca = e[e.length - 1].isIntersecting), {
			rootMargin: '100% 0px'
		});
		io.observe(caja);
		return () => io.disconnect();
	});
	$effect(() => {
		if (cerca || !caja || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver((e) => (enPantalla = e[e.length - 1].isIntersecting));
		io.observe(caja);
		return () => io.disconnect();
	});
</script>

<div
	bind:this={caja}
	bind:clientHeight={alto}
	class="ts h-full"
	class:hl-quieto={!cerca && !enPantalla}
	style:min-height={!cerca && alto ? `${alto}px` : undefined}
>
	{#if cerca}
		<ProductoCard {producto} />
	{:else}
		<ProductoCardEsqueleto />
	{/if}
</div>

<style>
	.hl-quieto :global(.skeleton) {
		animation-play-state: paused;
	}
</style>
