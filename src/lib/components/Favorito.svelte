<script lang="ts">
	// El corazón de la ficha: guarda la publicación en favoritos, o la quita. El nombre del botón
	// es siempre el mismo y lo que cambia es su estado (apretado o no): así lo anuncia bien un
	// lector de pantalla. El corazón relleno va en el color del texto, no en rojo: el rojo en el
	// sitio es de las ofertas.
	import { Button, Icon } from '@taishods/ui';
	import { favoritos } from '$lib/favoritos.svelte';

	let { slug, titulo }: { slug: string; titulo: string } = $props();

	let guardado = $derived(favoritos.tiene(slug));
</script>

<Button
	variant="secondary"
	shape="square"
	size="lg"
	aria-pressed={guardado}
	aria-label={`Guardar en favoritos: ${titulo}`}
	title={guardado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
	onclick={() => (guardado ? favoritos.quitar(slug) : favoritos.guardar(slug, titulo))}
>
	<Icon name="heart" size={20} fill={guardado ? 'currentColor' : 'none'} />
</Button>
