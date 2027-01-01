<script lang="ts">
	// Cuánto le queda a una oferta. En la tarjeta es un renglón corto debajo del precio (un reloj
	// y «2 d 14 h»: con dos tarjetas por fila a 320 px quedan unos 85 px, no entra una palabra
	// más); en la ficha, la cuenta completa con días, horas, minutos y segundos. La cuenta se
	// muestra sólo en la última semana (antes no apura a nadie) y recién en el navegador: el
	// servidor no tiene un reloj que corra. Mientras tanto, y cuando falta más de una semana, la
	// ficha dice hasta cuándo dura («Oferta hasta el 20/12»); la tarjeta no muestra nada.
	// El renglón de la tarjeta existe desde antes de que corra el reloj (min-h-16, una línea):
	// así la tarjeta no salta cuando aparece. No lleva role="timer": hay uno por tarjeta y va
	// dentro de un enlace; el lector de pantalla lee la frase larga.
	// En la ficha pasa lo mismo: en la última semana el servidor ya dibuja los casilleros, con
	// rayas en lugar de números, para que el precio y los botones no bajen cuando arranca la
	// cuenta (Google lo medía como un salto de la página).
	// El DS no trae un componente de cuenta regresiva: está armado con sus utilidades.
	import { Icon, VisuallyHidden } from '@taishods/ui';
	import { diaDeFin, enUltimaSemana, restante, restanteCorto, type Restante } from '$lib/precio';
	import { reloj } from '$lib/reloj.svelte';

	let { hasta, variante = 'tarjeta' }: { hasta: string; variante?: 'tarjeta' | 'ficha' } = $props();

	let r = $derived(restante(hasta, reloj.ahora));
	let enSemana = $derived(enUltimaSemana(r));
	let visible = $derived(reloj.montado && enSemana);
	let casilleros = $derived(
		[
			{ n: r.dias, de: r.dias === 1 ? 'día' : 'días', ver: r.dias > 0 },
			{ n: r.horas, de: 'h', ver: true },
			{ n: r.minutos, de: 'min', ver: true },
			{ n: r.segundos, de: 's', ver: true }
		].filter((c) => c.ver)
	);

	// Para el lector de pantalla: una frase, sin lo que vale cero y sin el tic de los segundos.
	const tanto = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
	function frase(x: Restante): string {
		const partes =
			x.dias > 0
				? [tanto(x.dias, 'día', 'días'), x.horas > 0 ? tanto(x.horas, 'hora', 'horas') : '']
				: x.horas > 0
					? [
							tanto(x.horas, 'hora', 'horas'),
							x.minutos > 0 ? tanto(x.minutos, 'minuto', 'minutos') : ''
						]
					: [x.minutos > 0 ? tanto(x.minutos, 'minuto', 'minutos') : 'menos de un minuto'];
		return `Termina en ${partes.filter(Boolean).join(' y ')}`;
	}
	let leido = $derived(frase(r));
</script>

{#if variante === 'tarjeta'}
	<p class="ts flex items-center gap-quarter min-h-16 min-w-0 type-label-12 color-danger-900">
		{#if visible}
			<Icon name="clock" size={14} class="flex-shrink-0" aria-hidden="true" />
			<span class="ts truncate tabular-nums" aria-hidden="true">{restanteCorto(r)}</span>
			<VisuallyHidden>{leido}.</VisuallyHidden>
		{/if}
	</p>
{:else if enSemana}
	<div
		class="ts flex items-center gap-half flex-wrap"
		role={visible ? 'timer' : undefined}
		aria-label={visible ? leido : undefined}
	>
		{#if !visible}
			<VisuallyHidden>Oferta hasta {diaDeFin(hasta, reloj.ahora)}</VisuallyHidden>
		{/if}
		<span class="ts type-label-14-strong color-danger-900" aria-hidden="true">Termina en</span>
		<div class="ts flex gap-quarter" aria-hidden="true">
			{#each casilleros as c (c.de)}
				<span class="ts flex flex-col items-center min-w-48 px-8 py-4 radius-md bg-gray-100">
					<span class="ts type-heading-20 tabular-nums">
						{visible ? String(c.n).padStart(2, '0') : '––'}
					</span>
					<span class="ts type-label-12 color-subtle">{c.de}</span>
				</span>
			{/each}
		</div>
	</div>
{:else if r.total > 0}
	<p class="ts type-label-14-strong color-danger-900">
		Oferta hasta {diaDeFin(hasta, reloj.ahora)}
	</p>
{/if}
