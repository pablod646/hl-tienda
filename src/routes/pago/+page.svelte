<script lang="ts">
	// Compra en una sola página, por pasos: datos → entrega → pago. Se compra como invitado; el
	// resumen queda siempre a la vista. En el prototipo no se cobra ni se guarda nada.
	import { Button, Card, EmptyState, Icon, Input, Note, RadioGroup, Radio } from '@taishods/ui';
	import Pasos from '$lib/components/Pasos.svelte';
	import { carrito } from '$lib/carrito.svelte';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import { conTransferencia, cotizarEnvio, formatPrecio } from '$lib/precio';

	const PASOS = ['Tus datos', 'Entrega', 'Pago'];
	let paso = $state(0);
	let listo = $state(false);

	let email = $state('');
	let nombre = $state('');
	let telefono = $state('');
	let entrega = $state('domicilio');
	let cp = $state('');
	let direccion = $state('');
	let localidad = $state('');
	let pago = $state('mercadopago');
	let intento = $state(false);

	let envio = $derived(cotizarEnvio(cp, carrito.kilos));
	let costoEnvio = $derived(
		entrega === 'retiro' || carrito.envioGratis ? 0 : (envio?.costo ?? null)
	);
	// Los precios del sitio son los de Mercado Pago. Quien transfiere no paga ese cargo: se le
	// descuenta sobre productos más envío (el % sale de Tienda → Cargos y márgenes, en HL).
	let baseDto = $derived(carrito.subtotal + (costoEnvio ?? 0));
	let dtoPago = $derived(
		pago === 'transferencia' ? baseDto - conTransferencia(baseDto, catalogo.pagoMpPct) : 0
	);
	let pctTexto = $derived(catalogo.pagoMpPct.toLocaleString('es-AR', { maximumFractionDigits: 2 }));
	let total = $derived(carrito.subtotal - dtoPago + (costoEnvio ?? 0));

	const emailOk = $derived(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()));
	let errores = $derived({
		email: emailOk ? '' : 'Escribí un mail válido: ahí te llega el seguimiento.',
		nombre: nombre.trim().length >= 3 ? '' : 'Escribí tu nombre y apellido.',
		telefono:
			telefono.replace(/\D/g, '').length >= 8 ? '' : 'Escribí un teléfono con característica.',
		cp: entrega === 'retiro' || envio ? '' : 'Escribí los 4 números de tu código postal.',
		direccion:
			entrega === 'retiro' || direccion.trim().length >= 5 ? '' : 'Escribí calle y número.',
		localidad: entrega === 'retiro' || localidad.trim().length >= 2 ? '' : 'Escribí tu localidad.'
	});
	let pasoOk = $derived(
		paso === 0
			? !errores.email && !errores.nombre && !errores.telefono
			: paso === 1
				? !errores.cp && !errores.direccion && !errores.localidad
				: true
	);
	const ver = (e: string) => (intento ? e : '');

	function seguir() {
		intento = true;
		if (!pasoOk) return;
		intento = false;
		if (paso < 2) paso += 1;
		else {
			listo = true;
			carrito.vaciar();
			scrollTo({ top: 0 });
		}
	}
</script>

<svelte:head><title>Finalizar compra — Herramientas Litoral</title></svelte:head>

{#if listo}
	<EmptyState
		icon="circle-check"
		title="¡Listo! Recibimos tu pedido"
		description={`Te mandamos el detalle a ${email}. En el prototipo no se cobró ni se guardó nada.`}
	>
		{#snippet actions()}<Button variant="primary" href="/">Volver al inicio</Button>{/snippet}
	</EmptyState>
{:else if carrito.lineas.length === 0}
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
			<Pasos pasos={PASOS} actual={paso} />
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
						</div>
					</Card>
				{:else if paso === 1}
					<Card padding="md">
						<div class="ts flex flex-col gap-base">
							<h2 class="ts type-heading-20">¿Cómo lo recibís?</h2>
							<RadioGroup bind:value={entrega} aria-label="Forma de entrega">
								<Radio
									value="domicilio"
									label="Envío a domicilio por Andreani"
									description="Lo recibís en tu casa o trabajo."
								/>
								<Radio
									value="retiro"
									label="Retiro en el local"
									description="Gratis. Te avisamos cuando está listo, en 24 h."
								/>
							</RadioGroup>
							{#if entrega === 'domicilio'}
								<div class="hl-dos">
									<Input
										label="Código postal"
										inputmode="numeric"
										maxlength={4}
										autocomplete="postal-code"
										required
										bind:value={cp}
										error={ver(errores.cp)}
									/>
									<Input
										label="Localidad"
										autocomplete="address-level2"
										required
										bind:value={localidad}
										error={ver(errores.localidad)}
									/>
								</div>
								<Input
									label="Calle y número"
									autocomplete="street-address"
									required
									bind:value={direccion}
									error={ver(errores.direccion)}
								/>
								{#if envio}
									<Note variant="info">
										{carrito.envioGratis ? 'Envío gratis' : `Envío ${formatPrecio(envio.costo)}`} · llega
										en {envio.dias}.
									</Note>
								{/if}
							{/if}
						</div>
					</Card>
				{:else}
					<Card padding="md">
						<div class="ts flex flex-col gap-base">
							<h2 class="ts type-heading-20">¿Cómo pagás?</h2>
							<RadioGroup bind:value={pago} aria-label="Medio de pago">
								<Radio
									value="mercadopago"
									label="Mercado Pago"
									description="Tarjeta de crédito o débito, hasta 6 cuotas, o dinero en cuenta."
								/>
								<Radio
									value="transferencia"
									label="Transferencia bancaria"
									description={catalogo.pagoMpPct > 0
										? `${pctTexto} % menos. Reservamos tu pedido por 48 horas.`
										: 'Reservamos tu pedido por 48 horas.'}
								/>
							</RadioGroup>
							<Note variant="info">
								{#if pago === 'mercadopago'}
									Al confirmar te llevamos a Mercado Pago para completar el pago de forma segura.
								{:else}
									Al confirmar te mostramos los datos de la cuenta. El pedido se despacha cuando
									acreditamos el pago.
								{/if}
							</Note>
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
					<Button variant="primary" size="lg" type="submit">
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
							<span>{entrega === 'retiro' ? 'Retiro en el local' : 'Envío'}</span>
							<span>
								{costoEnvio === null
									? 'A calcular'
									: costoEnvio === 0
										? 'Gratis'
										: formatPrecio(costoEnvio)}
							</span>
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
