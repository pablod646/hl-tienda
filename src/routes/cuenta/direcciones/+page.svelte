<script lang="ts">
	// Mis direcciones: la fila entera abre la dirección para editarla o borrarla. En angosto la
	// tabla se apila en fichas (`responsive`).
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { Badge, Button, EmptyState, Icon, Note, Table, toast } from '@taishods/ui';
	import {
		lineaCalle,
		lineaLocalidad,
		MAX_DIRECCIONES,
		type DireccionDeCuenta
	} from '$lib/cuentaDatos';

	let { data } = $props();

	const columnas = [
		{ key: 'direccion', label: 'Dirección' },
		{ key: 'recibe', label: 'Recibe' }
	];
	const avisos: Record<string, string> = {
		guardada: 'Guardamos la dirección',
		borrada: 'Borramos la dirección'
	};

	onMount(() => {
		const aviso = data.hecho ? avisos[data.hecho] : null;
		if (aviso) toast(aviso, { variant: 'success' });
		if (data.hecho) history.replaceState(history.state, '', location.pathname);
	});

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
	let lleno = $derived((data.direcciones?.length ?? 0) >= MAX_DIRECCIONES);
	const fila = (d: DireccionDeCuenta) => ({
		calle: d.calle,
		numero: d.numero,
		piso: d.piso ?? ''
	});
</script>

<svelte:head><title>Mis direcciones — Herramientas Litoral</title></svelte:head>

<div class="ts w-full flex flex-col gap-section">
	<div class="ts flex flex-col gap-base">
		<div>
			<Button variant="ghost" size="sm" href="/cuenta">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mi cuenta
			</Button>
		</div>
		<div class="ts flex flex-wrap items-center justify-between gap-base">
			<h1 class="ts type-heading-32" id="titulo-direcciones">Mis direcciones</h1>
			{#if data.direcciones && data.direcciones.length > 0 && !lleno}
				<Button variant="primary" href="/cuenta/direcciones/nueva">
					{#snippet prefix()}<Icon name="plus" size={18} />{/snippet}
					Agregar dirección
				</Button>
			{/if}
		</div>
		<p class="ts type-copy-14 color-subtle">
			Las usamos para completar el envío cuando comprás. La principal es la que aparece primero.
		</p>
	</div>

	{#if !data.direcciones}
		<Note variant="danger">
			No pudimos cargar tus direcciones. Probá de nuevo en un momento.
			{#snippet actions()}
				<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
					Reintentar
				</Button>
			{/snippet}
		</Note>
	{:else if data.direcciones.length === 0}
		<EmptyState
			icon="map-pin"
			title="Todavía no guardaste direcciones"
			description="Guardá la dirección a la que te mandamos los pedidos y no la escribas cada vez."
		>
			{#snippet actions()}
				<Button variant="primary" href="/cuenta/direcciones/nueva">Agregar dirección</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<Table
			data={data.direcciones}
			columns={columnas}
			responsive
			ariaLabelledby="titulo-direcciones"
			onrowclick={(d) => goto(`/cuenta/direcciones/${d.id}`)}
		>
			{#snippet cell({ col, row })}
				{#if col.key === 'direccion'}
					<div class="ts flex flex-col min-w-0">
						<span class="ts flex flex-wrap items-center gap-half">
							<span class="ts type-label-14-strong">
								{row.alias ? row.alias : lineaCalle(fila(row))}
							</span>
							{#if row.principal}<Badge size="sm" variant="brand">Principal</Badge>{/if}
						</span>
						<span class="ts type-copy-12 color-subtle">
							{row.alias ? `${lineaCalle(fila(row))} · ` : ''}{lineaLocalidad(row)}
						</span>
					</div>
				{:else}
					<span class="ts type-copy-14 color-subtle">{row.recibe_nombre ?? 'Vos'}</span>
				{/if}
			{/snippet}
		</Table>
		{#if lleno}
			<p class="ts type-copy-14 color-subtle">
				Ya tenés {MAX_DIRECCIONES} direcciones guardadas. Borrá una para agregar otra.
			</p>
		{/if}
	{/if}
</div>
