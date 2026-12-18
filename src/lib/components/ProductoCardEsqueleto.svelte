<script lang="ts">
	// La forma de la tarjeta de producto mientras llega: el cuadro de la foto y las líneas de
	// marca, título, precio y transferencia, en el mismo marco. Es decorativo.
	import { Card, Skeleton } from '@taishods/ui';
</script>

<Card padding="xs" class="h-full" aria-hidden="true">
	<Skeleton variant="rect" class="aspect-square w-full" />
	<div class="ts flex flex-col gap-quarter p-half">
		<Skeleton class="w-1/3" />
		<Skeleton class="w-full" />
		<Skeleton class="w-3/4" />
		<Skeleton class="h-24 w-1/2" />
		<Skeleton class="w-2/3" />
	</div>
</Card>
