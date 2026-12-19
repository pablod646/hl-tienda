<script lang="ts">
	// El carrito guarda en el navegador sólo qué productos tiene y cuántos: los productos se le
	// piden al servidor. Mientras llegan se muestra su forma, no «tu carrito está vacío».
	import { Skeleton } from '@taishods/ui';
	import { carrito } from '$lib/carrito.svelte';

	// Un renglón por producto guardado (hasta cuatro); antes de leer lo guardado, dos.
	let renglones = $derived(Math.min(carrito.renglones.length || 2, 4));
</script>

<div class="ts flex flex-col gap-base" aria-busy="true">
	<p class="ts sr-only" role="status">Cargando tu carrito…</p>
	{#each { length: renglones }, i (i)}
		<div class="ts flex gap-base" aria-hidden="true">
			<Skeleton variant="rect" class="w-64 h-64 flex-none" />
			<div class="ts flex flex-col gap-quarter flex-1 min-w-0">
				<Skeleton class="w-3/4" />
				<Skeleton class="w-1/3" />
				<Skeleton class="h-24 w-1/4" />
			</div>
		</div>
	{/each}
</div>
