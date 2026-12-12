<script lang="ts">
	// Una oferta terminó con el producto ya en el carrito: el precio subió solo. Se avisa acá,
	// con el antes y el después, para que nadie confirme una compra a un precio que no vio.
	import { Button, Note } from '@taishods/ui';
	import { carrito } from '$lib/carrito.svelte';
	import { formatPrecio } from '$lib/precio';

	let { onentendido }: { onentendido?: () => void } = $props();
</script>

{#if carrito.subieron.length > 0}
	<Note
		variant="warning"
		title={carrito.subieron.length === 1
			? 'Terminó una oferta de tu carrito'
			: 'Terminaron ofertas de tu carrito'}
	>
		<ul class="ts flex flex-col gap-quarter">
			{#each carrito.subieron as s (s.slug)}
				<li>
					{s.titulo}: pasó de {formatPrecio(s.antes)} a {formatPrecio(s.ahora)} por unidad.
				</li>
			{/each}
		</ul>
		{#if onentendido}
			{#snippet actions()}
				<Button variant="secondary" size="sm" onclick={onentendido}>Entendido</Button>
			{/snippet}
		{/if}
	</Note>
{/if}
