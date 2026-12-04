<script lang="ts">
	// Compra en una sola página, por pasos: datos → entrega → pago. Se compra como invitado; el
	// resumen queda siempre a la vista. Al confirmar, el pedido lo crea HL (que vuelve a calcular
	// los precios y reserva el stock) y se sigue en Mercado Pago o en la página del pedido.
	import { goto, invalidateAll } from '$app/navigation';
	import {
		Button,
		Card,
		EmptyState,
		Icon,
		Input,
		Note,
		RadioGroup,
		Radio,
		Stepper
	} from '@taishods/ui';
	import { carrito, PEDIDO_EN_CURSO } from '$lib/carrito.svelte';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import { conTransferencia, formatPrecio } from '$lib/precio';

	let { data } = $props();

	const PASOS = [
		{ value: 'datos', label: 'Tus datos' },
		{ value: 'entrega', label: 'Entrega' },
		{ value: 'pago', label: 'Pago' }
	];
	let paso = $state(0);

	let email = $state('');
	let nombre = $state('');
	let telefono = $state('');
	let documento = $state('');
	// Por ahora los pedidos se retiran en el local: el envío llega con Andreani.
	const entrega = 'retiro';
	const costoEnvio = 0;
	let intento = $state(false);

	// Con qué se puede pagar hoy lo dice HL. null = el pago todavía no está conectado.
	let medios = $derived(data.medios);
	let pago = $state('mercadopago');
	$effect(() => {
		if (!medios) return;
		if (pago === 'mercadopago' && !medios.mercadopago && medios.transferencia)
			pago = 'transferencia';
		if (pago === 'transferencia' && !medios.transferencia && medios.mercadopago)
			pago = 'mercadopago';
	});
	let sePuedePagar = $derived(!!medios && (medios.mercadopago || medios.transferencia));

	// Los precios del sitio son los de Mercado Pago. Quien transfiere no paga ese cargo: se le
	// descuenta sobre productos más envío (el % sale de Tienda → Cargos y márgenes, en HL).
	let baseDto = $derived(carrito.subtotal + costoEnvio);
	let dtoPago = $derived(
		pago === 'transferencia' ? baseDto - conTransferencia(baseDto, catalogo.pagoMpPct) : 0
	);
	let pctTexto = $derived(catalogo.pagoMpPct.toLocaleString('es-AR', { maximumFractionDigits: 2 }));
	let total = $derived(carrito.subtotal - dtoPago + costoEnvio);

	const emailOk = $derived(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()));
	const numerosDoc = $derived(documento.replace(/\D/g, '').length);
	let errores = $derived({
		email: emailOk ? '' : 'Escribí un mail válido: ahí te escribimos por tu pedido.',
		nombre: nombre.trim().length >= 3 ? '' : 'Escribí tu nombre y apellido.',
		telefono:
			telefono.replace(/\D/g, '').length >= 8 ? '' : 'Escribí un teléfono con característica.',
		documento: [7, 8, 11].includes(numerosDoc)
			? ''
			: 'Escribí tu DNI (7 u 8 números) o tu CUIT (11 números).'
	});
	let pasoOk = $derived(
		paso === 0 ? !errores.email && !errores.nombre && !errores.telefono && !errores.documento : true
	);
	const ver = (e: string) => (intento ? e : '');

	let enviando = $state(false);
	let aviso = $state<{ titulo: string; texto: string; carrito?: boolean } | null>(null);

	async function confirmar() {
		enviando = true;
		aviso = null;
		let anterior: string | null = null;
		try {
			anterior = localStorage.getItem(PEDIDO_EN_CURSO);
		} catch {
			// Sin almacenamiento: no hay intento anterior que soltar.
		}
		try {
			const res = await fetch('/pago/crear', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					medio: pago,
					comprador: { nombre, email, telefono, documento },
					items: carrito.lineas.map((l) => ({ slug: l.producto.slug, cantidad: l.cantidad })),
					total,
					anterior
				})
			});
			const r = await res.json().catch(() => null);
			if (r?.ok) {
				try {
					localStorage.setItem(PEDIDO_EN_CURSO, r.codigo);
				} catch {
					// Sin almacenamiento, sigue igual.
				}
				// Con Mercado Pago se sale del sitio; el carrito se vacía al volver con el pago hecho.
				if (r.pagar) location.href = r.pagar;
				else await goto(`/pedido/${r.codigo}`);
				return;
			}
			if (r?.motivo === 'stock') {
				const faltan = (r.faltan as { slug: string; disponible: number }[]).map((f) => {
					const titulo = catalogo.porSlug(f.slug)?.titulo ?? 'Un producto';
					return f.disponible > 0 ? `${titulo}: quedan ${f.disponible}` : `${titulo}: se agotó`;
				});
				aviso = {
					titulo: 'Ya no hay stock para todo el pedido',
					texto: faltan.join(' · ') + '. Ajustá el carrito y volvé a confirmar.',
					carrito: true
				};
				await invalidateAll();
			} else if (r?.motivo === 'precio') {
				aviso = {
					titulo: 'Cambió un precio mientras comprabas',
					texto: `El total ahora es ${formatPrecio(r.total)}. Revisá el resumen y volvé a confirmar.`
				};
				await invalidateAll();
			} else if (r?.motivo === 'datos') {
				paso = 0;
				intento = true;
				aviso = { titulo: 'Revisá tus datos', texto: Object.values(r.errores).join(' ') };
			} else {
				aviso = {
					titulo: 'No pudimos tomar el pedido',
					texto: r?.mensaje ?? 'Probá de nuevo en un momento.',
					carrito: r?.motivo === 'publicacion'
				};
				if (r?.motivo === 'medio' || r?.motivo === 'publicacion') await invalidateAll();
			}
		} catch {
			aviso = {
				titulo: 'No pudimos tomar el pedido',
				texto: 'Revisá tu conexión y probá de nuevo.'
			};
		}
		enviando = false;
	}

	function seguir() {
		intento = true;
		if (!pasoOk) return;
		intento = false;
		if (paso < 2) paso += 1;
		else if (sePuedePagar && !enviando) confirmar();
	}
</script>

<svelte:head><title>Finalizar compra — Herramientas Litoral</title></svelte:head>

{#if carrito.lineas.length === 0}
	<EmptyState
		icon="shopping-cart"
		title="No hay nada para comprar"
		description="Tu carrito está vacío."
	>
		{#snippet actions()}<Button variant="primary" href="/buscar">Ver el catálogo</Button>{/snippet}
	</EmptyState>
{:else}
	<div class="ts flex flex-col gap-section">
		<div class="ts flex flex-col gap-base">
			<h1 class="ts type-heading-32">Finalizar compra</h1>
			<Stepper steps={PASOS} value={PASOS[paso].value} aria-label="Pasos de la compra" />
		</div>

		<div class="hl-pago">
			<form
				class="ts flex flex-col gap-base min-w-0"
				onsubmit={(e) => (e.preventDefault(), seguir())}
				novalidate
			>
				{#if paso === 0}
					<Card padding="md">
						<div class="ts flex flex-col gap-base">
							<div>
								<h2 class="ts type-heading-20">Tus datos</h2>
								<p class="ts type-copy-14 color-subtle">
									No hace falta crear una cuenta. Si ya tenés una, <a href="/cuenta">ingresá</a>.
								</p>
							</div>
							<Input
								label="Mail"
								type="email"
								autocomplete="email"
								required
								bind:value={email}
								error={ver(errores.email)}
							/>
							<div class="hl-dos">
								<Input
									label="Nombre y apellido"
									autocomplete="name"
									required
									bind:value={nombre}
									error={ver(errores.nombre)}
								/>
								<Input
									label="Teléfono"
									type="tel"
									autocomplete="tel"
									required
									bind:value={telefono}
									error={ver(errores.telefono)}
								/>
							</div>
							<Input
								label="DNI o CUIT"
								inputmode="numeric"
								required
								bind:value={documento}
								error={ver(errores.documento)}
								hint="Lo pedimos para la factura y para entregarte el pedido."
							/>
						</div>
					</Card>
				{:else if paso === 1}
					<Card padding="md">
						<div class="ts flex flex-col gap-base">
							<h2 class="ts type-heading-20">¿Cómo lo recibís?</h2>
							<div class="ts flex items-center gap-half">
								<Icon name="store" size={20} />
								<div>
									<p class="ts type-label-14-strong">Retiro en el local</p>
									<p class="ts type-copy-14 color-subtle">
										Gratis. Lo retirás con tu documento y el número de pedido.
									</p>
								</div>
							</div>
							<Note variant="info">
								Por ahora los pedidos se retiran en el local. Muy pronto, envíos a todo el país.
							</Note>
						</div>
					</Card>
				{:else}
					<Card padding="md">
						<div class="ts flex flex-col gap-base">
							<h2 class="ts type-heading-20">¿Cómo pagás?</h2>
							{#if !sePuedePagar}
								<Note variant="warning" title="Todavía no se puede pagar desde el sitio">
									Estamos terminando de conectar los pagos. Probá de nuevo más tarde.
								</Note>
							{:else}
								<RadioGroup bind:value={pago} aria-label="Medio de pago">
									{#if medios?.mercadopago}
										<Radio
											value="mercadopago"
											label="Mercado Pago"
											description="Tarjeta de crédito o débito, o dinero en cuenta. Te guardamos los productos 30 minutos mientras pagás."
										/>
									{/if}
									{#if medios?.transferencia}
										<Radio
											value="transferencia"
											label="Transferencia bancaria"
											description={catalogo.pagoMpPct > 0
												? `${pctTexto} % menos. Te guardamos los productos 48 horas.`
												: 'Te guardamos los productos 48 horas.'}
										/>
									{/if}
								</RadioGroup>
								<Note variant="info">
									{#if pago === 'mercadopago'}
										Al confirmar te llevamos a Mercado Pago para completar el pago de forma segura.
									{:else}
										Al confirmar te mostramos los datos de la cuenta. El pedido queda listo para
										retirar cuando acreditamos el pago.
									{/if}
								</Note>
							{/if}
							{#if aviso}
								<Note variant="danger" title={aviso.titulo}>
									{aviso.texto}
									{#snippet actions()}
										{#if aviso?.carrito}
											<Button variant="secondary" size="sm" href="/carrito">Ir al carrito</Button>
										{/if}
									{/snippet}
								</Note>
							{/if}
						</div>
					</Card>
				{/if}

				<div class="ts flex items-center justify-between gap-half">
					{#if paso > 0}
						<Button variant="ghost" onclick={() => ((paso -= 1), (intento = false))}>
							{#snippet prefix()}<Icon name="arrow-left" size={16} />{/snippet}
							Volver
						</Button>
					{:else}
						<Button variant="ghost" href="/carrito">Volver al carrito</Button>
					{/if}
					<Button
						variant="primary"
						size="lg"
						type="submit"
						loading={enviando}
						disabled={enviando || (paso === 2 && !sePuedePagar)}
					>
						{paso < 2 ? 'Continuar' : `Confirmar compra · ${formatPrecio(total)}`}
					</Button>
				</div>
			</form>

			<Card padding="md" class="h-fit hl-resumen">
				<div class="ts flex flex-col gap-base">
					<h2 class="ts type-heading-20">Tu pedido</h2>
					<div class="ts flex flex-col gap-half">
						{#each carrito.lineas as l (l.producto.slug)}
							<div class="hl-item">
								<img src={imagenes(l.producto)[0]} alt="" width="48" height="48" />
								<span class="ts type-copy-14 min-w-0">{l.cantidad} × {l.producto.titulo}</span>
								<span class="ts type-label-14">{formatPrecio(l.subtotal)}</span>
							</div>
						{/each}
					</div>
					<div class="ts flex flex-col gap-half type-copy-14">
						<div class="ts flex justify-between">
							<span>Subtotal</span><span>{formatPrecio(carrito.subtotal)}</span>
						</div>
						{#if dtoPago > 0}
							<div class="ts flex justify-between color-success-900">
								<span>Descuento por transferencia</span><span>−{formatPrecio(dtoPago)}</span>
							</div>
						{/if}
						<div class="ts flex justify-between">
							<span>Retiro en el local</span>
							<span>Gratis</span>
						</div>
					</div>
					<div class="ts flex items-baseline justify-between">
						<span class="ts type-label-14-strong">Total</span>
						<span class="ts type-heading-24">{formatPrecio(total)}</span>
					</div>
					<p class="ts flex items-center gap-quarter type-label-12 color-subtle">
						<Icon name="lock" size={14} /> Compra protegida. Precios finales con IVA.
					</p>
				</div>
			</Card>
		</div>
	</div>
{/if}

<style>
	.hl-pago {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		gap: var(--ts-space-double);
		align-items: start;
	}
	.hl-dos {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--ts-space-base);
	}
	.hl-item {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--ts-space-half);
	}
	.hl-item img {
		border-radius: var(--ts-radius-md);
	}
	:global(.hl-resumen) {
		position: sticky;
		top: 132px;
	}
	@media (max-width: 900px) {
		.hl-pago {
			grid-template-columns: minmax(0, 1fr);
		}
		:global(.hl-resumen) {
			position: static;
			order: -1;
		}
	}
	@media (max-width: 520px) {
		.hl-dos {
			grid-template-columns: 1fr;
		}
	}
</style>
