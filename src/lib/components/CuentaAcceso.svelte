<script lang="ts">
	// El marco de las páginas para entrar a la cuenta (ingresar, crear la cuenta, confirmar el
	// mail, recuperar la contraseña) y de cambiar la contraseña: una columna angosta y centrada,
	// con el título arriba, el formulario en una tarjeta y, debajo, el enlace a la página hermana.
	import type { Snippet } from 'svelte';
	import { Button, Card, Icon } from '@taishods/ui';

	let {
		titulo,
		descripcion,
		volver,
		children,
		pie
	}: {
		titulo: string;
		descripcion?: string;
		/** Volver arriba del título, como en las otras páginas de la cuenta. */
		volver?: { href: string; texto: string };
		children: Snippet;
		pie?: Snippet;
	} = $props();
</script>

<div class="ts w-full max-w-modal-sm mx-auto flex flex-col gap-base">
	{#if volver}
		<div>
			<Button variant="ghost" size="sm" href={volver.href}>
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				{volver.texto}
			</Button>
		</div>
	{/if}
	<div class="ts flex flex-col gap-quarter">
		<h1 class="ts type-heading-32">{titulo}</h1>
		{#if descripcion}<p class="ts type-copy-14 color-subtle">{descripcion}</p>{/if}
	</div>
	<Card padding="md">{@render children()}</Card>
	{#if pie}<p class="ts type-copy-14 align-center">{@render pie()}</p>{/if}
</div>
