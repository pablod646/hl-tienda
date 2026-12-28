<script lang="ts">
	// BORRADOR (2026-12-18): lo revisa el contador o abogado de HL antes de abrir la tienda.
	// Faltan la razón social, el CUIT y el domicilio del responsable de la base de datos.
	import TextoLegal from '$lib/components/TextoLegal.svelte';
</script>

<svelte:head>
	<title>Política de privacidad — Herramientas Litoral</title>
	<meta
		name="description"
		content="Qué datos guarda la tienda de Herramientas Litoral y para qué."
	/>
</svelte:head>

<TextoLegal titulo="Política de privacidad" actualizado="28 de diciembre de 2026">
	<p class="ts type-copy-16">
		Esta página explica qué datos tuyos guardamos cuando comprás o creás una cuenta en la tienda de
		Herramientas Litoral, para qué los usamos y cómo los podés consultar o borrar.
	</p>

	<h2 class="ts type-heading-20">Qué datos guardamos</h2>
	<ul class="ts type-copy-16">
		<li>
			Tu nombre, mail, teléfono y DNI o CUIT, para tomar el pedido, facturarlo y entregártelo.
		</li>
		<li>La dirección de entrega, si elegís recibirlo por correo.</li>
		<li>
			Los pedidos que hiciste y cómo los pagaste (no los datos de la tarjeta: ésos los tiene Mercado
			Pago).
		</li>
		<li>
			Si creás una cuenta, tu contraseña cifrada (nadie puede leerla, ni nosotros) y desde dónde
			ingresás, para cuidar tu cuenta.
		</li>
		<li>
			Si pedís que te avisemos cuando vuelva un producto, tu mail y qué producto esperás, sólo hasta
			que te mandamos el aviso o lo cancelás.
		</li>
	</ul>

	<h2 class="ts type-heading-20">Para qué los usamos</h2>
	<ul class="ts type-copy-16">
		<li>Para preparar, cobrar, facturar y entregar tus pedidos, y avisarte cómo van.</li>
		<li>Para que puedas entrar a tu cuenta y ver tus compras.</li>
		<li>No vendemos tus datos ni te mandamos publicidad sin que lo pidas.</li>
	</ul>

	<h2 class="ts type-heading-20">Con quién los compartimos</h2>
	<p class="ts type-copy-16">
		Sólo con quien hace falta para tu pedido: Mercado Pago para cobrarlo, el correo que lo lleva y
		el servicio que manda nuestros mails. Cada uno recibe lo justo para hacer su parte.
	</p>

	<h2 class="ts type-heading-20">Tus derechos</h2>
	<ul class="ts type-copy-16">
		<li>
			Podés pedirnos ver, corregir o borrar tus datos cuando quieras, gratis, respondiendo
			cualquiera de los mails que te mandamos (Ley 25.326 de Protección de los Datos Personales). Si
			tenés cuenta, podés borrarla vos.
		</li>
		<li>
			Guardamos los datos de las compras el tiempo que nos exige la ley para la facturación, aunque
			borres tu cuenta.
		</li>
		<li>
			La Agencia de Acceso a la Información Pública, como órgano de control de la Ley 25.326,
			atiende las denuncias y los reclamos de quienes consideren afectados sus derechos.
		</li>
	</ul>

	<h2 class="ts type-heading-20">Cookies</h2>
	<p class="ts type-copy-16">
		Usamos sólo las cookies que el sitio necesita para funcionar: las de tu sesión, si entraste a tu
		cuenta. El carrito queda guardado en tu navegador, y los favoritos también mientras no entres a
		tu cuenta: con la cuenta, los guardamos nosotros para que los veas en todos tus dispositivos y
		se borran si la das de baja. Si pedís un aviso de stock sin cuenta, tu navegador recuerda de qué
		producto. No usamos cookies de publicidad.
	</p>
	<p class="ts type-copy-16">
		Para saber cuántas visitas tiene la tienda y qué páginas se ven más usamos Vercel Web Analytics,
		que no usa cookies. No le mandamos tu nombre, tu mail ni los datos de tus pedidos.
	</p>
</TextoLegal>
