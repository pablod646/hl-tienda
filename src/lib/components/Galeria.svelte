<script lang="ts">
	// Galería de la ficha: las fotos y los videos del producto en un mismo lugar.
	//
	// · La foto se ve ENTERA: una que no es cuadrada no se recorta, se acomoda dentro del cuadro
	//   (el ambilight del DS rellena los costados con sus colores).
	// · Zoom que sigue al mouse, sin estilos en línea: usa la posición que ya escribe la Card del
	//   DS para su spotlight.
	// · Las miniaturas nunca superan el alto de la foto: si son muchas, se desplazan.
	// · El video es un ítem más de la galería, con su miniatura; no un bloque suelto abajo.
	// · En el celular se desliza con el dedo.
	import { Card, CardMedia, Icon } from '@taishods/ui';

	let {
		fotos,
		videos = [],
		alt,
		ajustes = {}
	}: {
		fotos: string[];
		videos?: string[];
		alt: string;
		/** Cómo entra cada foto en el cuadro, por su dirección (lo decide HL). */
		ajustes?: Record<string, 'contener' | 'cubrir'>;
	} = $props();

	type Item = { tipo: 'foto' | 'video'; src: string };
	let items = $derived<Item[]>([
		...fotos.map((src) => ({ tipo: 'foto' as const, src })),
		...videos.map((src) => ({ tipo: 'video' as const, src }))
	]);

	let actual = $state(0);
	let zoom = $state(false);
	// Otro producto: se vuelve a la primera.
	$effect(() => {
		void items.length;
		void fotos[0];
		actual = 0;
	});
	let item = $derived(items[Math.min(actual, items.length - 1)]);

	const ir = (n: number) => (actual = (n + items.length) % items.length);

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

<div class="hl-galeria" class:sola={items.length < 2}>
	{#if items.length > 1}
		<div class="hl-tira">
			<div class="hl-miniaturas" role="tablist" aria-label="Fotos y videos del producto">
				{#each items as it, i (it.src)}
					<button
						type="button"
						role="tab"
						aria-selected={i === actual}
						aria-label={it.tipo === 'video'
							? `Video ${i - fotos.length + 1}`
							: `Foto ${i + 1} de ${fotos.length}`}
						class="hl-miniatura"
						class:activa={i === actual}
						onclick={() => (actual = i)}
						onpointerenter={(e) => e.pointerType === 'mouse' && it.tipo === 'foto' && (actual = i)}
					>
						{#if it.tipo === 'foto'}
							<img src={it.src} alt="" loading="lazy" />
						{:else}
							<span class="hl-mini-video"><Icon name="play" size={20} /></span>
						{/if}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<Card glow padding="xs" class="hl-principal">
		{#if item?.tipo === 'video'}
			<div class="hl-marco hl-marco-video">
				{#key item.src}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video src={item.src} controls playsinline preload="metadata"></video>
				{/key}
			</div>
		{:else if item}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
			<div
				class="hl-marco"
				class:cubre={ajustes[item.src] === 'cubrir'}
				class:blanca={ajustes[item.src] === 'contener'}
				class:zoom
				role="group"
				aria-roledescription="carrusel"
				aria-label={`${alt}: foto ${actual + 1} de ${fotos.length}`}
				tabindex="0"
				onkeydown={tecla}
				onpointerenter={(e) => (zoom = e.pointerType === 'mouse')}
				onpointerleave={() => (zoom = false)}
				onpointerdown={(e) => e.pointerType !== 'mouse' && (inicioX = e.clientX)}
				onpointerup={soltar}
			>
				{#key item.src}
					<CardMedia src={item.src} {alt} aspect="1/1" ambilight />
				{/key}
			</div>
		{/if}
		{#if items.length > 1}
			<div class="hl-puntos" aria-hidden="true">
				{#each items as it, i (it.src)}
					<span class:activo={i === actual}></span>
				{/each}
			</div>
		{/if}
		{#if item?.tipo === 'foto'}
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
		align-items: stretch;
	}
	.hl-galeria.sola {
		grid-template-columns: minmax(0, 1fr);
	}
	/* La tira no define el alto de la fila: lo define la foto. Las miniaturas van adentro,
	   fuera del flujo, y se desplazan si no entran. */
	.hl-tira {
		position: relative;
		min-height: 0;
	}
	.hl-miniaturas {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: var(--ts-space-half);
		overflow-y: auto;
		scrollbar-width: thin;
		/* Lugar para el borde de la miniatura activa, que si no se recorta. */
		padding: 2px;
	}
	.hl-miniatura {
		flex: none;
		padding: 0;
		border: 1px solid var(--color-gray-200);
		border-radius: var(--ts-radius-lg);
		overflow: hidden;
		background: #fff;
		cursor: pointer;
		aspect-ratio: 1;
		transition: border-color 0.15s;
	}
	.hl-miniatura img {
		display: block;
		width: 100%;
		height: 100%;
		/* Entera, sin recortar. */
		object-fit: contain;
	}
	.hl-miniatura.activa {
		border-color: var(--color-gray-1000);
		box-shadow: 0 0 0 1px var(--color-gray-1000);
	}
	.hl-mini-video {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		background: var(--color-gray-1000);
		color: var(--color-background-100);
	}
	.hl-marco {
		position: relative;
		border-radius: var(--ts-radius-lg);
		outline-offset: 2px;
		touch-action: pan-y;
	}
	/* La foto nítida (la última imagen del CardMedia; la primera es el ambilight) se muestra
	   ENTERA dentro del cuadro. El zoom la agranda desde donde está el puntero: la Card del DS ya
	   escribe esa posición para su spotlight (relativa a la tarjeta), y acá se descuentan su borde
	   y su relleno. */
	.hl-marco :global(img:last-of-type) {
		object-fit: contain;
		transition: transform 0.2s ease-out;
		transform-origin: calc(var(--ts-spotlight-x, 50%) - var(--ts-card-padding, 8px) - 1px)
			calc(var(--ts-spotlight-y, 50%) - var(--ts-card-padding, 8px) - 1px);
	}
	.hl-marco.cubre :global(img:last-of-type) {
		object-fit: cover;
	}
	.hl-marco.blanca {
		background: #fff;
	}
	.hl-marco.zoom {
		cursor: zoom-in;
	}
	.hl-marco.zoom :global(img:last-of-type) {
		transform: scale(2.2);
	}
	/* El video ocupa el mismo cuadro que la foto, entero: uno vertical queda centrado. */
	.hl-marco-video {
		aspect-ratio: 1;
		overflow: hidden;
		background: var(--color-gray-1000);
	}
	.hl-marco-video video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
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
	/* Celular: sin miniaturas ni zoom; se desliza y se ve en cuál se está. */
	@media (max-width: 767px) {
		.hl-galeria {
			grid-template-columns: minmax(0, 1fr);
		}
		.hl-tira,
		.hl-ayuda {
			display: none;
		}
		.hl-puntos {
			display: flex;
			flex-wrap: wrap;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hl-marco :global(img:last-of-type) {
			transition: none;
		}
	}
</style>
