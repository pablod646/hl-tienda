<script lang="ts">
	// El marco de las páginas de texto (términos, privacidad, ayuda, arrepentimiento): una columna
	// de lectura con el título, la fecha de la última actualización —si se sabe— y el texto.
	import type { Snippet } from 'svelte';

	let {
		titulo,
		actualizado,
		children
	}: { titulo: string; actualizado?: string | null; children: Snippet } = $props();
</script>

<article class="hl-legal ts w-full max-w-modal-lg mx-auto flex flex-col gap-base py-double">
	<div class="ts flex flex-col gap-quarter">
		<h1 class="ts type-heading-32">{titulo}</h1>
		{#if actualizado}
			<p class="ts type-copy-14 color-subtle">Última actualización: {actualizado}</p>
		{/if}
	</div>
	{@render children()}
</article>

<style>
	/* Lo que el DS no da para un texto largo: el ritmo entre títulos, párrafos y listas. */
	.hl-legal :global(h2) {
		margin-top: var(--ts-space-base);
	}
	.hl-legal :global(ul) {
		padding-left: var(--ts-space-base);
		list-style: disc;
	}
	.hl-legal :global(li + li) {
		margin-top: var(--ts-space-quarter);
	}
</style>
