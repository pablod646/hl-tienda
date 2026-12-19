<script lang="ts">
	// Mis datos: se editan nombre, teléfono y documento; la contraseña y la baja van a sus páginas.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Button, Card, Icon, Input, Note, Separator, toast } from '@taishods/ui';

	let { data, form } = $props();
	let guardando = $state(false);
	// Lo que se muestra: lo último que se escribió (si hubo error) o lo guardado.
	let valores = $derived(form?.valores ?? data.datos);

	onMount(() => {
		if (data.claveCambiada) history.replaceState(history.state, '', location.pathname);
	});

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
</script>

<svelte:head><title>Mis datos — Herramientas Litoral</title></svelte:head>

<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-section">
	<div class="ts flex flex-col gap-base">
		<div>
			<Button variant="ghost" size="sm" href="/cuenta">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mi cuenta
			</Button>
		</div>
		<h1 class="ts type-heading-32">Mis datos</h1>
		{#if data.claveCambiada}
			<Note variant="success" title="Cambiaste tu contraseña">
				Cerramos tu sesión en los otros dispositivos. En este dispositivo seguís adentro.
			</Note>
		{/if}
	</div>

	{#if !data.datos}
		<Note variant="danger">
			No pudimos cargar tus datos. Probá de nuevo en un momento.
			{#snippet actions()}
				<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
					Reintentar
				</Button>
			{/snippet}
		</Note>
	{:else}
		<Card padding="md">
			<form
				method="POST"
				class="ts flex flex-col gap-base"
				use:enhance={() => {
					guardando = true;
					return async ({ result, update }) => {
						await update({ reset: false });
						guardando = false;
						if (result.type === 'success') toast('Guardamos tus datos', { variant: 'success' });
					};
				}}
			>
				{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
				<Input
					label="Mail"
					readonly
					value={data.datos.email}
					hint="Por ahora el mail no se puede cambiar."
				/>
				<Input
					label="Nombre y apellido"
					name="nombre"
					autocomplete="name"
					required
					value={valores?.nombre ?? ''}
					error={form?.errores?.nombre}
				/>
				<div class="ts grid gap-base sm:grid-cols-2">
					<Input
						label="Teléfono (opcional)"
						name="telefono"
						type="tel"
						autocomplete="tel"
						value={valores?.telefono ?? ''}
						error={form?.errores?.telefono}
					/>
					<Input
						label="DNI o CUIT (opcional)"
						name="documento"
						inputmode="numeric"
						value={valores?.documento ?? ''}
						error={form?.errores?.documento}
					/>
				</div>
				<p class="ts type-copy-12 color-subtle">
					Los usamos para completar tus datos cuando comprás, así no los escribís de nuevo.
				</p>
				<div>
					<Button type="submit" variant="primary" loading={guardando}>Guardar</Button>
				</div>
			</form>
		</Card>

		<div class="ts flex flex-col gap-half">
			<h2 class="ts type-heading-20">Contraseña</h2>
			<p class="ts type-copy-14 color-subtle">Para cambiarla te pedimos la actual.</p>
			<div>
				<Button variant="secondary" href="/cuenta/clave">Cambiar la contraseña</Button>
			</div>
		</div>

		<Separator />

		<div class="ts flex flex-col gap-half">
			<h2 class="ts type-heading-20">Dar de baja la cuenta</h2>
			<p class="ts type-copy-14 color-subtle">
				Borramos tus datos de la cuenta y cerramos tu sesión en todos los dispositivos. Tus pedidos
				no se borran.
			</p>
			<div>
				<Button variant="danger" href="/cuenta/baja">Dar de baja la cuenta</Button>
			</div>
		</div>
	{/if}
</div>
