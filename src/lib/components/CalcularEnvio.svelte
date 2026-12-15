<script lang="ts">
	// «¿Cuánto sale mandarlo?»: se escribe el código postal y HL lo cotiza con el transportista con lo
	// que se le pasa. Es orientativo (a domicilio); el envío se elige y se confirma al comprar.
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

	let cp = $state('');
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
		const t = setTimeout(() => cot.pedir(lista, 'domicilio', { cp: c }), 500);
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
			A domicilio{cot.transportista ? ` por ${cot.transportista}` : ''}:
			<strong>{cot.costo === 0 ? 'Gratis' : formatPrecio(cot.costo)}</strong>
		{:else if cp.length > 0 && !cpOk(cp)}
			Escribí los 4 números de tu código postal.
		{/if}
	</p>
</div>
