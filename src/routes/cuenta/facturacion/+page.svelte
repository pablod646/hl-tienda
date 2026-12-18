<script lang="ts">
	// Datos de facturación de la cuenta. Borrarlos va abajo, con confirmación (AlertDialog).
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { AlertDialog, Button, Card, Icon, Note, toast } from '@taishods/ui';
	import CamposFacturacion from '$lib/components/CamposFacturacion.svelte';
	import { erroresDeFacturacion, type Facturacion } from '$lib/cuentaDatos';

	let { data, form } = $props();

	const vacia: Facturacion = { razon_social: '', cuit: '', iva: '' };
	// svelte-ignore state_referenced_locally
	let facturacion = $state<Facturacion>({ ...(data.facturacion ?? vacia) });
	let intento = $state(false);
	let errores = $derived(
		intento
			? { ...erroresDeFacturacion(facturacion), ...(form?.errores ?? {}) }
			: (form?.errores ?? {})
	);
	let guardando = $state(false);
	let borrando = $state(false);
	let confirmar = $state(false);
	let formBorrar = $state<HTMLFormElement>();

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
</script>

<svelte:head><title>Facturación — Herramientas Litoral</title></svelte:head>

<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-section">
	<div class="ts flex flex-col gap-base">
		<div>
			<Button variant="ghost" size="sm" href="/cuenta">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mi cuenta
			</Button>
		</div>
		<h1 class="ts type-heading-32">Facturación</h1>
		<p class="ts type-copy-14 color-subtle">
			Si necesitás factura con CUIT, guardá tus datos y los completamos cuando comprás. Si no, te
			hacemos la factura como consumidor final.
		</p>
	</div>

	{#if !data.cargada}
		<Note variant="danger">
			No pudimos cargar tus datos de facturación. Probá de nuevo en un momento.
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
				action="?/guardar"
				class="ts flex flex-col gap-base"
				novalidate
				use:enhance={({ cancel }) => {
					intento = true;
					if (Object.keys(erroresDeFacturacion(facturacion)).length) return cancel();
					guardando = true;
					return async ({ result, update }) => {
						await update({ reset: false });
						guardando = false;
						intento = false;
						if (result.type === 'success')
							toast('Guardamos tus datos de facturación', { variant: 'success' });
					};
				}}
			>
				{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
				<CamposFacturacion bind:facturacion {errores} nombres />
				<div>
					<Button type="submit" variant="primary" loading={guardando}>Guardar</Button>
				</div>
			</form>
		</Card>

		{#if data.facturacion}
			<form
				method="POST"
				action="?/borrar"
				bind:this={formBorrar}
				use:enhance={() => {
					borrando = true;
					return async ({ result, update }) => {
						await update();
						borrando = false;
						if (result.type === 'success') {
							facturacion = { ...vacia };
							toast('Borramos tus datos de facturación', { variant: 'success' });
						}
					};
				}}
			>
				<Button variant="danger" loading={borrando} onclick={() => (confirmar = true)}>
					{#snippet prefix()}<Icon name="trash-2" size={18} />{/snippet}
					Borrar datos de facturación
				</Button>
			</form>
		{/if}
	{/if}
</div>

<AlertDialog
	bind:open={confirmar}
	variant="danger"
	title="¿Borrar tus datos de facturación?"
	confirmLabel="Borrar"
	cancelLabel="Conservarlos"
	onconfirm={() => formBorrar?.requestSubmit()}
>
	Tus próximas compras se facturan como consumidor final, salvo que cargues un CUIT al pagar. Las
	facturas de tus pedidos no cambian.
</AlertDialog>
