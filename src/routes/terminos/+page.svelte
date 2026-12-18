<script lang="ts">
	// BORRADOR (2026-12-18): lo revisa el contador o abogado de HL antes de abrir la tienda.
	// Faltan la razón social, el CUIT y el domicilio legal, que el user tiene que pasar.
	import TextoLegal from '$lib/components/TextoLegal.svelte';
</script>

<svelte:head>
	<title>Términos y condiciones — Herramientas Litoral</title>
	<meta
		name="description"
		content="Las condiciones para comprar en la tienda de Herramientas Litoral."
	/>
</svelte:head>

<TextoLegal titulo="Términos y condiciones" actualizado="18 de diciembre de 2026">
	<p class="ts type-copy-16">
		Estas condiciones valen para las compras en la tienda online de Herramientas Litoral. Al comprar
		o crear una cuenta, aceptás lo que dice esta página.
	</p>

	<h2 class="ts type-heading-20">Precios y stock</h2>
	<ul class="ts type-copy-16">
		<li>Los precios están en pesos argentinos e incluyen el IVA.</li>
		<li>
			El precio que se cobra es el que figura al confirmar la compra. Si un precio cambia mientras
			comprás, te lo mostramos antes de pagar.
		</li>
		<li>
			El stock se reserva al iniciar el pago: 30 minutos con Mercado Pago y 48 horas con
			transferencia. Si no se paga en ese plazo, el pedido se cancela solo.
		</li>
	</ul>

	<h2 class="ts type-heading-20">Pagos</h2>
	<ul class="ts type-copy-16">
		<li>
			Se puede pagar con Mercado Pago o por transferencia bancaria. Los datos de la tarjeta los
			maneja Mercado Pago: nosotros no los vemos ni los guardamos.
		</li>
		<li>
			Con transferencia, el pedido se confirma cuando vemos el pago acreditado en nuestra cuenta.
		</li>
	</ul>

	<h2 class="ts type-heading-20">Entrega</h2>
	<ul class="ts type-copy-16">
		<li>
			Podés retirar el pedido en el local o recibirlo por un correo. Los plazos de entrega son los
			que informa el correo al cotizar, más el tiempo que nos lleva prepararlo.
		</li>
		<li>Para retirar en el local te pedimos el documento de quien hizo la compra.</li>
	</ul>

	<h2 class="ts type-heading-20">Arrepentimiento, cambios y garantía</h2>
	<ul class="ts type-copy-16">
		<li>
			Tenés 10 días corridos desde que recibís el producto para arrepentirte de la compra, sin dar
			motivos (Ley 24.240 de Defensa del Consumidor). Para hacerlo, respondé el mail de tu pedido.
			El producto tiene que volver en las mismas condiciones en que lo recibiste.
		</li>
		<li>
			Los productos tienen la garantía legal y, cuando corresponde, la del fabricante. Si un
			producto falla, respondé el mail de tu pedido y te decimos cómo seguir.
		</li>
	</ul>

	<h2 class="ts type-heading-20">Tu cuenta</h2>
	<ul class="ts type-copy-16">
		<li>
			La cuenta es personal. Cuidá tu contraseña: lo que se haga con ella cuenta como hecho por vos.
		</li>
		<li>Podés borrar tu cuenta cuando quieras, salvo que tengas un pedido sin entregar.</li>
	</ul>

	<h2 class="ts type-heading-20">Contacto</h2>
	<p class="ts type-copy-16">
		Para cualquier consulta, respondé cualquiera de los mails que te mandamos. Qué hacemos con tus
		datos está en la <a href="/privacidad">política de privacidad</a>.
	</p>
</TextoLegal>
