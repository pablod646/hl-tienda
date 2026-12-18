<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Input, Note } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';

	let { form } = $props();
	let enviando = $state(false);
</script>

<svelte:head><title>Cambiar la contraseña — Herramientas Litoral</title></svelte:head>

<CuentaAcceso
	titulo="Cambiar la contraseña"
	volver={{ href: '/cuenta/datos', texto: 'Mis datos' }}
	descripcion="Al cambiarla, cerramos tu sesión en los otros dispositivos. En este dispositivo seguís adentro."
>
	<form
		method="POST"
		class="ts flex flex-col gap-base"
		use:enhance={() => {
			enviando = true;
			return async ({ update }) => {
				await update({ reset: false });
				enviando = false;
			};
		}}
	>
		{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
		<Input
			label="Contraseña actual"
			type="password"
			name="actual"
			autocomplete="current-password"
			required
			error={form?.errores?.actual}
		/>
		<Input
			label="Contraseña nueva"
			type="password"
			name="clave"
			autocomplete="new-password"
			required
			hint="Al menos 10 caracteres. Puede ser una frase."
			error={form?.errores?.clave}
		/>
		<Button type="submit" variant="primary" loading={enviando}>Cambiar la contraseña</Button>
	</form>
</CuentaAcceso>
