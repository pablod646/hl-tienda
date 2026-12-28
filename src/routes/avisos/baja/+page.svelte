<script lang="ts">
	// «No quiero más avisos»: a esta página lleva el enlace del mail de un aviso de stock. Abrirla
	// no cancela nada; el botón sí, y cancela todos los avisos que esperaba ese mail.
	import { enhance } from '$app/forms';
	import { Button, EmptyState, Note, VisuallyHidden } from '@taishods/ui';
	import CuentaAcceso from '$lib/components/CuentaAcceso.svelte';
	import { avisos } from '$lib/avisos.svelte';

	let { data, form } = $props();
	let enviando = $state(false);
	let hecho = $derived(form?.resultado === 'hecho');
	let invalido = $derived(!data.valido || form?.resultado === 'invalido');

	// Lo que este navegador recordaba como pedido ya no espera nada.
	$effect(() => {
		if (hecho) avisos.olvidarTodo();
	});
</script>

<svelte:head><title>Dejar de recibir avisos de stock — Herramientas Litoral</title></svelte:head>

{#if hecho || invalido}
	<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-base">
		<VisuallyHidden><h1>Dejar de recibir avisos de stock</h1></VisuallyHidden>
		{#if hecho}
			<EmptyState
				icon="circle-check"
				title="Listo, no te mandamos más avisos"
				description="Si cambiás de idea, podés pedir el aviso de nuevo desde la página del producto."
			>
				{#snippet actions()}
					<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
				{/snippet}
			</EmptyState>
		{:else}
			<EmptyState
				icon="link-2-off"
				title="Este enlace no sirve"
				description="Revisá que esté completo, tal como te lo mandamos por mail."
			>
				{#snippet actions()}
					<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
				{/snippet}
			</EmptyState>
		{/if}
	</div>
{:else}
	<CuentaAcceso
		titulo="Dejar de recibir avisos de stock"
		descripcion="Vamos a cancelar todos los avisos de stock que estés esperando en este mail. Los mails de tus compras te siguen llegando."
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
			{#if form?.resultado === 'error'}
				<Note variant="danger">No pudimos cancelar los avisos. Probá de nuevo en un momento.</Note>
			{/if}
			<Button type="submit" variant="primary" loading={enviando}>No quiero más avisos</Button>
		</form>
	</CuentaAcceso>
{/if}
