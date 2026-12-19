<script lang="ts">
	// El bloque «¿Necesitás ayuda?»: el WhatsApp y el mail de la tienda. Va al final de las páginas
	// de ayuda, del botón de arrepentimiento y del pedido. Los datos se cargan en HL y llegan con
	// el layout; sin ninguno no dibuja nada.
	import { page } from '$app/state';
	import { Icon, Link } from '@taishods/ui';
	import { enlaceWhatsapp, leerContacto, mostrarWhatsapp } from '$lib/contacto';

	let {
		titulo = '¿Necesitás ayuda?',
		mensaje
	}: {
		titulo?: string;
		/** El texto con el que arranca el chat de WhatsApp. */
		mensaje?: string;
	} = $props();

	// En una página de error el layout puede no haber cargado nada.
	let contacto = $derived(leerContacto(page.data?.contacto));
</script>

{#if contacto.whatsapp || contacto.mail}
	<section class="ts flex flex-col gap-half">
		<h2 class="ts type-heading-20">{titulo}</h2>
		<p class="ts type-copy-14 color-subtle">Escribinos y te respondemos lo antes posible.</p>
		<div class="ts flex flex-col gap-half type-copy-16">
			{#if contacto.whatsapp}
				<span class="ts flex items-center gap-half min-w-0">
					<Icon name="message-circle" size={18} />
					<Link href={enlaceWhatsapp(contacto.whatsapp, mensaje)} external>
						WhatsApp {mostrarWhatsapp(contacto.whatsapp)}
					</Link>
				</span>
			{/if}
			{#if contacto.mail}
				<span class="ts flex items-center gap-half min-w-0">
					<Icon name="mail" size={18} />
					<Link href={`mailto:${contacto.mail}`} class="break-words min-w-0">{contacto.mail}</Link>
				</span>
			{/if}
		</div>
	</section>
{/if}
