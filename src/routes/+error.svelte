<script lang="ts">
	import { page } from '$app/state';
	import { Button, EmptyState } from '@taishods/ui';

	// @taisho-icons: package-x, triangle-alert
	let noEsta = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{noEsta ? 'Página no encontrada' : 'Algo salió mal'} — Herramientas Litoral</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<EmptyState
	icon={noEsta ? 'package-x' : 'triangle-alert'}
	title={noEsta ? 'No encontramos esa página' : 'Algo salió mal'}
	description={page.error?.message && page.error.message !== 'Not Found'
		? page.error.message
		: noEsta
			? 'Puede que la dirección esté mal escrita o que el producto ya no esté publicado.'
			: 'Probá de nuevo en un momento.'}
>
	{#snippet actions()}<Button variant="primary" href="/buscar">Ver el catálogo</Button>{/snippet}
</EmptyState>
