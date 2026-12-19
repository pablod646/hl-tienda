<script lang="ts">
	// Una página de ayuda (envíos, cambios, garantía). El texto se escribe en HL con formato
	// limitado y el servidor del sitio lo limpia antes de mandarlo (`$lib/server/ayuda.ts`).
	import { page } from '$app/state';
	import { Separator } from '@taishods/ui';
	import Contacto from '$lib/components/Contacto.svelte';
	import TextoLegal from '$lib/components/TextoLegal.svelte';
	import { origenDe } from '$lib/sitio';

	let { data } = $props();
	let p = $derived(data.pagina);
</script>

<svelte:head>
	<title>{p.titulo} — Herramientas Litoral</title>
	{#if p.bajada}<meta name="description" content={p.bajada} />{/if}
	<link rel="canonical" href={origenDe(page.url) + page.url.pathname} />
</svelte:head>

<TextoLegal titulo={p.titulo} actualizado={data.actualizado}>
	{#if p.bajada}<p class="ts type-copy-16 color-subtle">{p.bajada}</p>{/if}
	<div class="hl-prosa">{@html p.html}</div>
	<Separator />
	<Contacto />
</TextoLegal>

<style>
	/* El texto que llega de HL: sin clases, así que el ritmo y las viñetas van acá. */
	.hl-prosa {
		font-size: 16px;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.hl-prosa :global(* + *) {
		margin-top: var(--ts-space-half);
	}
	.hl-prosa :global(li + li),
	.hl-prosa :global(li > *) {
		margin-top: var(--ts-space-quarter);
	}
	.hl-prosa :global(h3) {
		font-size: 18px;
		font-weight: 600;
		margin-top: var(--ts-space-section);
	}
	.hl-prosa :global(h3:first-child) {
		margin-top: 0;
	}
	.hl-prosa :global(ul) {
		list-style: disc;
		padding-left: 1.4em;
	}
	.hl-prosa :global(ol) {
		list-style: decimal;
		padding-left: 1.4em;
	}
	.hl-prosa :global(a) {
		text-decoration: underline;
	}
</style>
