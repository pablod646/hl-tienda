<script lang="ts">
	// El resumen de la cuenta: los últimos pedidos y los datos. Es un índice: no tiene primario.
	import { invalidateAll } from '$app/navigation';
	import { Button, Card, EmptyState, Icon, Note } from '@taishods/ui';
	import TablaPedidos from '$lib/components/TablaPedidos.svelte';

	let { data } = $props();
	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
	const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? '';
	const documento = (d: string | null) =>
		!d ? null : d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : d;
</script>

<svelte:head><title>Mi cuenta — Herramientas Litoral</title></svelte:head>

{#snippet error(que: string)}
	<Note variant="danger">
		No pudimos cargar {que}. Probá de nuevo en un momento.
		{#snippet actions()}
			<Button variant="secondary" size="sm" loading={reintentando} onclick={reintentar}>
				Reintentar
			</Button>
		{/snippet}
	</Note>
{/snippet}

{#snippet dato(etiqueta: string, valor: string | null)}
	<div class="ts flex flex-col gap-quarter min-w-0">
		<p class="ts type-label-12 color-subtle">{etiqueta}</p>
		{#if valor}
			<p class="ts type-copy-14 truncate">{valor}</p>
		{:else}
			<p class="ts type-copy-14 color-subtle">Sin cargar</p>
		{/if}
	</div>
{/snippet}

<div class="ts w-full flex flex-col gap-section">
	<h1 class="ts type-heading-32">
		Hola{data.cliente?.nombre ? `, ${primerNombre(data.cliente.nombre)}` : ''}
	</h1>

	<!-- En pantallas anchas, pedidos y datos lado a lado (a 1024 px la tabla se apilaría). -->
	<div class="ts grid gap-section xl:grid-cols-3">
		<section
			class="ts flex flex-col gap-base min-w-0 xl:col-span-2"
			aria-labelledby="titulo-pedidos"
		>
			<div class="ts flex flex-col gap-quarter">
				<h2 class="ts type-heading-20" id="titulo-pedidos">Mis pedidos</h2>
				<p class="ts type-copy-14 color-subtle">
					Incluye las compras que hiciste sin cuenta con este mail.
				</p>
			</div>
			{#if !data.pedidos}
				{@render error('tus pedidos')}
			{:else if data.pedidos.length === 0}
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
				<TablaPedidos pedidos={data.pedidos} tituloId="titulo-pedidos" />
				{#if data.hayMas}
					<div class="ts flex justify-center">
						<Button variant="secondary" class="w-full sm:w-auto" href="/cuenta/pedidos">
							Ver todos mis pedidos
						</Button>
					</div>
				{/if}
			{/if}
		</section>

		<section class="ts flex flex-col gap-base min-w-0" aria-labelledby="titulo-datos">
			<h2 class="ts type-heading-20" id="titulo-datos">Mis datos</h2>
			{#if !data.datos}
				{@render error('tus datos')}
			{:else}
				<Card padding="md">
					<div class="ts flex flex-col gap-base">
						{@render dato('Nombre y apellido', data.datos.nombre)}
						{@render dato('Mail', data.datos.email)}
						{@render dato('Teléfono', data.datos.telefono)}
						{@render dato('DNI o CUIT', documento(data.datos.documento))}
						<div>
							<Button variant="secondary" href="/cuenta/datos">Editar mis datos</Button>
						</div>
					</div>
				</Card>
			{/if}
		</section>
	</div>

	<form method="POST" action="/cuenta/salir">
		<Button type="submit" variant="ghost">
			{#snippet prefix()}<Icon name="log-out" size={18} />{/snippet}
			Salir
		</Button>
	</form>
</div>
