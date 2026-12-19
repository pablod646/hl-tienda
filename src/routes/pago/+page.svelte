<script lang="ts">
	import CarritoCargando from '$lib/components/CarritoCargando.svelte';
	import OfertaTerminada from '$lib/components/OfertaTerminada.svelte';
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
		Select,
		Stepper
	} from '@taishods/ui';
	import { carrito, PEDIDO_EN_CURSO } from '$lib/carrito.svelte';
	import { catalogo, imagenes } from '$lib/catalogo.svelte';
	import {
		buscarSucursales,
		Cotizacion,
		cpOk,
		PROVINCIAS,
		textoLlega,
		type Entrega,
		type Sucursal
	} from '$lib/envio.svelte';
	import { conTransferencia, formatPrecio, totalEnCuotas } from '$lib/precio';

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
	let intento = $state(false);

	// Cómo lo recibe. El envío lo cotiza HL con el transportista; sin envíos (HL no tiene uno
	// conectado) sólo se retira en el local. Con Zipnova, los puntos de retiro vienen con la
	// cotización, cada uno de un correo y con su precio (`catalogo.puntosEnvio`).
	// Sólo las formas que prendió HL (`catalogo.entregas`); arranca en la primera.
	// @taisho-icons: store, truck, map-pin
	const FORMAS: { value: Entrega; label: string; description: string; icono: string }[] = [
		{
			value: 'retiro',
			label: 'Retiro en el local',
			description: 'Gratis. Lo retirás con tu documento y el número de pedido.',
			icono: 'store'
		},
		{
			value: 'domicilio',
			label: 'Envío a domicilio',
			description: 'Te lo lleva el correo a tu casa o a tu trabajo.',
			icono: 'truck'
		},
		{
			value: 'sucursal',
			label: 'Retiro en una sucursal del correo',
			description: 'Lo pasás a buscar por la sucursal que elijas, con tu documento.',
			icono: 'map-pin'
		}
	];
	let formas = $derived(FORMAS.filter((f) => catalogo.entregas[f.value]));
	let entrega = $state<Entrega>('retiro');
	$effect(() => {
		if (formas.length && !formas.some((f) => f.value === entrega)) entrega = formas[0].value;
	});
	let dom = $state({ calle: '', numero: '', piso: '', localidad: '', provincia: '', cp: '' });
	let cpSucursal = $state('');
	let provinciaSucursal = $state('');
	let localidadSucursal = $state('');
	let conPuntos = $derived(catalogo.puntosEnvio === 'cotizacion');
	let sucursales = $state<Sucursal[] | null>(null);
	let sucursalId = $state('');
	let buscando = $state(false);
	let errorSucursales = $state('');
	const cot = new Cotizacion();
	let items = $derived(
		JSON.stringify(carrito.lineas.map((l) => ({ slug: l.producto.slug, cantidad: l.cantidad })))
	);

	// Las sucursales del código postal que escribió.
	$effect(() => {
		const cp = cpSucursal.trim();
		if (entrega !== 'sucursal' || conPuntos) return;
		sucursales = null;
		sucursalId = '';
		errorSucursales = '';
		if (!cpOk(cp)) return;
		let vigente = true;
		const t = setTimeout(async () => {
			buscando = true;
			const r = await buscarSucursales(cp);
			if (!vigente) return;
			buscando = false;
			if (r.ok) sucursales = r.sucursales;
			else errorSucursales = r.mensaje;
		}, 400);
		return () => {
			vigente = false;
			buscando = false;
			clearTimeout(t);
		};
	});

	// El destino con el que se cotiza: a domicilio alcanza con el código postal.
	let destinoCotizar = $derived(
		entrega === 'domicilio' && cpOk(dom.cp)
			? JSON.stringify({ cp: dom.cp.trim() })
			: entrega === 'sucursal' && conPuntos && cpOk(cpSucursal)
				? JSON.stringify({
						cp: cpSucursal.trim(),
						localidad: localidadSucursal.trim(),
						provincia: provinciaSucursal
					})
				: entrega === 'sucursal' && sucursalId
					? JSON.stringify({ cp: cpSucursal.trim(), sucursal_id: sucursalId })
					: ''
	);
	$effect(() => {
		const lista = JSON.parse(items);
		if (entrega === 'retiro' || !destinoCotizar || lista.length === 0) {
			cot.limpiar();
			return;
		}
		const destino = JSON.parse(destinoCotizar);
		const como = entrega;
		const t = setTimeout(() => cot.pedir(lista, como, destino), 400);
		return () => clearTimeout(t);
	});
	// Con puntos cotizados, el costo es el del punto que elige.
	$effect(() => {
		if (!conPuntos || entrega !== 'sucursal') return;
		const lista = cot.puntos;
		if (lista && !lista.some((x) => x.id === sucursalId)) sucursalId = '';
		cot.elegir(sucursalId);
	});
	// A domicilio se ven las primeras cinco; el resto, con «Ver más» (o si la elegida es una de ésas).
	const A_LA_VISTA = 5;
	let verTodas = $state(false);
	let opcionesVisibles = $derived.by(() => {
		const todas = cot.opciones ?? [];
		const i = todas.findIndex((o) => o.id === cot.opcionId);
		return verTodas || i >= A_LA_VISTA ? todas : todas.slice(0, A_LA_VISTA);
	});
	let ocultas = $derived((cot.opciones?.length ?? 0) - opcionesVisibles.length);
	let puntoElegido = $derived(cot.puntos?.find((x) => x.id === sucursalId) ?? null);
	let costoEnvio = $derived(entrega === 'retiro' ? 0 : (cot.costo ?? 0));

	let erroresDom = $derived({
		calle: dom.calle.trim().length >= 2 ? '' : 'Escribí la calle.',
		numero: dom.numero.trim() ? '' : 'Escribí la altura (o S/N).',
		localidad: dom.localidad.trim().length >= 2 ? '' : 'Escribí la localidad.',
		provincia: dom.provincia ? '' : 'Elegí la provincia.',
		cp: cpOk(dom.cp) ? '' : 'Escribí el código postal (4 números).'
	});
	let entregaOk = $derived(
		entrega === 'retiro'
			? true
			: cot.costo !== null &&
					(entrega === 'sucursal' ? !!sucursalId : Object.values(erroresDom).every((e) => !e))
	);
	let sucursalElegida = $derived(sucursales?.find((x) => x.id === sucursalId) ?? null);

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
	// Cuotas con Mercado Pago: el total en N cuotas lleva el recargo que cubre lo que cobra MP
	// (la misma cuenta que hace HL al crear el pedido).
	let cuotasElegidas = $state('1');
	let opcionCuotas = $derived(
		pago === 'mercadopago'
			? (catalogo.cuotas.find((c) => String(c.cuotas) === cuotasElegidas) ?? null)
			: null
	);
	$effect(() => {
		// Si la opción ya no se ofrece (o se cambió a transferencia), vuelve a un pago.
		if (cuotasElegidas !== '1' && !opcionCuotas) cuotasElegidas = '1';
	});
	const enCuotas = (c: { costo_pct: number }) =>
		totalEnCuotas(baseDto, catalogo.pagoMpPct, c.costo_pct);
	let total = $derived(
		opcionCuotas ? enCuotas(opcionCuotas) : carrito.subtotal - dtoPago + costoEnvio
	);
	let recargoCuotas = $derived(opcionCuotas ? total - baseDto : 0);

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
		paso === 0
			? !errores.email && !errores.nombre && !errores.telefono && !errores.documento
			: paso === 1
				? entregaOk
				: true
	);
	const ver = (e: string) => (intento ? e : '');

	let enviando = $state(false);
	let aviso = $state<{ titulo: string; texto: string; carrito?: boolean } | null>(null);
	// Si una oferta terminó mientras se compraba, no se confirma hasta que la persona vio el aviso.
	let subidasVistas = $state(0);
	let faltaVerSubida = $derived(carrito.subieron.length > subidasVistas);

	// Lo que cambió (stock, precio, una publicación): se vuelve a leer lo de la página y los
	// productos del carrito, que no son de ninguna página.
	const releer = () => Promise.all([invalidateAll(), carrito.actualizar(true)]);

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
					items: JSON.parse(items),
					entrega,
					destino:
						entrega === 'domicilio'
							? { ...dom, opcion: cot.opcionId }
							: entrega === 'sucursal'
								? {
										cp: cpSucursal.trim(),
										sucursal_id: sucursalId,
										localidad: localidadSucursal.trim(),
										provincia: provinciaSucursal
									}
								: null,
					total,
					cuotas: opcionCuotas ? opcionCuotas.cuotas : 1,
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
				await releer();
			} else if (r?.motivo === 'precio') {
				aviso = {
					titulo: 'Cambió un precio mientras comprabas',
					texto: `El total ahora es ${formatPrecio(r.total)}. Revisá el resumen y volvé a confirmar.`
				};
				await releer();
				// Si lo que cambió es el envío, se vuelve a cotizar.
				if (entrega !== 'retiro' && destinoCotizar)
					cot.pedir(JSON.parse(items), entrega, JSON.parse(destinoCotizar));
			} else if (r?.motivo === 'envio') {
				paso = 1;
				intento = true;
				aviso = {
					titulo: 'Revisá la entrega',
					texto: r.errores ? Object.values(r.errores).join(' ') : r.mensaje
				};
				await releer();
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
				if (r?.motivo === 'medio' || r?.motivo === 'publicacion') await releer();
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

{#if carrito.cargando}
	<CarritoCargando />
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
								{#if !data.cliente}
									<p class="ts type-copy-14 color-subtle">
										No hace falta crear una cuenta.{#if data.cuentas}
											Si ya tenés una, <a href="/cuenta/ingresar?volver=%2Fpago">ingresá</a>.{/if}
									</p>
								{/if}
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
							{#if formas.length === 1}
								<div class="ts flex items-center gap-half">
									<Icon name={formas[0].icono} size={20} />
									<div>
										<p class="ts type-label-14-strong">{formas[0].label}</p>
										<p class="ts type-copy-14 color-subtle">{formas[0].description}</p>
									</div>
								</div>
							{:else}
								<RadioGroup bind:value={entrega} aria-label="Cómo lo recibís">
									{#each formas as f (f.value)}
										<Radio value={f.value} label={f.label} description={f.description} />
									{/each}
								</RadioGroup>
							{/if}
							{#if entrega !== 'retiro'}
								{#if entrega === 'domicilio'}
									<div class="hl-dos">
										<Input
											label="Calle"
											autocomplete="address-line1"
											required
											bind:value={dom.calle}
											error={ver(erroresDom.calle)}
										/>
										<Input
											label="Altura"
											required
											bind:value={dom.numero}
											error={ver(erroresDom.numero)}
										/>
									</div>
									<Input
										label="Piso y departamento"
										autocomplete="address-line2"
										bind:value={dom.piso}
										hint="Si no tiene, dejalo vacío."
									/>
									<div class="hl-dos">
										<Input
											label="Localidad"
											autocomplete="address-level2"
											required
											bind:value={dom.localidad}
											error={ver(erroresDom.localidad)}
										/>
										<Input
											label="Código postal"
											placeholder="Ej.: 3000"
											inputmode="numeric"
											autocomplete="postal-code"
											maxlength={4}
											required
											bind:value={dom.cp}
											error={ver(erroresDom.cp)}
										/>
									</div>
									<Select
										label="Provincia"
										placeholder="Elegí la provincia"
										searchable
										required
										options={PROVINCIAS.map((p) => ({ value: p, label: p }))}
										bind:value={dom.provincia}
										error={ver(erroresDom.provincia)}
									/>
								{:else if entrega === 'sucursal' && conPuntos}
									<div class="hl-dos">
										<Input
											label="Tu código postal"
											placeholder="Ej.: 3000"
											inputmode="numeric"
											autocomplete="postal-code"
											maxlength={4}
											required
											bind:value={cpSucursal}
										/>
										<Input
											label="Localidad"
											autocomplete="address-level2"
											bind:value={localidadSucursal}
											hint="Para mostrarte las más cercanas."
										/>
									</div>
									<Select
										label="Provincia"
										placeholder="Elegí la provincia"
										searchable
										options={PROVINCIAS.map((p) => ({ value: p, label: p }))}
										bind:value={provinciaSucursal}
									/>
									{#if cot.puntos && cot.puntos.length > 0}
										<Select
											label="Sucursal"
											placeholder="Elegí dónde lo retirás"
											required
											searchable
											options={cot.puntos.map((x) => ({
												value: x.id,
												label: `${x.nombre} · ${x.gratis ? 'Gratis' : formatPrecio(x.costo)}`,
												description: [
													x.transportista,
													x.direccion,
													x.localidad,
													textoLlega(x.llega)
												]
													.filter(Boolean)
													.join(' · ')
											}))}
											bind:value={sucursalId}
											error={ver(sucursalId ? '' : 'Elegí la sucursal donde retirás.')}
										/>
										{#if puntoElegido}
											<p class="ts type-copy-14 color-subtle">
												{[puntoElegido.direccion, puntoElegido.localidad, puntoElegido.horario]
													.filter(Boolean)
													.join(' · ')}
											</p>
										{/if}
									{/if}
								{:else if entrega === 'sucursal'}
									<Input
										label="Tu código postal"
										placeholder="Ej.: 3000"
										inputmode="numeric"
										maxlength={4}
										required
										bind:value={cpSucursal}
										error={errorSucursales}
										hint="Te mostramos las sucursales de esa zona."
									/>
									{#if buscando}
										<p class="ts type-copy-14 color-subtle" aria-live="polite">
											Buscando sucursales…
										</p>
									{:else if sucursales && sucursales.length === 0}
										<Note variant="warning">
											No encontramos sucursales para ese código postal. Probá con uno cercano o
											elegí el envío a domicilio.
										</Note>
									{:else if sucursales}
										<Select
											label="Sucursal"
											placeholder="Elegí la sucursal"
											required
											options={sucursales.map((x) => ({
												value: x.id,
												label: x.nombre,
												description: [x.direccion, x.localidad].filter(Boolean).join(', ')
											}))}
											bind:value={sucursalId}
											error={ver(sucursalId ? '' : 'Elegí la sucursal donde retirás.')}
										/>
										{#if sucursalElegida}
											<p class="ts type-copy-14 color-subtle">
												{[
													sucursalElegida.direccion,
													sucursalElegida.localidad,
													sucursalElegida.horario
												]
													.filter(Boolean)
													.join(' · ')}
											</p>
										{/if}
									{/if}
								{/if}

								<div aria-live="polite">
									{#if cot.cargando}
										<p class="ts type-copy-14 color-subtle">Calculando el envío…</p>
									{:else if cot.error}
										<Note variant="warning" title="No podemos calcular este envío">
											{cot.error}
										</Note>
									{:else if entrega === 'domicilio' && cot.opciones && cot.opciones.length > 1}
										<RadioGroup
											label="¿Con qué correo?"
											bind:value={() => cot.opcionId, (v) => cot.elegirOpcion(v)}
										>
											{#each opcionesVisibles as o (o.id)}
												<Radio
													value={o.id}
													label={o.servicio
														? `${o.transportista} · ${o.servicio}`
														: o.transportista}
													description={`${o.gratis ? 'Gratis' : formatPrecio(o.costo)} · ${textoLlega(o.llega) || 'Sin fecha estimada'}`}
												/>
											{/each}
										</RadioGroup>
										{#if ocultas > 0}
											<div>
												<Button variant="ghost" size="sm" onclick={() => (verTodas = true)}>
													Ver {ocultas === 1 ? '1 opción más' : `las ${ocultas} opciones más`}
												</Button>
											</div>
										{/if}
									{:else if cot.costo !== null}
										<p class="ts flex items-center gap-quarter type-label-14-strong">
											<Icon name="truck" size={16} />
											Envío{cot.transportista ? ` por ${cot.transportista}` : ''}: {cot.costo === 0
												? 'Gratis'
												: formatPrecio(cot.costo)}
										</p>
									{/if}
								</div>
							{/if}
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
								{#if pago === 'mercadopago' && catalogo.cuotas.length > 0}
									<div class="ts flex flex-col gap-half">
										<RadioGroup
											bind:value={cuotasElegidas}
											label="¿En cuántas cuotas?"
											hint="El costo financiero lo cobra Mercado Pago y ya está en el total. Con American Express, en un pago."
										>
											<Radio
												value="1"
												label="1 pago"
												description={`Total ${formatPrecio(baseDto)}`}
											/>
											{#each catalogo.cuotas as c (c.cuotas)}
												{@const t = enCuotas(c)}
												<Radio
													value={String(c.cuotas)}
													label={`${c.cuotas} cuotas fijas de ${formatPrecio(t / c.cuotas)}`}
													description={`Total ${formatPrecio(t)}`}
												/>
											{/each}
										</RadioGroup>
										<p class="ts type-copy-12 color-subtle">
											{#if catalogo.pagoMpPct > 0}
												Precio de contado o por transferencia: {formatPrecio(
													conTransferencia(baseDto, catalogo.pagoMpPct)
												)}.
											{/if}
										</p>
									</div>
								{/if}
								<Note variant="info">
									{#if pago === 'mercadopago'}
										Al confirmar te llevamos a Mercado Pago para completar el pago de forma segura.
									{:else}
										Al confirmar te mostramos los datos de la cuenta. {entrega === 'retiro'
											? 'El pedido queda listo para retirar'
											: 'Despachamos el pedido'} cuando acreditamos el pago.
									{/if}
								</Note>
							{/if}
						</div>
					</Card>
				{/if}

				<OfertaTerminada
					onentendido={faltaVerSubida ? () => (subidasVistas = carrito.subieron.length) : undefined}
				/>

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

				<div class="ts flex flex-wrap items-center justify-between gap-half">
					{#if paso > 0}
						<Button
							variant="ghost"
							onclick={() => ((paso -= 1), (intento = false), (aviso = null))}
						>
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
						disabled={enviando || (paso === 2 && (!sePuedePagar || faltaVerSubida))}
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
							{#if entrega === 'retiro'}
								<span>Retiro en el local</span>
								<span>Gratis</span>
							{:else}
								<span>Envío{cot.transportista ? ` por ${cot.transportista}` : ''}</span>
								<span>
									{cot.costo === null
										? 'A calcular'
										: cot.costo === 0
											? 'Gratis'
											: formatPrecio(cot.costo)}
								</span>
							{/if}
						</div>
						{#if recargoCuotas > 0}
							<div class="ts flex justify-between">
								<span>Financiación {opcionCuotas?.cuotas} cuotas</span>
								<span>{formatPrecio(recargoCuotas)}</span>
							</div>
						{/if}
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
