<script lang="ts">
	// Galería de la ficha: foto grande con zoom al pasar el mouse, miniaturas, y deslizar con el
	// dedo en el celular. El DS no trae galería: se arma sobre sus medidas y colores, y la foto
	// principal es el CardMedia del DS para conservar el ambilight.
	import { Card, CardMedia, Icon } from '@taishods/ui';

	let { fotos, alt }: { fotos: string[]; alt: string } = $props();

	let actual = $state(0);
	let zoom = $state(false);
	let origen = $state('50% 50%');
	let marco = $state<HTMLDivElement | null>(null);

	function mover(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || !marco) return;
		const r = marco.getBoundingClientRect();
		origen = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
	}

	const ir = (n: number) => (actual = (n + fotos.length) % fotos.length);

	// Deslizar en el celular.
	let inicioX: number | null = null;
	function soltar(e: PointerEvent) {
		if (inicioX === null) return;
		const dx = e.clientX - inicioX;
		inicioX = null;
		if (Math.abs(dx) > 40) ir(actual + (dx < 0 ? 1 : -1));
	}

	function tecla(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') ir(actual + 1);
		if (e.key === 'ArrowLeft') ir(actual - 1);
	}
</script>

<div class="hl-galeria">
	<div class="hl-miniaturas" role="tablist" aria-label="Fotos del producto">
		{#each fotos as f, i (f)}
			<button
				type="button"
				role="tab"
				aria-selected={i === actual}
				aria-label={`Foto ${i + 1} de ${fotos.length}`}
				class="hl-miniatura"
				class:activa={i === actual}
				onclick={() => (actual = i)}
				onpointerenter={(e) => e.pointerType === 'mouse' && (actual = i)}
			>
				<img src={f} alt="" loading="lazy" />
			</button>
		{/each}
	</div>

	<Card glow padding="xs" class="hl-principal">
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={marco}
			class="hl-marco"
			class:zoom
			style:--hl-origen={origen}
			role="group"
			aria-roledescription="carrusel"
			aria-label={`${alt}: foto ${actual + 1} de ${fotos.length}`}
			tabindex="0"
			onkeydown={tecla}
			onpointerenter={(e) => (zoom = e.pointerType === 'mouse')}
			onpointerleave={() => (zoom = false)}
			onpointermove={mover}
			onpointerdown={(e) => e.pointerType !== 'mouse' && (inicioX = e.clientX)}
			onpointerup={soltar}
		>
			{#key fotos[actual]}
				<CardMedia src={fotos[actual]} {alt} aspect="1/1" ambilight />
			{/key}
		</div>
		{#if fotos.length > 1}
			<div class="hl-puntos" aria-hidden="true">
				{#each fotos as f, i (f)}
					<span class:activo={i === actual}></span>
				{/each}
			</div>
			<p
				class="ts flex items-center justify-center gap-quarter type-label-12 color-subtle hl-ayuda"
			>
				<Icon name="zoom-in" size={14} /> Pasá el mouse para ampliar
			</p>
		{/if}
	</Card>
</div>

<style>
	.hl-galeria {
		display: grid;
		grid-template-columns: 72px minmax(0, 1fr);
		gap: var(--ts-space-half);
		align-items: start;
	}
	.hl-miniaturas {
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-half);
	}
	.hl-miniatura {
		padding: 0;
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-lg);
		overflow: hidden;
		background: var(--color-background-100);
		cursor: pointer;
		aspect-ratio: 1;
		transition: border-color 0.15s;
	}
	.hl-miniatura img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.hl-miniatura.activa {
		border-color: var(--color-gray-1000);
		box-shadow: 0 0 0 1px var(--color-gray-1000);
	}
	.hl-marco {
		position: relative;
		border-radius: var(--ts-radius-lg);
		outline-offset: 2px;
		touch-action: pan-y;
	}
	/* El zoom agranda sólo la foto nítida (la última imagen del CardMedia), no el ambilight. */
	.hl-marco :global(img:last-of-type) {
		transition: transform 0.2s ease-out;
		transform-origin: var(--hl-origen);
	}
	.hl-marco.zoom {
		cursor: zoom-in;
	}
	.hl-marco.zoom :global(img:last-of-type) {
		transform: scale(2.2);
	}
	.hl-puntos {
		display: none;
		justify-content: center;
		gap: 6px;
		padding-top: var(--ts-space-half);
	}
	.hl-puntos span {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--color-gray-400);
	}
	.hl-puntos span.activo {
		background: var(--color-gray-1000);
	}
	.hl-ayuda {
		padding-top: var(--ts-space-half);
	}
	/* Celular: sin miniaturas ni zoom; se desliza y se ve en qué foto se está. */
	@media (max-width: 767px) {
		.hl-galeria {
			grid-template-columns: minmax(0, 1fr);
		}
		.hl-miniaturas,
		.hl-ayuda {
			display: none;
		}
		.hl-puntos {
			display: flex;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hl-marco :global(img:last-of-type) {
			transition: none;
		}
	}
</style>
