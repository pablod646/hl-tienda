<script lang="ts">
	// Dar de baja la cuenta. Con pedidos en curso no se ofrece: se dice cuáles y qué hacer. Sin
	// ellos, contraseña + confirmación (AlertDialog: el fondo no la cierra).
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { AlertDialog, Button, EmptyState, Icon, Input, Note, VisuallyHidden } from '@taishods/ui';
	import TablaPedidos from '$lib/components/TablaPedidos.svelte';

	let { data, form } = $props();
	let formulario = $state<HTMLFormElement | null>(null);
	let confirmar = $state(false);
	let enviando = $state(false);
	// La confirmación del diálogo: recién con ella el formulario se envía.
	let confirmado = false;
	// Si al enviar apareció un pedido en curso (se pagó mientras tanto), manda lo que dijo HL.
	let enCurso = $derived(form?.enCurso ?? data.enCurso);

	function pedirConfirmacion() {
		if (formulario?.reportValidity()) confirmar = true;
	}

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
</script>

<svelte:head><title>Dar de baja la cuenta — Herramientas Litoral</title></svelte:head>

<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-base">
	{#if form?.hecha || data.hecha}
		<VisuallyHidden><h1>Dar de baja la cuenta</h1></VisuallyHidden>
		<EmptyState
			icon="circle-check"
			title="Diste de baja tu cuenta"
			description="Borramos tus datos de la cuenta y cerramos tu sesión en todos los dispositivos. Podés seguir comprando sin cuenta cuando quieras."
		>
			{#snippet actions()}
				<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<div>
			<Button variant="ghost" size="sm" href="/cuenta/datos">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mis datos
			</Button>
		</div>
		<h1 class="ts type-heading-32">Dar de baja la cuenta</h1>

		{#if !enCurso}
			<Note variant="danger">
				No pudimos revisar si tenés pedidos en curso. Probá de nuevo en un momento.
				{#snippet actions()}
					<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
						Reintentar
					</Button>
				{/snippet}
			</Note>
		{:else if enCurso.length > 0}
			<Note
				variant="warning"
				title={enCurso.length === 1
					? 'Tenés un pedido en curso'
					: `Tenés ${enCurso.length} pedidos en curso`}
			>
				Para dar de baja la cuenta, primero tienen que terminar. Si un pedido espera el pago, pagalo
				o esperá a que venza (la fecha está en su página). Si ya lo pagaste, esperá a recibirlo o a
				retirarlo.
			</Note>
			<h2 class="ts type-heading-20" id="titulo-en-curso">Pedidos en curso</h2>
			<TablaPedidos pedidos={enCurso} tituloId="titulo-en-curso" />
		{:else}
			<div class="ts flex flex-col gap-half">
				<p class="ts type-copy-14">Al dar de baja la cuenta:</p>
				<ul class="ts flex flex-col gap-quarter type-copy-14 list-disc ps-base">
					<li>
						Cerramos tu sesión en todos los dispositivos y borramos tus datos de la cuenta y tus
						favoritos.
					</li>
					<li>
						Tus pedidos no se borran: son comprobantes de compra. Los seguís viendo con el enlace
						del mail de cada uno, pero ya no en una lista.
					</li>
					<li>
						Podés seguir comprando sin cuenta. Si más adelante creás otra cuenta con este mail, va a
						empezar sin tus pedidos anteriores.
					</li>
				</ul>
			</div>
			<form
				method="POST"
				class="ts flex flex-col gap-base"
				bind:this={formulario}
				use:enhance={({ cancel }) => {
					// Enter en el campo: primero se confirma.
					if (!confirmado) {
						cancel();
						pedirConfirmacion();
						return;
					}
					confirmado = false;
					enviando = true;
					return async ({ update }) => {
						await update({ reset: false });
						enviando = false;
						confirmar = false;
					};
				}}
			>
				{#if form?.mensaje}<Note variant="danger">{form.mensaje}</Note>{/if}
				<Input
					label="Contraseña"
					hint="La pedimos para confirmar que sos vos."
					type="password"
					name="clave"
					autocomplete="current-password"
					required
					error={form?.errores?.clave}
				/>
				<div>
					<Button variant="danger" loading={enviando} onclick={pedirConfirmacion}>
						Dar de baja la cuenta
					</Button>
				</div>
			</form>
		{/if}
	{/if}
</div>

<AlertDialog
	bind:open={confirmar}
	variant="danger"
	title="¿Dar de baja tu cuenta?"
	confirmLabel="Dar de baja la cuenta"
	cancelLabel="Conservar la cuenta"
	onconfirm={() => {
		confirmado = true;
		formulario?.requestSubmit();
	}}
>
	Borramos tus datos de la cuenta y cerramos tu sesión en todos los dispositivos. Tus pedidos no se
	borran. No se puede deshacer.
</AlertDialog>
