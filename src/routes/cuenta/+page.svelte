<script lang="ts">
	import { Button, EmptyState } from '@taishods/ui';
</script>

<svelte:head><title>Mi cuenta — Herramientas Litoral</title></svelte:head>

<EmptyState
	icon="user"
	title="Tu cuenta"
	description="Acá van a estar tus pedidos, el seguimiento y tus direcciones. Todavía no forma parte del prototipo."
>
	{#snippet actions()}<Button variant="primary" href="/buscar">Ver el catálogo</Button>{/snippet}
</EmptyState>
