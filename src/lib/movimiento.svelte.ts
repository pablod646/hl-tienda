// «Reducir movimiento» del sistema: el brillo que sigue al mouse en las tarjetas (`glow` de la
// Card del DS) no lo respeta solo (PROBLEMAS-TAISHODS.md), así que se apaga desde acá.
import { MediaQuery } from 'svelte/reactivity';

export const movimientoReducido = new MediaQuery('(prefers-reduced-motion: reduce)', false);
