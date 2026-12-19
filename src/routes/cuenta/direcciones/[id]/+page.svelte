<script lang="ts">
	// Agregar o editar una dirección guardada. Borrar va abajo, con confirmación (AlertDialog).
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { AlertDialog, Button, Card, Checkbox, Icon, Note } from '@taishods/ui';
	import CamposDireccion from '$lib/components/CamposDireccion.svelte';
	import {
		direccionDeHl,
		erroresDeDireccion,
		lineaCalle,
		MAX_DIRECCIONES,
		type Direccion
	} from '$lib/cuentaDatos';

	let { data, form } = $props();

	// svelte-ignore state_referenced_locally
	let direccion = $state<Direccion>(direccionDeHl(form?.valores ?? data.direccion));
	// La primera que se guarda queda principal sola; la principal no se desmarca (se elige otra).
	let esPrincipal = $derived(!!data.direccion?.principal);
	// svelte-ignore state_referenced_locally
	let principal = $state(!!data.direccion?.principal);
	let intento = $state(false);
	let errores = $derived(
		intento ? { ...erroresDeDireccion(direccion), ...(form?.errores ?? {}) } : (form?.errores ?? {})
	);
	let guardando = $state(false);
	let borrando = $state(false);
	let confirmar = $state(false);
	let formBorrar = $state<HTMLFormElement>();
	let lleno = $derived(data.nueva && data.cantidad >= MAX_DIRECCIONES);

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
	let titulo = $derived(data.nueva ? 'Agregar dirección' : 'Editar dirección');
</script>

<svelte:head><title>{titulo} — Herramientas Litoral</title></svelte:head>

<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-section">
	<div class="ts flex flex-col gap-base">
		<div>
			<Button variant="ghost" size="sm" href="/cuenta/direcciones">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mis direcciones
			</Button>
		</div>
		<h1 class="ts type-heading-32">{titulo}</h1>
	</div>

	{#if !data.cargada}
		<Note variant="danger">
			No pudimos cargar tus direcciones. Probá de nuevo en un momento.
			{#snippet actions()}
				<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
					Reintentar
				</Button>
			{/snippet}
		</Note>
	{:else if lleno}
		<Note variant="info">
			Ya tenés {MAX_DIRECCIONES} direcciones guardadas. Borrá una para agregar otra.
		</Note>
	{:else}
		<Card padding="md">
			<form
				method="POST"
				action="?/guardar"
				class="ts flex flex-col gap-base"
				novalidate
				use:enhance={({ cancel }) => {
					intento = true;
					if (Object.keys(erroresDeDireccion(direccion)).length) return cancel();
					guardando = true;
					return async ({ update }) => {
						await update({ reset: false });
						guardando = false;
					};
				}}
			>
				{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
				<CamposDireccion bind:direccion {errores} conAlias nombres />
				{#if esPrincipal}
					<Checkbox
						label="Es mi dirección principal"
						checked
						disabled
						description="Para cambiarla, elegí otra como principal."
					/>
				{:else if !data.nueva || data.cantidad > 0}
					<Checkbox
						name="principal"
						label="Es mi dirección principal"
						description="Aparece primero cuando comprás."
						bind:checked={principal}
					/>
				{/if}
				<div>
					<Button type="submit" variant="primary" loading={guardando}>Guardar</Button>
				</div>
			</form>
		</Card>

		{#if !data.nueva && data.direccion}
			<form
				method="POST"
				action="?/borrar"
				bind:this={formBorrar}
				use:enhance={() => {
					borrando = true;
					return async ({ update }) => {
						await update();
						borrando = false;
					};
				}}
			>
				<Button variant="danger" loading={borrando} onclick={() => (confirmar = true)}>
					{#snippet prefix()}<Icon name="trash-2" size={18} />{/snippet}
					Borrar esta dirección
				</Button>
			</form>
		{/if}
	{/if}
</div>

<AlertDialog
	bind:open={confirmar}
	variant="danger"
	title="¿Borrar esta dirección?"
	confirmLabel="Borrar"
	cancelLabel="Conservarla"
	onconfirm={() => formBorrar?.requestSubmit()}
>
	{data.direccion ? lineaCalle(direccionDeHl(data.direccion)) : ''}{esPrincipal
		? '. Pasa a ser tu principal la que usaste más recientemente.'
		: '.'} Tus pedidos no cambian.
</AlertDialog>
