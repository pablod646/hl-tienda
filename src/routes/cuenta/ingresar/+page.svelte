<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Input, Note } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';
	import SinCuentas from '$lib/components/SinCuentas.svelte';

	let { data, form } = $props();
	let enviando = $state(false);
	const conVolver = (ruta: string) =>
		data.volver === '/cuenta' ? ruta : `${ruta}?volver=${encodeURIComponent(data.volver)}`;
</script>

<svelte:head><title>Ingresar — Herramientas Litoral</title></svelte:head>

{#if !data.cuentas}
	<SinCuentas />
{:else}
	<CuentaAcceso titulo="Ingresar" descripcion="Con tu cuenta ves tus pedidos y comprás más rápido.">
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
			<input type="hidden" name="volver" value={data.volver} />
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			<Input
				label="Mail"
				type="email"
				name="email"
				autocomplete="email"
				required
				value={form?.email ?? ''}
			/>
			<Input
				label="Contraseña"
				type="password"
				name="clave"
				autocomplete="current-password"
				required
			/>
			<Button type="submit" variant="primary" loading={enviando}>Ingresar</Button>
			<a class="ts type-copy-14 align-center" href={conVolver('/cuenta/recuperar')}>
				Olvidé mi contraseña
			</a>
		</form>
		{#snippet pie()}
			¿No tenés cuenta? <a href={conVolver('/cuenta/registro')}>Creá una</a>
		{/snippet}
	</CuentaAcceso>
{/if}
