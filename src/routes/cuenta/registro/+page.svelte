<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Checkbox, EmptyState, Input, Note } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';

	let { data, form } = $props();
	let enviando = $state(false);
	let ingresar = $derived(
		data.volver === '/cuenta'
			? '/cuenta/ingresar'
			: `/cuenta/ingresar?volver=${encodeURIComponent(data.volver)}`
	);
</script>

<svelte:head><title>Crear una cuenta — Herramientas Litoral</title></svelte:head>

{#if !data.cuentas}
	<EmptyState
		icon="user"
		title="Por ahora no se pueden crear cuentas"
		description="Podés comprar igual, sin cuenta: te mandamos todo por mail."
	>
		{#snippet actions()}<a class="ts type-label-14" href="/buscar">Ver el catálogo</a>{/snippet}
	</EmptyState>
{:else}
	<CuentaAcceso
		titulo="Crear una cuenta"
		descripcion="Para ver tus pedidos y comprar más rápido la próxima vez."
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
			<input type="hidden" name="volver" value={data.volver} />
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			<Input
				label="Nombre y apellido"
				name="nombre"
				autocomplete="name"
				required
				value={form?.nombre ?? ''}
				error={form?.errores?.nombre}
			/>
			<Input
				label="Mail"
				type="email"
				name="email"
				autocomplete="email"
				required
				value={form?.email ?? ''}
				error={form?.errores?.email}
			/>
			<Input
				label="Contraseña"
				type="password"
				name="clave"
				autocomplete="new-password"
				required
				hint="Al menos 10 caracteres. Puede ser una frase."
				error={form?.errores?.clave}
			/>
			<div class="ts flex flex-col gap-quarter">
				<Checkbox
					name="terminos"
					label="Acepto los términos y la política de privacidad"
					checked={form?.terminos ?? false}
					error={form?.errores?.terminos}
				/>
				<p class="ts type-copy-12 color-subtle">
					Leé los <a href="/terminos" target="_blank">términos y condiciones</a> y la
					<a href="/privacidad" target="_blank">política de privacidad</a>.
				</p>
			</div>
			<Button type="submit" variant="primary" loading={enviando}>Crear la cuenta</Button>
		</form>
		{#snippet pie()}
			¿Ya tenés cuenta? <a href={ingresar}>Ingresá</a>
		{/snippet}
	</CuentaAcceso>
{/if}
