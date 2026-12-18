<script lang="ts">
	// El marco de las páginas para entrar a la cuenta (ingresar, crear la cuenta, confirmar el
	// mail, recuperar la contraseña): una columna angosta y centrada, con el título arriba, el
	// formulario en una tarjeta y, debajo, el enlace a la página hermana.
	import type { Snippet } from 'svelte';
	import { Card } from '@taishods/ui';

	let {
		titulo,
		descripcion,
		children,
		pie
	}: { titulo: string; descripcion?: string; children: Snippet; pie?: Snippet } = $props();
</script>

<div class="ts w-full max-w-modal-sm mx-auto flex flex-col gap-base py-double">
	<div class="ts flex flex-col gap-quarter">
		<h1 class="ts type-heading-24">{titulo}</h1>
		{#if descripcion}<p class="ts type-copy-14 color-subtle">{descripcion}</p>{/if}
	</div>
	<Card padding="md">{@render children()}</Card>
	{#if pie}<p class="ts type-copy-14 align-center">{@render pie()}</p>{/if}
</div>
