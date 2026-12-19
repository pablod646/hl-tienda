<script lang="ts">
	// La pantalla de un error: la usan +error.svelte y el catálogo caído (+layout.svelte).
	// No es un EmptyState: una página de error lleva su título como h1, y el DS reserva el
	// EmptyState para «no hay datos».
	import { page } from '$app/state';
	import { Button, Icon, Link, Note } from '@taishods/ui';
	import { enlaceWhatsapp, leerContacto } from '$lib/contacto';

	type Accion = { texto: string; href: string };

	let {
		icono,
		titulo,
		texto,
		principal,
		secundaria,
		onreintentar
	}: {
		icono: string;
		titulo: string;
		texto: string;
		/** La acción principal cuando no hay que reintentar. */
		principal?: Accion;
		secundaria?: Accion;
		/** Con esto la acción principal es «Reintentar». Devuelve si se arregló. */
		onreintentar?: () => Promise<boolean>;
	} = $props();

	// Cómo escribirnos, si HL lo mandó. En un error del layout no hay datos: queda sin contacto.
	let contacto = $derived(leerContacto(page.data?.contacto));

	let reintentando = $state(false);
	let sigueFallando = $state(false);

	async function reintentar() {
		if (!onreintentar || reintentando) return;
		reintentando = true;
		try {
			sigueFallando = !(await onreintentar());
		} catch {
			sigueFallando = true;
		}
		reintentando = false;
	}

	// El foco arranca en «Reintentar»: es lo único que se puede hacer.
	const enfocar = (el: HTMLElement) => el.focus();
</script>

<section
	class="ts flex flex-col items-center align-center gap-base w-full max-w-modal-md mx-auto py-double"
>
	<span class="ts color-subtle" aria-hidden="true"><Icon name={icono} size={40} /></span>
	<div class="ts flex flex-col gap-half">
		<h1 class="ts type-heading-24">{titulo}</h1>
		<p class="ts type-copy-16 color-subtle">{texto}</p>
	</div>
	<div class="ts flex flex-col md:flex-row md:justify-center gap-half w-full">
		{#if onreintentar}
			<Button
				variant="primary"
				size="lg"
				class="w-full md:w-auto"
				loading={reintentando}
				onclick={reintentar}
				{@attach enfocar}
			>
				Reintentar
			</Button>
		{:else if principal}
			<Button variant="primary" size="lg" class="w-full md:w-auto" href={principal.href}>
				{principal.texto}
			</Button>
		{/if}
		{#if secundaria}
			<Button variant="secondary" size="lg" class="w-full md:w-auto" href={secundaria.href}>
				{secundaria.texto}
			</Button>
		{/if}
	</div>
	{#if contacto.whatsapp || contacto.mail}
		<p class="ts type-copy-14 color-subtle">
			¿Necesitás ayuda?
			{#if contacto.whatsapp}
				<Link href={enlaceWhatsapp(contacto.whatsapp)} external>Escribinos por WhatsApp</Link>
				{#if contacto.mail}
					o a <Link href={`mailto:${contacto.mail}`}>{contacto.mail}</Link>
				{/if}
			{:else}
				Escribinos a <Link href={`mailto:${contacto.mail}`}>{contacto.mail}</Link>
			{/if}
		</p>
	{/if}
	{#if sigueFallando}
		<Note variant="danger" title="Sigue sin funcionar" class="w-full align-start" animated={false}>
			Todavía no pudimos cargarlo. Probá de nuevo en un rato.
		</Note>
	{/if}
</section>
