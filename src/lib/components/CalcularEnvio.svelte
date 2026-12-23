<script lang="ts">
	// «¿Cuánto sale mandarlo?»: se escribe el código postal y HL lo cotiza con todos los correos.
	// Muestra el más barato («desde»); el correo se elige y el envío se confirma al comprar.
	import { Input } from '@taishods/ui';
	import { Cotizacion, cpOk } from '$lib/envio.svelte';
	import { formatPrecio } from '$lib/precio';

	let {
		items,
		costo = $bindable(null),
		label = 'Código postal'
	}: {
		items: { slug: string; cantidad: number }[];
		/** Lo cotizado, para quien quiera sumarlo a un total. null = todavía no hay. */
		costo?: number | null;
		label?: string;
	} = $props();

	// El código postal se recuerda en este navegador: quien ya lo escribió en una ficha no lo
	// vuelve a escribir en la siguiente. No se manda a ningún lado más que a cotizar.
	const CLAVE_CP = 'hl-tienda-cp';
	let cp = $state('');
	let leido = false;
	$effect(() => {
		try {
			const guardado = localStorage.getItem(CLAVE_CP) ?? '';
			if (cpOk(guardado)) cp = guardado;
		} catch {
			// Sin almacenamiento: se escribe cada vez.
		}
		leido = true;
	});
	$effect(() => {
		const c = cp.trim();
		if (!cpOk(c) && c !== '') return;
		try {
			// Borrar el campo también lo olvida (una vez leído lo guardado: arranca vacío).
			if (c === '') {
				if (leido) localStorage.removeItem(CLAVE_CP);
				return;
			}
			localStorage.setItem(CLAVE_CP, c);
		} catch {
			// Idem.
		}
	});
	const cot = new Cotizacion();
	let clave = $derived(JSON.stringify(items));

	$effect(() => {
		const lista = JSON.parse(clave) as { slug: string; cantidad: number }[];
		const c = cp.trim();
		if (!cpOk(c) || lista.length === 0) {
			cot.limpiar();
			return;
		}
		// Se espera a que deje de escribir (o de cambiar cantidades) antes de preguntar.
		const t = setTimeout(() => cot.pedir(lista, 'domicilio', { cp: c }, true), 500);
		return () => clearTimeout(t);
	});
	$effect(() => {
		costo = cot.costo;
	});
</script>

<div class="ts flex flex-col gap-half">
	<Input
		{label}
		placeholder="Ej.: 3000"
		inputmode="numeric"
		maxlength={4}
		bind:value={cp}
		error={cot.error}
	/>
	<p class="ts type-copy-14 color-subtle" aria-live="polite">
		{#if cot.cargando}
			Calculando el envío…
		{:else if cot.costo !== null}
			{#if cot.costo === 0}
				A domicilio: <strong>Gratis</strong>
			{:else if (cot.opciones?.length ?? 0) > 1}
				A domicilio, desde <strong>{formatPrecio(cot.costo)}</strong> ({cot.opciones?.length} correos
				para elegir)
			{:else}
				A domicilio{cot.transportista ? ` por ${cot.transportista}` : ''}:
				<strong>{formatPrecio(cot.costo)}</strong>
			{/if}
		{:else if cp.length > 0 && !cpOk(cp)}
			Escribí los 4 números de tu código postal.
		{/if}
	</p>
</div>
