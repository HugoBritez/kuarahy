export const MAX_ARCHIVOS = 5;
export const MAX_BYTES = 5 * 1024 * 1024;
export const TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export interface Archivo {
	id: string;
	nombre: string;
	bytes: number;
}
