<script lang="ts">
	// Compartir la publicación, desde la ficha. En una pantalla táctil abre la hoja del propio
	// teléfono (WhatsApp, Instagram, mail: lo que tenga instalado). Con mouse, un menú chico con
	// «Copiar enlace» y «WhatsApp»: `navigator.share` también existe en Chrome, Edge y Safari de
	// escritorio, pero ahí su hoja casi no se usa, así que no alcanza con mirar si está la API.
	//
	// Se manda el título y la dirección, sin el precio: el precio cambia y las ofertas terminan, y
	// la vista previa del enlace ya muestra la foto.
	import { Button, Icon, Menu, MenuItem, toast } from '@taishods/ui';
	import { conMouse } from '$lib/movimiento.svelte';

	let { titulo, direccion }: { titulo: string; direccion: string } = $props();

	// En el servidor no se sabe qué equipo es: se dibuja el menú, y al montar se decide.
	let montado = $state(false);
	$effect(() => {
		montado = true;
	});
	let conHoja = $derived(montado && !conMouse.current && typeof navigator.share === 'function');

	let whatsapp = $derived(`https://wa.me/?text=${encodeURIComponent(`${titulo} ${direccion}`)}`);

	async function copiar() {
		try {
			await navigator.clipboard.writeText(direccion);
			toast('Enlace copiado', { variant: 'success' });
		} catch {
			toast('No se pudo copiar', {
				description: 'Copiá la dirección desde la barra del navegador.',
				variant: 'danger'
			});
		}
	}

	// Un segundo toque con la hoja abierta se ignora: el navegador rechaza el segundo pedido.
	let abierta = false;
	async function compartir() {
		if (abierta) return;
		abierta = true;
		try {
			await navigator.share({ title: titulo, text: titulo, url: direccion });
		} catch (e) {
			// Cerró la hoja sin elegir nada: no pasó nada. Cualquier otra falla, al menos el enlace.
			if (!(e instanceof DOMException && e.name === 'AbortError')) await copiar();
		} finally {
			abierta = false;
		}
	}
</script>

{#if conHoja}
	<Button
		variant="secondary"
		shape="square"
		size="lg"
		aria-label={`Compartir ${titulo}`}
		onclick={compartir}
	>
		<Icon name="share-2" size={20} />
	</Button>
{:else}
	<Menu placement="bottom-end" ariaLabel="Compartir">
		{#snippet trigger(attrs)}
			<Button
				variant="secondary"
				shape="square"
				size="lg"
				aria-label={`Compartir ${titulo}`}
				{...attrs}
			>
				<Icon name="share-2" size={20} />
			</Button>
		{/snippet}
		<MenuItem onselect={copiar}>
			{#snippet icon()}<Icon name="link" size={16} />{/snippet}
			Copiar enlace
		</MenuItem>
		<MenuItem href={whatsapp} target="_blank" rel="noopener">
			{#snippet icon()}<Icon name="message-circle" size={16} />{/snippet}
			WhatsApp
		</MenuItem>
	</Menu>
{/if}
