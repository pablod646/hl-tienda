<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button, Card, Icon, Note } from '@taishods/ui';

	let { data } = $props();
	let reintentando = $state(false);
	async function reintentar() {
		reintentando = true;
		await invalidateAll();
		reintentando = false;
	}
	const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? '';
</script>

<svelte:head><title>Mi cuenta — Herramientas Litoral</title></svelte:head>

<div class="ts w-full max-w-modal-lg mx-auto flex flex-col gap-base py-double">
	<div class="ts flex flex-col gap-quarter min-w-0">
		<h1 class="ts type-heading-24">
			Hola{data.cliente?.nombre ? `, ${primerNombre(data.cliente.nombre)}` : ''}
		</h1>
		{#if data.datos}<p class="ts type-copy-14 color-subtle truncate">{data.datos.email}</p>{/if}
	</div>

	{#if !data.datos}
		<Note variant="danger">No pudimos cargar tu cuenta. Probá de nuevo en un momento.</Note>
		<div>
			<Button variant="secondary" loading={reintentando} onclick={reintentar}>Reintentar</Button>
		</div>
	{:else}
		<Card padding="md">
			<div class="ts flex flex-col gap-half">
				<div class="ts flex items-center gap-half">
					<Icon name="package" size={20} />
					<h2 class="ts type-heading-16">Mis pedidos</h2>
				</div>
				<p class="ts type-copy-14 color-subtle">
					Muy pronto vas a ver acá tus compras. Mientras tanto, el enlace de cada pedido está en el
					mail que te mandamos al comprar.
				</p>
			</div>
		</Card>
		<Card padding="md">
			<div class="ts flex flex-col gap-base">
				<div class="ts flex items-center gap-half">
					<Icon name="user" size={20} />
					<h2 class="ts type-heading-16">Mis datos</h2>
				</div>
				<div class="ts flex flex-col gap-quarter min-w-0">
					<p class="ts type-label-12 color-subtle">Nombre</p>
					<p class="ts type-copy-14">{data.datos.nombre}</p>
				</div>
				<div class="ts flex flex-col gap-quarter min-w-0">
					<p class="ts type-label-12 color-subtle">Mail</p>
					<p class="ts type-copy-14 truncate">{data.datos.email}</p>
				</div>
			</div>
		</Card>
	{/if}

	<form method="POST" action="/cuenta/salir">
		<Button type="submit" variant="ghost">
			{#snippet prefix()}<Icon name="log-out" size={18} />{/snippet}
			Salir
		</Button>
	</form>
</div>
