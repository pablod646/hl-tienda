<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Button, Input, Note } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';
	import SinCuentas from '$lib/components/SinCuentas.svelte';

	let { data, form } = $props();
	let enviando = $state<string | null>(null);
	// El mail al que se mandó el código: el de la cookie, o el que se escribió acá.
	let escrito = $state('');
	let email = $derived(form?.email || data.email || escrito.trim().toLowerCase());
	// Un código vencido o con demasiados intentos ya no sirve: lo que sigue es pedir otro.
	let pedirOtro = $derived(form?.motivo === 'vencido' || form?.motivo === 'intentos');
	// Desde otro dispositivo (el mail abierto en el celular) hace falta la contraseña: tener el
	// mail solo no prueba que la cuenta sea de quien la confirma.
	let pideClave = $derived(!data.conPrueba || form?.motivo === 'clave');

	const con =
		(cual: string): SubmitFunction =>
		() => {
			enviando = cual;
			return async ({ update }) => {
				await update({ reset: false });
				enviando = null;
			};
		};
</script>

<svelte:head><title>Confirmá tu mail — Herramientas Litoral</title></svelte:head>

{#if !data.cuentas}
	<SinCuentas />
{:else if data.enlace}
	<CuentaAcceso
		titulo="Confirmá tu mail"
		descripcion={pideClave
			? 'Escribí la contraseña que elegiste y tocá el botón para terminar de crear tu cuenta.'
			: 'Tocá el botón para terminar de crear tu cuenta.'}
	>
		<form
			method="POST"
			action="?/enlace"
			class="ts flex flex-col gap-base"
			use:enhance={con('enlace')}
		>
			<input type="hidden" name="enlace" value={data.enlace} />
			<input type="hidden" name="volver" value={data.volver} />
			{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
			{#if pideClave}
				<Input
					label="Contraseña"
					type="password"
					name="clave"
					autocomplete="current-password"
					required
				/>
			{/if}
			<Button type="submit" variant="primary" loading={enviando === 'enlace'}>
				Confirmar mi mail
			</Button>
		</form>
		{#snippet pie()}
			¿Ya la confirmaste? <a href="/cuenta/ingresar">Ingresá</a>
		{/snippet}
	</CuentaAcceso>
{:else}
	<CuentaAcceso
		titulo="Confirmá tu mail"
		descripcion={email
			? `Te mandamos un código de 6 números a ${email}.`
			: 'Escribí tu mail y el código de 6 números que te mandamos.'}
	>
		<div class="ts flex flex-col gap-base">
			{#if data.sinVerificar && !form}
				<Note variant="info">Todavía no confirmaste tu mail. Te mandamos un código nuevo.</Note>
			{/if}
			{#if form?.reenviado}
				<Note variant="success">
					Te mandamos otro código. Si no lo ves, revisá el correo no deseado.
				</Note>
			{:else if form?.mensaje}
				<Note variant="danger">{form.mensaje}</Note>
			{/if}
			<form
				method="POST"
				action="?/codigo"
				class="ts flex flex-col gap-base"
				use:enhance={con('codigo')}
			>
				<input type="hidden" name="volver" value={data.volver} />
				{#if data.email}
					<input type="hidden" name="email" value={data.email} />
				{:else}
					<Input
						label="Mail"
						type="email"
						name="email"
						autocomplete="email"
						required
						bind:value={escrito}
						error={form?.errores?.email}
					/>
				{/if}
				{#if !pedirOtro}
					<Input
						label="Código"
						name="codigo"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength={7}
						required
						error={form?.errores?.codigo}
					/>
					{#if pideClave}
						<Input
							label="Contraseña"
							type="password"
							name="clave"
							autocomplete="current-password"
							required
							hint="La que elegiste al crear la cuenta."
						/>
					{/if}
					<Button type="submit" variant="primary" loading={enviando === 'codigo'}>Confirmar</Button>
				{/if}
			</form>
			<form method="POST" action="?/reenviar" use:enhance={con('reenviar')}>
				<input type="hidden" name="email" value={email} />
				<Button
					type="submit"
					variant={pedirOtro ? 'primary' : 'ghost'}
					class="w-full"
					loading={enviando === 'reenviar'}
					disabled={!email}
				>
					Mandarme otro código
				</Button>
			</form>
		</div>
		{#snippet pie()}
			¿Te equivocaste de mail? <a href="/cuenta/registro">Volvé a crear la cuenta</a>
		{/snippet}
	</CuentaAcceso>
{/if}
