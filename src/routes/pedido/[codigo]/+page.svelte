<script lang="ts">
	// La página de un pedido: su estado y qué sigue. La dirección lleva un código que sólo conoce
	// quien compró; es su comprobante. Los datos vienen de HL en cada visita.
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { Badge, Button, Card, Icon, Link, Note, Separator, toast } from '@taishods/ui';
	import { carrito, PEDIDO_EN_CURSO } from '$lib/carrito.svelte';
	import { formatPrecio } from '$lib/precio';
	import { etiquetaEstado } from '$lib/estadoPedido';
	import Contacto from '$lib/components/Contacto.svelte';

	let { data } = $props();
	let p = $derived(data.pedido);
	// Pagado no es «pasá a buscarlo»: primero el depósito lo arma. HL avisa con `listo` cuando el
	// bulto ya está en el mostrador.
	let listo = $derived(p.estado === 'pagado' && !!p.listo && !p.a_revisar);
	// Con envío: lo lleva un correo (lo dice HL). Despachado = ya se lo entregamos.
	let conEnvio = $derived(p.entrega !== 'retiro');
	let envio = $derived(p.envio_andreani ?? null);
	let despachado = $derived(p.estado === 'pagado' && conEnvio && !!envio?.despachado_en);
	let destino = $derived(envio?.destino ?? null);
	let correo = $derived(envio?.transportista || destino?.transportista || 'el correo');
	let destinoTexto = $derived(
		!destino
			? ''
			: destino.tipo === 'sucursal'
				? `Sucursal${destino.transportista ? ` de ${destino.transportista}` : ''} ${destino.nombre ?? ''}: ${[destino.direccion, destino.localidad, destino.provincia].filter(Boolean).join(', ')}`
				: `${destino.calle} ${destino.numero}${destino.piso ? ', ' + destino.piso : ''}, ${destino.localidad}, ${destino.provincia} (${destino.cp})`
	);
	let eventos = $derived([...(envio?.seguimiento?.eventos ?? [])].reverse());

	const TITULO = {
		pagado: '¡Listo! Recibimos tu pago',
		entregado: 'Pedido entregado',
		pendiente: 'Tu pedido está reservado',
		vencido: 'El pedido venció sin pagarse',
		cancelado: 'El pedido se canceló'
	};
	let etiqueta = $derived(
		etiquetaEstado({
			estado: p.estado,
			entrega: p.entrega,
			listo,
			despachado,
			revisar: !!p.a_revisar
		})
	);

	const fecha = (f: string | null) =>
		f
			? new Date(f).toLocaleString('es-AR', {
					weekday: 'long',
					day: 'numeric',
					month: 'long',
					hour: '2-digit',
					minute: '2-digit',
					hour12: false
				}) + ' h'
			: '';

	onMount(() => {
		// El pedido ya existe: lo que estaba en el carrito es esto mismo. Si venció o se canceló,
		// el carrito se deja como está para que pueda volver a comprar.
		const esEste = localStorage.getItem(PEDIDO_EN_CURSO) === data.codigo;
		if (esEste && (p.estado === 'pagado' || p.medio === 'transferencia')) {
			carrito.vaciar();
			localStorage.removeItem(PEDIDO_EN_CURSO);
		}
		// Mercado Pago agrega sus datos a la dirección al volver: se limpian.
		if (data.volvio) history.replaceState(history.state, '', location.pathname);
	});

	let actualizando = $state(false);
	async function actualizar() {
		actualizando = true;
		// `verificar` hace que HL pregunte por el pago en Mercado Pago en el momento.
		history.replaceState(history.state, '', location.pathname + '?verificar=1');
		await invalidateAll();
		history.replaceState(history.state, '', location.pathname);
		actualizando = false;
	}

	async function copiar(texto: string, que: string) {
		try {
			await navigator.clipboard.writeText(texto);
			toast(`${que} copiado`, { variant: 'success' });
		} catch {
			toast('No se pudo copiar', { variant: 'danger' });
		}
	}
</script>

<svelte:head>
	<title>Pedido N° {p.numero} — Herramientas Litoral</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="hl-pedido">
	{#if data.cliente}
		<div>
			<Button variant="ghost" size="sm" href="/cuenta/pedidos">
				{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
				Mis pedidos
			</Button>
		</div>
	{/if}
	<div class="ts flex flex-col gap-half">
		<div class="ts flex items-center gap-half flex-wrap">
			<span class="ts type-label-14 color-subtle">Pedido N° {p.numero}</span>
			<Badge variant={etiqueta.variante}>{etiqueta.texto}</Badge>
		</div>
		<h1 class="ts type-heading-32">
			{listo ? 'Tu pedido está listo' : despachado ? 'Tu pedido está en camino' : TITULO[p.estado]}
		</h1>
	</div>

	{#if p.estado === 'pagado'}
		{#if p.a_revisar}
			<Note variant="warning" title="Nos vamos a comunicar con vos">
				Recibimos tu pago, pero tenemos que confirmar el stock de tu pedido. Te escribimos a
				{p.email} para coordinar.
			</Note>
		{:else if despachado}
			<Note variant="success" title={`Ya se lo entregamos a ${correo}`}>
				{destino?.tipo === 'sucursal'
					? 'Cuando llegue a la sucursal lo retirás con tu documento.'
					: 'Te lo llevan a la dirección que cargaste.'}
				{#if envio?.numero}
					Número de envío: <strong>{envio.numero}</strong>.
				{/if}
				{#if envio?.url}
					<Link href={envio.url} external>Seguilo en la página de {correo}</Link>
				{/if}
				{#snippet actions()}
					<Button variant="secondary" size="sm" onclick={actualizar} loading={actualizando}>
						Actualizar
					</Button>
				{/snippet}
			</Note>
		{:else if conEnvio}
			<Note variant="info" title="Estamos preparando tu pedido">
				Cuando se lo entreguemos al correo vas a ver acá el número de envío y por dónde anda.
				{#snippet actions()}
					<Button variant="secondary" size="sm" onclick={actualizar} loading={actualizando}>
						Actualizar
					</Button>
				{/snippet}
			</Note>
		{:else if listo}
			<Note variant="success" title="Ya podés pasar a retirarlo">
				Acercate al local con tu documento y el número de pedido ({p.numero}). Te lo entregamos con
				el documento que cargaste al comprar.
			</Note>
		{:else}
			<Note variant="info" title="Estamos preparando tu pedido">
				Todavía no pases a buscarlo: cuando esté listo para retirar lo vas a ver en esta página.
				<span class="ts block mt-half">
					<Button variant="secondary" size="sm" onclick={actualizar} loading={actualizando}>
						Actualizar
					</Button>
				</span>
			</Note>
		{/if}
	{:else if p.estado === 'pendiente' && p.medio === 'mercadopago'}
		<Note variant="warning" title="Todavía no vemos tu pago">
			Te guardamos los productos hasta el {fecha(p.vence_en)}. Si ya pagaste, tocá «Ya pagué»: a
			veces Mercado Pago tarda unos minutos en avisarnos.
			{#snippet actions()}
				{#if p.pagar}
					<Button variant="primary" size="sm" href={p.pagar}>Pagar con Mercado Pago</Button>
				{/if}
				<Button variant="secondary" size="sm" loading={actualizando} onclick={actualizar}>
					Ya pagué
				</Button>
			{/snippet}
		</Note>
	{:else if p.estado === 'pendiente' && p.transferencia}
		{@const t = p.transferencia}
		<Card padding="md">
			<div class="ts flex flex-col gap-base">
				<div>
					<h2 class="ts type-heading-20">Transferí {formatPrecio(p.total)}</h2>
					<p class="ts type-copy-14 color-subtle">
						Te guardamos los productos hasta el {fecha(p.vence_en)}. Cuando veamos la transferencia,
						esta página va a decir «Pagado».
					</p>
				</div>
				<dl class="hl-datos">
					<dt class="ts type-copy-14 color-subtle">Titular</dt>
					<dd>{t.titular}{t.cuit ? ` · CUIT ${t.cuit}` : ''}</dd>
					{#if t.banco}
						<dt class="ts type-copy-14 color-subtle">Banco</dt>
						<dd>{t.banco}</dd>
					{/if}
					{#if t.alias}
						<dt class="ts type-copy-14 color-subtle">Alias</dt>
						<dd>
							{t.alias}
							<Button variant="ghost" size="sm" onclick={() => copiar(t.alias, 'Alias')}>
								{#snippet prefix()}<Icon name="copy" size={14} />{/snippet}
								Copiar
							</Button>
						</dd>
					{/if}
					{#if t.cbu}
						<dt class="ts type-copy-14 color-subtle">CBU</dt>
						<dd>
							{t.cbu}
							<Button variant="ghost" size="sm" onclick={() => copiar(t.cbu, 'CBU')}>
								{#snippet prefix()}<Icon name="copy" size={14} />{/snippet}
								Copiar
							</Button>
						</dd>
					{/if}
					<dt class="ts type-copy-14 color-subtle">Importe</dt>
					<dd>{formatPrecio(p.total)}</dd>
					<dt class="ts type-copy-14 color-subtle">Referencia</dt>
					<dd>Pedido {p.numero}</dd>
				</dl>
			</div>
		</Card>
	{:else if p.estado === 'vencido'}
		<Note variant="info">
			Se cumplió el plazo para pagarlo y los productos volvieron a estar a la venta.
			{p.medio === 'transferencia'
				? 'Si ya habías transferido, escribinos: lo resolvemos.'
				: 'Podés volver a comprarlos cuando quieras.'}
			{#snippet actions()}
				<Button variant="primary" size="sm" href="/carrito">Ir al carrito</Button>
			{/snippet}
		</Note>
	{:else if p.estado === 'cancelado'}
		<Note variant="info">
			Este pedido no sigue en curso. Si pagaste y no esperabas esto, escribinos.
			{#snippet actions()}
				<Button variant="primary" size="sm" href="/buscar">Ver el catálogo</Button>
			{/snippet}
		</Note>
	{/if}

	{#if conEnvio && destinoTexto}
		<Card padding="md">
			<div class="ts flex flex-col gap-base">
				<div class="ts flex flex-col gap-quarter">
					<h2 class="ts type-heading-20">
						{destino?.tipo === 'sucursal' ? 'Lo retirás en' : 'Lo enviamos a'}
					</h2>
					<p class="ts type-copy-14">{destinoTexto}</p>
				</div>
				{#if eventos.length}
					<Separator />
					<div class="ts flex flex-col gap-half">
						<h3 class="ts type-label-14-strong">Seguimiento</h3>
						{#each eventos as ev (ev.fecha + ev.estado)}
							<div class="ts flex justify-between gap-base type-copy-14">
								<span class="ts min-w-0">
									{ev.estado}{ev.sucursal ? ` · ${ev.sucursal}` : ''}
								</span>
								<span class="ts color-subtle flex-shrink-0">{fecha(ev.fecha)}</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</Card>
	{/if}

	<Card padding="md">
		<div class="ts flex flex-col gap-base">
			<h2 class="ts type-heading-20">Tu pedido</h2>
			<div class="ts flex flex-col gap-half">
				{#each p.items as i (i.titulo + i.codigo)}
					<div class="ts flex justify-between gap-base">
						<span class="ts type-copy-14 min-w-0">{i.cantidad} × {i.titulo}</span>
						<span class="ts type-label-14">{formatPrecio(i.subtotal)}</span>
					</div>
				{/each}
			</div>
			<Separator />
			<div class="ts flex flex-col gap-half type-copy-14">
				<div class="ts flex justify-between">
					<span>Subtotal</span><span>{formatPrecio(p.productos)}</span>
				</div>
				{#if p.descuento > 0}
					<div class="ts flex justify-between color-success-900">
						<span>Descuento por transferencia</span><span>−{formatPrecio(p.descuento)}</span>
					</div>
				{/if}
				<div class="ts flex justify-between">
					<span>{p.entrega === 'retiro' ? 'Retiro en el local' : 'Envío'}</span>
					<span>{p.envio > 0 ? formatPrecio(p.envio) : 'Gratis'}</span>
				</div>
				{#if p.cuotas && (p.recargo ?? 0) > 0}
					<div class="ts flex justify-between">
						<span>Financiación {p.cuotas} cuotas</span><span>{formatPrecio(p.recargo ?? 0)}</span>
					</div>
				{/if}
			</div>
			<div class="ts flex items-baseline justify-between">
				<span class="ts type-label-14-strong">Total</span>
				<span class="ts type-heading-24">{formatPrecio(p.total)}</span>
			</div>
		</div>
	</Card>

	<p class="ts type-copy-14 color-subtle">
		Guardá la dirección de esta página: es el comprobante de tu pedido, a nombre de {p.nombre}.
	</p>

	<Contacto
		titulo="¿Algún problema con tu pedido?"
		mensaje={`Hola, les escribo por el pedido N° ${p.numero}`}
	/>

	{#if p.estado === 'pagado' || p.estado === 'entregado'}
		<p class="ts type-copy-14">
			<Link href={`/arrepentimiento?pedido=${encodeURIComponent(p.numero)}`} variant="subtle">
				Arrepentirme de esta compra
			</Link>
		</p>
	{/if}
</div>

<style>
	.hl-pedido {
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-section);
		max-width: 720px;
		margin-inline: auto;
	}
	.hl-datos {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: var(--ts-space-half) var(--ts-space-base);
		align-items: center;
		margin: 0;
	}
	.hl-datos dd {
		margin: 0;
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		flex-wrap: wrap;
		font-weight: 500;
		overflow-wrap: anywhere;
	}
</style>
