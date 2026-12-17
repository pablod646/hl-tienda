declare global {
	namespace App {
		interface Locals {
			/** El catálogo no se pudo leer (lo pone el layout raíz; ver `hooks.server.ts`). */
			catalogoCaido?: boolean;
		}
	}
}
export {};
