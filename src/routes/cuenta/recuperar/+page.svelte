<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Button, EmptyState, Input, Note } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';

	let { data, form } = $props();
	let enviando = $state<string | null>(null);
	// Un código vencido o con demasiados intentos ya no sirve: se vuelve a pedir otro.
	let pedirOtro = $derived(form?.motivo === 'vencido' || form?.motivo === 'intentos');
	let conCodigo = $derived(!!form?.pedido && !pedirOtro);

	const con =
		(cual: string): SubmitFunction =>
		() => {
			enviando = cual;
			return async ({ update }) => {
				await update({ reset: false });
				enviando = null;
			};
		};
	const ingresar = $derived(
		data.volver === '/cuenta'
			? '/cuenta/ingresar'
			: `/cuenta/ingresar?volver=${encodeURIComponent(data.volver)}`
	);
</script>

<svelte:head><title>Recuperar la contraseña — Herramientas Litoral</title></svelte:head>

{#if data.enlace}
	<CuentaAcceso titulo="Elegí una contraseña nueva">
		<form
			method="POST"
			action="?/cambiar"
			class="ts flex flex-col gap-base"
			use:enhance={con('cambiar')}
		>
			<input type="hidden" name="enlace" value={data.enlace} />
			<input type="hidden" name="volver" value={data.volver} />
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			{#if pedirOtro}
				<a href="/cuenta/recuperar">Pedir un código nuevo</a>
			{:else}
				<Input
					label="Contraseña nueva"
					type="password"
					name="clave"
					autocomplete="new-password"
					required
					hint="Al menos 10 caracteres. Puede ser una frase."
					error={form?.errores?.clave}
				/>
				<Button type="submit" variant="primary" loading={enviando === 'cambiar'}>
					Guardar y entrar
				</Button>
			{/if}
		</form>
	</CuentaAcceso>
{:else if !data.cuentas}
	<EmptyState
		icon="user"
		title="Por ahora no podemos mandarte un código"
		description="Probá de nuevo más tarde. Podés comprar igual, sin cuenta."
	/>
{:else if conCodigo}
	<CuentaAcceso
		titulo="Elegí una contraseña nueva"
		descripcion={`Si ${form?.email} tiene una cuenta, le mandamos un código de 6 números.`}
	>
		<form
			method="POST"
			action="?/cambiar"
			class="ts flex flex-col gap-base"
			use:enhance={con('cambiar')}
		>
			<input type="hidden" name="email" value={form?.email} />
			<input type="hidden" name="volver" value={data.volver} />
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			<Input
				label="Código"
				name="codigo"
				inputmode="numeric"
				autocomplete="one-time-code"
				maxlength={7}
				required
				error={form?.errores?.codigo}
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
			<Button type="submit" variant="primary" loading={enviando === 'cambiar'}>
				Guardar y entrar
			</Button>
		</form>
		{#snippet pie()}
			¿No te llegó? Revisá el correo no deseado o <a href="/cuenta/recuperar">pedí otro código</a>
		{/snippet}
	</CuentaAcceso>
{:else}
	<CuentaAcceso
		titulo="Recuperar la contraseña"
		descripcion="Te mandamos un código por mail para que elijas una nueva."
	>
		<form
			method="POST"
			action="?/pedir"
			class="ts flex flex-col gap-base"
			use:enhance={con('pedir')}
		>
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			<Input
				label="Mail"
				type="email"
				name="email"
				autocomplete="email"
				required
				value={form?.email ?? ''}
				error={form?.errores?.email}
			/>
			<Button type="submit" variant="primary" loading={enviando === 'pedir'}>
				Mandarme un código
			</Button>
		</form>
		{#snippet pie()}
			¿Te acordaste? <a href={ingresar}>Ingresá</a>
		{/snippet}
	</CuentaAcceso>
{/if}
