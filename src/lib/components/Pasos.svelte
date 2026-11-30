<script lang="ts">
	// Los pasos de la compra. El DS no trae un indicador de pasos.
	import { Icon } from '@taishods/ui';

	let { pasos, actual }: { pasos: string[]; actual: number } = $props();
</script>

<ol class="hl-pasos" aria-label="Pasos de la compra">
	{#each pasos as paso, i (paso)}
		<li
			class:hecho={i < actual}
			class:actual={i === actual}
			aria-current={i === actual ? 'step' : undefined}
		>
			<span class="hl-numero">
				{#if i < actual}<Icon name="check" size={14} />{:else}{i + 1}{/if}
			</span>
			<span class="ts type-label-14">{paso}</span>
		</li>
	{/each}
</ol>

<style>
	.hl-pasos {
		display: flex;
		gap: var(--ts-space-half);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hl-pasos li {
		flex: 1;
		display: flex;
		align-items: center;
		gap: var(--ts-space-half);
		padding-top: var(--ts-space-half);
		border-top: 2px solid var(--color-gray-200);
		color: var(--color-gray-700);
		min-width: 0;
	}
	.hl-pasos li.hecho,
	.hl-pasos li.actual {
		border-top-color: var(--color-gray-1000);
		color: var(--color-gray-1000);
	}
	.hl-numero {
		display: grid;
		place-items: center;
		flex: none;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 1px solid currentColor;
		font-size: 12px;
		font-weight: 600;
	}
	.hl-pasos li.hecho .hl-numero,
	.hl-pasos li.actual .hl-numero {
		background: var(--color-gray-1000);
		color: var(--color-background-100);
		border-color: var(--color-gray-1000);
	}
	@media (max-width: 520px) {
		.hl-pasos li:not(.actual) span:last-child {
			display: none;
		}
		.hl-pasos li:not(.actual) {
			flex: none;
		}
	}
</style>
