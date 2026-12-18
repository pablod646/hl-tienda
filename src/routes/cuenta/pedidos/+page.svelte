<script lang="ts">
	// Mis pedidos: la lista entera, de a 20. «Ver más» agrega al final: lo ya listado no se mueve.
	import { goto, invalidateAll } from '$app/navigation';
	import { Button, EmptyState, Icon, Note, toast } from '@taishods/ui';
	import TablaPedidos from '$lib/components/TablaPedidos.svelte';
	import type { PedidoDeCuenta } from '$lib/estadoPedido';

	let { data } = $props();
	let extra = $state<PedidoDeCuenta[]>([]);
	let siguienteExtra = $state<number | null | undefined>(undefined);
	let pedidos = $derived([...(data.pedidos ?? []), ...extra]);
	let siguiente = $derived(siguienteExtra === undefined ? data.siguiente : siguienteExtra);

	let trayendo = $state(false);
	async function verMas() {
		if (!siguiente) return;
		trayendo = true;
		try {
			const r = await fetch(`/cuenta/pedidos/mas?desde=${siguiente}`);
			if (r.status === 401) {
				await goto('/cuenta/ingresar?volver=%2Fcuenta%2Fpedidos');
				return;
			}
			const c = await r.json();
			if (!c.ok) throw new Error();
			extra = [...extra, ...c.pedidos];
			siguienteExtra = c.siguiente;
		} catch {
			toast('No pudimos traer más pedidos', {
				description: 'Probá de nuevo en un momento.',
				variant: 'danger'
			});
		} finally {
			trayendo = false;
		}
	}

	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
</script>

<svelte:head><title>Mis pedidos — Herramientas Litoral</title></svelte:head>

<div class="ts w-full flex flex-col gap-section">
	<div class="ts flex flex-col gap-base">
		<div>
			<Button variant="ghost" size="sm" href="/cuenta">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mi cuenta
			</Button>
		</div>
		<div class="ts flex flex-col gap-quarter">
			<h1 class="ts type-heading-32" id="titulo-pedidos">Mis pedidos</h1>
			<p class="ts type-copy-14 color-subtle">
				Incluye las compras que hiciste sin cuenta con este mail.
			</p>
		</div>
	</div>

	{#if !data.pedidos}
		<Note variant="danger">
			No pudimos cargar tus pedidos. Probá de nuevo en un momento.
			{#snippet actions()}
				<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
					Reintentar
				</Button>
			{/snippet}
		</Note>
	{:else if pedidos.length === 0}
		<EmptyState
			icon="package"
			title="Todavía no compraste"
			description="Cuando compres, vas a ver acá tus pedidos y cómo van."
		>
			{#snippet actions()}
				<Button variant="secondary" href="/buscar">Ver el catálogo</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="ts flex flex-col gap-base">
			<TablaPedidos {pedidos} tituloId="titulo-pedidos" />
			{#if siguiente}
				<div class="ts flex justify-center">
					<Button variant="secondary" class="w-full sm:w-auto" loading={trayendo} onclick={verMas}>
						Ver más
					</Button>
				</div>
			{/if}
		</div>
	{/if}
</div>
