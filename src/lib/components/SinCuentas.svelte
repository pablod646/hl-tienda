<script lang="ts">
	// Lo que se ve en las páginas de la cuenta cuando la tienda no ofrece cuentas (HL todavía no
	// tiene la migración, o no salen los mails): se puede comprar igual, como invitado.
	import { EmptyState } from '@taishods/ui';
</script>

<EmptyState
	icon="user"
	title="Por ahora no se pueden usar cuentas"
	description="Podés comprar igual, sin cuenta: te mandamos todo por mail."
>
	{#snippet actions()}<a class="ts type-label-14" href="/buscar">Ver el catálogo</a>{/snippet}
</EmptyState>
