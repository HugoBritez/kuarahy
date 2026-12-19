import { coordenadasEnParaguay } from '#lib/shared/coordenadas.js';

export interface Centro {
	lat: number | null;
	lng: number | null;
}

export function hoyEnParaguay() {
	return new Intl.DateTimeFormat('sv-SE', {
		timeZone: 'America/Asuncion', year: 'numeric', month: '2-digit', day: '2-digit'
	}).format(new Date());
}

export function leerConductor(form: FormData, hoy = hoyEnParaguay()) {
	const campo = (k: string) => String(form.get(k) ?? '').trim();
	const conductor = campo('conductor');
	const licencia = campo('licencia').toUpperCase();
	const chapa = campo('chapa').toUpperCase().replace(/[ -]/g, '');
	const vencimientoLicencia = campo('vencimientoLicencia');
	const fecha = new Date(vencimientoLicencia + 'T00:00:00Z');
	if (conductor.length < 2 || conductor.length > 100) return { error: 'Completá el nombre del conductor.' };
	if (!/^[A-Z0-9][A-Z0-9 ./-]{1,39}$/.test(licencia)) return { error: 'Revisá el número de licencia.' };
	if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimientoLicencia) || !Number.isFinite(+fecha) ||
		fecha.toISOString().slice(0, 10) !== vencimientoLicencia || vencimientoLicencia < hoy)
		return { error: 'La licencia debe estar vigente. Revisá el vencimiento.' };
	if (campo('licenciaDeclarada') !== 'on') return { error: 'Confirmá que el conductor está habilitado.' };
	if (!/^[A-Z0-9]{3,12}$/.test(chapa)) return { error: 'Revisá la chapa del vehículo.' };
	return { datos: { conductor, licencia, vencimientoLicencia, licenciaDeclarada: true, chapa } };
}

export function leerTransporte(form: FormData, zona: Centro, hoy = hoyEnParaguay()) {
	const conductor = leerConductor(form, hoy);
	if (!conductor.datos) return { error: conductor.error };
	const campo = (k: string) => String(form.get(k) ?? '').trim();
	const radioKm = Number(campo('radioKm').replace(',', '.'));
	const origenRadio = campo('origenRadio');
	if (!/^\d+(?:[.,]\d{1,2})?$/.test(campo('radioKm')) || !Number.isFinite(radioKm) || radioKm <= 0 || radioKm > 1000)
		return { error: 'Ingresá un radio mayor que cero y de hasta 1.000 km.' };
	if (origenRadio !== 'zona' && origenRadio !== 'punto') return { error: 'Elegí desde dónde se mide el radio.' };
	const radioLat = origenRadio === 'zona' ? zona.lat : Number(campo('radioLat'));
	const radioLng = origenRadio === 'zona' ? zona.lng : Number(campo('radioLng'));
	if (radioLat == null || radioLng == null || !coordenadasEnParaguay(radioLat, radioLng))
		return { error: 'Marcá un punto de partida en Paraguay.' };
	return { datos: { ...conductor.datos, radioKm,
		origenRadio: origenRadio as 'zona' | 'punto', radioLat, radioLng } };
}
