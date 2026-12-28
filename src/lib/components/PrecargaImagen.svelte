<script lang="ts">
	// Le avisa al navegador, desde el encabezado de la página, cuál es la imagen grande que se ve
	// al entrar, para que la pida primero y no después de los scripts. Las fotos están en otro
	// dominio (el almacenamiento) y la imagen la dibuja un componente del DS que no deja marcarle
	// la prioridad: sin esto, en un celular con mala señal tardaba 4 segundos en verse.
	//
	// Sólo para lo que se ve SIN bajar: precargar de más le saca lugar a lo demás.
	// `media`: cuando la imagen es de un solo tamaño de pantalla (los carruseles del inicio).
	// `srcset` y `sizes`: los mismos de la imagen, cuando ofrece más de un tamaño; si no coinciden,
	// el navegador baja dos veces.
	let {
		src,
		media,
		srcset,
		sizes
	}: { src: string | null | undefined; media?: string; srcset?: string; sizes?: string } = $props();
</script>

<svelte:head>
	{#if src}
		<!-- Con `type`, un navegador que no abre AVIF no la baja de gusto. -->
		<link
			rel="preload"
			as="image"
			href={src}
			type={/\.avif(\?|$)/i.test(src) ? 'image/avif' : undefined}
			{media}
			imagesrcset={srcset}
			imagesizes={srcset ? sizes : undefined}
			fetchpriority="high"
		/>
	{/if}
</svelte:head>
