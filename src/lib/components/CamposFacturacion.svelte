<script lang="ts">
	// Los datos para la factura con CUIT: los usan el pago y Mi cuenta → Facturación.
	import { Input, Radio, RadioGroup } from '@taishods/ui';
	import { CONDICIONES_IVA, type Facturacion } from '$lib/cuentaDatos';

	let {
		facturacion = $bindable(),
		errores = {},
		nombres = false
	}: {
		facturacion: Facturacion;
		errores?: Record<string, string | undefined>;
		nombres?: boolean;
	} = $props();
</script>

<div class="ts flex flex-col gap-base">
	<Input
		label="Razón social o nombre"
		name={nombres ? 'razon_social' : undefined}
		autocomplete="organization"
		required
		maxlength={120}
		bind:value={facturacion.razon_social}
		error={errores.razon_social}
	/>
	<Input
		label="CUIT"
		name={nombres ? 'cuit' : undefined}
		inputmode="numeric"
		placeholder="Ej.: 20-12345678-6"
		required
		bind:value={facturacion.cuit}
		error={errores.cuit}
	/>
	<RadioGroup
		label="Condición frente al IVA"
		name={nombres ? 'iva' : undefined}
		required
		bind:value={facturacion.iva}
		error={errores.iva}
	>
		{#each CONDICIONES_IVA as c (c.valor)}
			<Radio value={c.valor} label={c.nombre} />
		{/each}
	</RadioGroup>
</div>
