<script lang="ts">
	// Los pedidos de la cuenta: la fila entera abre la página del pedido. En angosto la tabla se
	// apila en fichas (`responsive`). La usan el resumen, Mis pedidos y la baja.
	import { goto } from '$app/navigation';
	import { Badge, Table } from '@taishods/ui';
	import { etiquetaEstado, type PedidoDeCuenta } from '$lib/estadoPedido';
	import { formatPrecio } from '$lib/precio';

	// El nombre de la tabla es el título visible que la encabeza (su id).
	let { pedidos, tituloId }: { pedidos: PedidoDeCuenta[]; tituloId: string } = $props();

	const columnas = [
		{ key: 'numero', label: 'Pedido' },
		{ key: 'titulo', label: 'Productos' },
		{ key: 'estado', label: 'Estado' },
		{ key: 'total', label: 'Total', align: 'right' as const }
	];

	const fecha = (f: string) =>
		new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });

	const productos = (p: PedidoDeCuenta) =>
		!p.titulo
			? `${p.unidades} ${p.unidades === 1 ? 'producto' : 'productos'}`
			: p.renglones > 1
				? `${p.titulo} y ${p.renglones - 1} más`
				: p.unidades > 1
					? `${p.unidades} × ${p.titulo}`
					: p.titulo;

	const etiqueta = (p: PedidoDeCuenta) =>
		etiquetaEstado({
			estado: p.estado,
			listo: !!p.listo,
			entrega: p.entrega,
			despachado: !!p.despachado,
			revisar: p.revisar
		});
</script>

<Table
	data={pedidos}
	columns={columnas}
	responsive
	ariaLabelledby={tituloId}
	onrowclick={(p) => goto(`/pedido/${p.codigo}`)}
>
	{#snippet cell({ col, row })}
		{#if col.key === 'numero'}
			<div class="ts flex flex-col min-w-0">
				<span class="ts type-label-14-strong">N° {row.numero}</span>
				<span class="ts type-copy-12 color-subtle">{fecha(row.created_at)}</span>
			</div>
		{:else if col.key === 'titulo'}
			<span class="ts type-copy-14 line-clamp-2">{productos(row)}</span>
		{:else if col.key === 'estado'}
			{@const e = etiqueta(row)}
			<Badge variant={e.variante}>{e.texto}</Badge>
		{:else}
			<span class="ts type-label-14 tabular-nums">{formatPrecio(row.total)}</span>
		{/if}
	{/snippet}
</Table>
