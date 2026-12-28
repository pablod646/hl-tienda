// «Reducir movimiento» del sistema: el brillo que sigue al mouse en las tarjetas (`glow` de la
// Card del DS) no lo respeta solo (PROBLEMAS-TAISHODS.md), así que se apaga desde acá.
import { MediaQuery } from 'svelte/reactivity';

export const movimientoReducido = new MediaQuery('(prefers-reduced-motion: reduce)', false);

// Hay mouse (o algo que puede pasar por encima sin tocar). En una pantalla táctil el ambilight y
// el brillo de las tarjetas se apagan con su prop: el DS los prende con `:hover`, que en el
// celular llega con el primer toque, y ese toque se lo quedaba el efecto en vez de abrir la
// ficha (había que tocar dos veces). En el servidor no se sabe: arranca apagado.
export const conMouse = new MediaQuery('(hover: hover)', false);
