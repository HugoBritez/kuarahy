/** Envíos del navegador. Un corte de conexión no borra lo que la persona escribió. */
export type Respuesta = { ok: true; id?: string; repetido?: boolean; agregadas?: number } | { ok: false; error: string; status?: number; red?: boolean };

export const SIN_CONEXION = 'No hay conexión. Lo que escribiste quedó guardado: volvé a intentar cuando tengas señal.';

export async function enviar(url: string, datos: Record<string, string | string[] | number | null | undefined>): Promise<Respuesta> {
	const body = new FormData();
	for (const [k, v] of Object.entries(datos)) {
		if (v == null) continue;
		for (const x of [v].flat()) body.append(k, String(x));
	}
	let res: Response;
	try {
		res = await fetch(url, { method: 'POST', body });
	} catch {
		return { ok: false, error: SIN_CONEXION, red: true };
	}
	const json = await res.json().catch(() => null);
	if (res.ok) return { ok: true, ...(json ?? {}) };
	return { ok: false, status: res.status, error: json?.error ?? json?.message ?? (res.status === 403 ? 'Tu rol no permite hacer esto en esta zona.' : 'No se pudo guardar. Volvé a intentar.') };
}
