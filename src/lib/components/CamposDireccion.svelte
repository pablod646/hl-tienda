<script lang="ts">
	// Los campos de una dirección de envío: los usan el pago («Otra dirección») y Mi cuenta →
	// Direcciones. Quién recibe y las indicaciones son opcionales y viajan al correo.
	import { Checkbox, Input, Select } from '@taishods/ui';
	import { PROVINCIAS } from '$lib/envio.svelte';
	import type { Direccion } from '$lib/cuentaDatos';

	let {
		direccion = $bindable(),
		errores = {},
		conAlias = false,
		// En el formulario se usan `name` (Mi cuenta manda el form; el pago, no).
		nombres = false
	}: {
		direccion: Direccion;
		errores?: Record<string, string | undefined>;
		conAlias?: boolean;
		nombres?: boolean;
	} = $props();

	// «Lo recibe otra persona» arranca marcado si la dirección ya trae a alguien.
	let otraPersona = $state(!!(direccion.recibe_nombre || direccion.recibe_telefono));
	$effect(() => {
		if (!otraPersona) {
			direccion.recibe_nombre = '';
			direccion.recibe_telefono = '';
		}
	});
	const n = (campo: string) => (nombres ? campo : undefined);
</script>

<div class="ts flex flex-col gap-base">
	{#if conAlias}
		<Input
			label="Nombre de la dirección (opcional)"
			name={n('alias')}
			placeholder="Ej.: Casa, Taller"
			maxlength={40}
			bind:value={direccion.alias}
			error={errores.alias}
		/>
	{/if}
	<div class="ts grid gap-base sm:grid-cols-2">
		<Input
			label="Calle"
			name={n('calle')}
			autocomplete="address-line1"
			required
			bind:value={direccion.calle}
			error={errores.calle}
		/>
		<Input
			label="Altura"
			name={n('numero')}
			required
			bind:value={direccion.numero}
			error={errores.numero}
		/>
	</div>
	<Input
		label="Piso y departamento (opcional)"
		name={n('piso')}
		autocomplete="address-line2"
		bind:value={direccion.piso}
		error={errores.piso}
	/>
	<div class="ts grid gap-base sm:grid-cols-2">
		<Input
			label="Localidad"
			name={n('localidad')}
			autocomplete="address-level2"
			required
			bind:value={direccion.localidad}
			error={errores.localidad}
		/>
		<Input
			label="Código postal"
			name={n('cp')}
			placeholder="Ej.: 3000"
			inputmode="numeric"
			autocomplete="postal-code"
			maxlength={4}
			required
			bind:value={direccion.cp}
			error={errores.cp}
		/>
	</div>
	<Select
		label="Provincia"
		name={n('provincia')}
		placeholder="Elegí la provincia"
		searchable
		required
		options={PROVINCIAS.map((p) => ({ value: p, label: p }))}
		bind:value={direccion.provincia}
		error={errores.provincia}
	/>
	<Input
		label="Indicaciones para el correo (opcional)"
		name={n('indicaciones')}
		placeholder="Ej.: entre Rivadavia y Mitre, timbre 2"
		maxlength={200}
		bind:value={direccion.indicaciones}
		error={errores.indicaciones}
	/>
	<Checkbox label="Lo recibe otra persona" bind:checked={otraPersona} />
	{#if otraPersona}
		<div class="ts grid gap-base sm:grid-cols-2">
			<Input
				label="Quién lo recibe"
				name={n('recibe_nombre')}
				autocomplete="off"
				bind:value={direccion.recibe_nombre}
				error={errores.recibe_nombre}
			/>
			<Input
				label="Su teléfono"
				name={n('recibe_telefono')}
				type="tel"
				autocomplete="off"
				bind:value={direccion.recibe_telefono}
				error={errores.recibe_telefono}
				hint="Por si el correo lo tiene que llamar."
			/>
		</div>
	{/if}
</div>
