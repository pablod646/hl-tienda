<script lang="ts">
	// El botón de arrepentimiento (lo pide la norma argentina): un formulario corto que registra
	// el pedido en HL y devuelve un código de trámite. No pide cuenta ni motivo.
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Button, Card, Icon, Input, Link, Note, Separator, Textarea } from '@taishods/ui';
	import Contacto from '$lib/components/Contacto.svelte';
	import TextoLegal from '$lib/components/TextoLegal.svelte';
	import { origenDe } from '$lib/sitio';

	let { data, form } = $props();
	let enviando = $state(false);

	let copiado = $state(false);
	let noCopio = $state(false);
	async function copiar(codigo: string) {
		try {
			await navigator.clipboard.writeText(codigo);
			copiado = true;
			noCopio = false;
			setTimeout(() => (copiado = false), 2500);
		} catch {
			noCopio = true;
		}
	}
</script>

<svelte:head>
	<title>Botón de arrepentimiento — Herramientas Litoral</title>
	<meta
		name="description"
		content="Si te arrepentiste de una compra en Herramientas Litoral, pedí la devolución desde acá: tenés 10 días corridos desde que recibiste el producto."
	/>
	<link rel="canonical" href={origenDe(page.url) + page.url.pathname} />
</svelte:head>

{#if form?.ok}
	<TextoLegal titulo="Recibimos tu pedido de arrepentimiento">
		<div class="ts flex flex-col gap-half items-start" role="status">
			<span class="ts type-label-14 color-subtle">Tu código de trámite</span>
			<p class="ts type-heading-32 font-mono select-all break-words">{form.codigo}</p>
			<Button variant="secondary" onclick={() => copiar(form.codigo)}>
				{#snippet prefix()}
					{#if copiado}<Icon name="check" size={16} />{:else}<Icon name="copy" size={16} />{/if}
				{/snippet}
				{copiado ? 'Copiado' : 'Copiar el código'}
			</Button>
			{#if noCopio}
				<p class="ts type-copy-14 color-subtle">
					No se pudo copiar. Seleccioná el código y copialo a mano.
				</p>
			{/if}
		</div>
		<p class="ts type-copy-16">
			Te mandamos el código por mail. Nos vamos a comunicar con vos para coordinar la devolución del
			producto y del dinero.
		</p>
		<Separator />
		<Contacto />
	</TextoLegal>
{:else}
	<TextoLegal titulo="Botón de arrepentimiento">
		<p class="ts type-copy-16">
			Si te arrepentiste de una compra, tenés 10 días corridos desde que recibiste el producto para
			pedir la devolución, sin dar motivos y sin costo.
			<Link href="/ayuda/cambios">Cómo son los cambios y las devoluciones</Link>
		</p>

		{#if form?.aviso === 'limite'}
			<Note variant="warning">
				Ya recibimos varios pedidos desde este mail. Si necesitás ayuda, escribinos.
			</Note>
		{:else if form?.aviso === 'error'}
			<Note variant="danger">
				No pudimos registrar tu pedido de arrepentimiento. Probá de nuevo en unos minutos.
			</Note>
		{:else if form?.aviso === 'datos'}
			<Note variant="danger">Revisá los datos que escribiste y probá de nuevo.</Note>
		{/if}

		<Card padding="md">
			<form
				method="POST"
				class="ts flex flex-col gap-base"
				use:enhance={() => {
					enviando = true;
					return async ({ update }) => {
						await update({ reset: false });
						enviando = false;
					};
				}}
			>
				<!-- La misma clave vuelve si el envío falla: un reintento no abre otro trámite. -->
				<input type="hidden" name="clave" value={form?.clave ?? data.clave} />
				<Input
					label="Número de pedido"
					name="numero"
					inputmode="numeric"
					autocomplete="off"
					required
					hint="Está en el mail que te mandamos al comprar."
					value={form?.numero ?? data.pedido}
					error={form?.errores?.numero}
				/>
				<Input
					label="Mail con el que compraste"
					type="email"
					name="email"
					autocomplete="email"
					required
					value={form?.email ?? ''}
					error={form?.errores?.email}
				/>
				<Input
					label="Nombre y apellido"
					name="nombre"
					autocomplete="name"
					required
					value={form?.nombre ?? ''}
					error={form?.errores?.nombre}
				/>
				<Input
					label="Teléfono (opcional)"
					type="tel"
					name="telefono"
					autocomplete="tel"
					value={form?.telefono ?? ''}
					error={form?.errores?.telefono}
				/>
				<Textarea
					label="Motivo (opcional)"
					name="motivo"
					rows={4}
					maxlength={2000}
					hint="No hace falta que nos digas por qué."
					value={form?.motivo ?? ''}
					error={form?.errores?.motivo}
				/>
				<Button
					type="submit"
					variant="primary"
					size="lg"
					class="w-full md:w-auto"
					loading={enviando}
				>
					Enviar el pedido de arrepentimiento
				</Button>
			</form>
		</Card>

		{#if form?.aviso}
			<Contacto />
		{/if}
	</TextoLegal>
{/if}
