<script lang="ts">
	// «Avisame cuando ingrese»: en la ficha de una publicación sin stock, donde irían los botones
	// de compra. Con cuenta es un toque (vale el mail de la cuenta) y se puede dejar de esperar;
	// sin cuenta se escribe el mail y el navegador recuerda que ya se pidió (no el mail). Llega un
	// solo mail y no se reserva nada. Los errores van fijos, no en un toast: hay que leerlos.
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { Button, Card, Icon, Input, Note } from '@taishods/ui';
	import { avisos } from '$lib/avisos.svelte';
	import type { ResultadoAviso } from '$lib/avisos';
	import { esMail } from '$lib/contacto';

	let { slug }: { slug: string } = $props();

	const SIN_RESERVA = 'No te reserva el producto.';
	const MAIL_MAL = 'Escribí el mail completo, por ejemplo nombre@mail.com.';

	let conCuenta = $derived(avisos.conCuenta);
	let pedido = $derived(avisos.tiene(slug));
	let email = $state('');
	let enviando = $state(false);
	/** Recién pedido en esta visita (y a qué mail, sin cuenta). */
	let recien = $state<{ mail: string } | null>(null);
	/** Sin cuenta: volver a mostrar el formulario aunque ya se haya pedido. */
	let deNuevo = $state(false);
	let errorMail = $state('');
	let aviso = $state<{ texto: string; ingresar?: boolean } | null>(null);
	/** Lo que reemplaza a la tarjeta: ya hay stock, o la publicación ya no está. */
	let fin = $state<'con_stock' | 'no_existe' | null>(null);
	/** Para el lector de pantalla. */
	let dicho = $state('');
	let estado = $state<HTMLElement | null>(null);
	let campo = $state<HTMLElement | null>(null);

	// Otra ficha: se empieza de cero.
	$effect(() => {
		slug;
		email = '';
		recien = null;
		deNuevo = false;
		errorMail = '';
		aviso = null;
		fin = null;
		dicho = '';
	});

	let muestraPedido = $derived(pedido && !deNuevo);
	let ingresar = $derived(
		`/cuenta/ingresar?volver=${encodeURIComponent(page.url.pathname + page.url.search)}`
	);

	const ERRORES: Partial<Record<ResultadoAviso, string>> = {
		espera: 'Pediste varios avisos seguidos. Probá de nuevo en un rato.',
		limite:
			'Ya estás esperando el aviso de 20 productos. Para sumar éste, dejá de esperar alguno desde su página.'
	};

	async function enfocarMail() {
		await tick();
		campo?.querySelector('input')?.focus();
	}

	async function pedir(e?: SubmitEvent) {
		e?.preventDefault();
		if (enviando) return;
		aviso = null;
		errorMail = '';
		const mail = email.trim().toLowerCase();
		if (!conCuenta && !esMail(mail)) {
			errorMail = MAIL_MAL;
			return enfocarMail();
		}
		enviando = true;
		const teniaCuenta = conCuenta;
		const r = await avisos.pedir(slug, mail);
		enviando = false;
		if (r === 'ok') {
			recien = { mail: teniaCuenta ? '' : mail };
			deNuevo = false;
			dicho = 'Listo, te vamos a avisar.';
			if (!teniaCuenta) {
				await tick();
				estado?.focus();
			}
		} else if (r === 'datos') {
			errorMail = MAIL_MAL;
			enfocarMail();
		} else if (r === 'con_stock' || r === 'no_existe') fin = r;
		else if (r === 'sesion') {
			aviso = { texto: 'Se cerró tu sesión. Escribí tu mail y te avisamos igual.' };
			enfocarMail();
		} else
			aviso = {
				texto: ERRORES[r] ?? 'No pudimos anotar tu pedido. Revisá tu conexión y probá de nuevo.'
			};
	}

	async function quitar() {
		if (enviando) return;
		aviso = null;
		enviando = true;
		const r = await avisos.quitar(slug);
		enviando = false;
		if (r === 'ok') {
			recien = null;
			dicho = 'Listo, no te vamos a avisar.';
		} else if (r === 'sesion')
			aviso = {
				texto: 'Se cerró tu sesión. Ingresá de nuevo para cancelar el aviso.',
				ingresar: true
			};
		else aviso = { texto: 'No pudimos cancelar el aviso. Revisá tu conexión y probá de nuevo.' };
	}

	function pedirDeNuevo() {
		deNuevo = true;
		recien = null;
		email = '';
		enfocarMail();
	}
</script>

<div class="ts flex flex-col gap-half print:hidden">
	{#if fin === 'con_stock'}
		<Note variant="success" title="Ya volvió a haber stock">
			<div class="ts flex flex-col items-start gap-half">
				<span>Actualizá la página para comprarlo. Puede tardar unos minutos en aparecer.</span>
				<Button variant="secondary" size="sm" onclick={() => location.reload()}>
					Actualizar la página
				</Button>
			</div>
		</Note>
	{:else if fin === 'no_existe'}
		<Note variant="warning">Este producto ya no está en la tienda.</Note>
	{:else}
		{#if aviso}
			<Note
				variant={aviso.ingresar || !aviso.texto.startsWith('No pudimos') ? 'warning' : 'danger'}
			>
				<div class="ts flex flex-col items-start gap-half">
					<span>{aviso.texto}</span>
					{#if aviso.ingresar}
						<Button variant="secondary" size="sm" href={ingresar}>Ingresar</Button>
					{/if}
				</div>
			</Note>
		{/if}
		<Card variant="outline" padding="sm">
			<div class="ts flex flex-col gap-half">
				<div class="ts flex flex-col gap-quarter" role="status" tabindex="-1" bind:this={estado}>
					<p class="ts flex items-center gap-quarter type-label-14-strong">
						{#if muestraPedido}
							<Icon name="check" size={16} />
							{recien ? 'Listo, te vamos a avisar' : 'Ya nos pediste el aviso'}
						{:else}
							<Icon name="bell" size={16} /> ¿Querés que te avisemos?
						{/if}
					</p>
					{#if muestraPedido}
						<p class="ts type-copy-14 break-words">
							{#if conCuenta}
								Te escribimos al mail de tu cuenta cuando vuelva a haber stock. {SIN_RESERVA}
							{:else if recien?.mail}
								Te escribimos a {recien.mail} cuando vuelva a haber stock. {SIN_RESERVA}
							{:else}
								Te escribimos cuando vuelva a haber stock.
							{/if}
						</p>
					{:else if conCuenta}
						<p class="ts type-copy-14">
							Te mandamos un solo mail a tu cuenta cuando vuelva a haber stock. {SIN_RESERVA}
						</p>
					{/if}
				</div>

				{#if conCuenta}
					<!-- El mismo botón en los dos estados: no pierde el foco al cambiar. -->
					<Button
						variant={pedido ? 'secondary' : 'primary'}
						size="lg"
						class="w-full md:w-auto"
						loading={enviando}
						onclick={() => (pedido ? quitar() : pedir())}
					>
						{pedido ? 'Ya no quiero el aviso' : 'Avisame cuando ingrese'}
					</Button>
				{:else if muestraPedido}
					<div>
						<Button variant="ghost" size="sm" onclick={pedirDeNuevo}>Pedirlo de nuevo</Button>
					</div>
				{:else}
					<form class="ts flex flex-col gap-half" novalidate onsubmit={pedir}>
						<div bind:this={campo}>
							<Input
								label="Tu mail"
								type="email"
								name="email"
								autocomplete="email"
								placeholder="nombre@mail.com"
								required
								bind:value={email}
								error={errorMail || undefined}
								hint={`Te mandamos un solo mail cuando vuelva a haber stock. ${SIN_RESERVA}`}
							/>
						</div>
						<Button
							type="submit"
							variant="primary"
							size="lg"
							class="w-full md:w-auto"
							loading={enviando}
						>
							Avisame cuando ingrese
						</Button>
					</form>
				{/if}
			</div>
		</Card>
	{/if}
	<span class="ts sr-only" aria-live="polite">{dicho}</span>
</div>
