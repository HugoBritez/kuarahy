import { invalidateAll } from '$app/navigation';
import { onMount } from 'svelte';

interface InstallEvent extends Event {
	prompt(): Promise<unknown>;
}

export function crearPwa() {
	let aviso = $state<InstallEvent | null>(null);
	let instalada = $state(false);
	let sinConexion = $state(false);
	let instrucciones = $state(false);
	let actualizando = $state(false);

	async function actualizar() {
		if (actualizando || !navigator.onLine) return;
		actualizando = true;
		try {
			const response = await fetch('/', { method: 'HEAD', cache: 'no-store' });
			if (!response.ok) return;
			await invalidateAll();
			sinConexion = !navigator.onLine;
			if (!sinConexion) navigator.serviceWorker?.controller?.postMessage('actualizar-mapa');
		} catch {
			sinConexion = true;
		} finally {
			actualizando = false;
		}
	}

	onMount(() => {
		instalada = matchMedia('(display-mode: standalone)').matches ||
			Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
		sinConexion = !navigator.onLine || !!document.querySelector('meta[name="kuarahy-offline"]');
		const offline = () => { sinConexion = true; };
		const capturar = (event: Event) => {
			event.preventDefault();
			aviso = event as InstallEvent;
			instrucciones = false;
		};
		const confirmar = () => { instalada = true; aviso = null; };
		window.addEventListener('offline', offline);
		window.addEventListener('online', actualizar);
		window.addEventListener('beforeinstallprompt', capturar);
		window.addEventListener('appinstalled', confirmar);
		return () => {
			window.removeEventListener('offline', offline);
			window.removeEventListener('online', actualizar);
			window.removeEventListener('beforeinstallprompt', capturar);
			window.removeEventListener('appinstalled', confirmar);
		};
	});

	return {
		get instalada() { return instalada; },
		get instrucciones() { return instrucciones; },
		get sinConexion() { return sinConexion; },
		get actualizando() { return actualizando; },
		actualizar,
		async instalar() {
			if (!aviso) {
				instrucciones = !instrucciones;
				return;
			}
			const evento = aviso;
			aviso = null;
			try { await evento.prompt(); }
			catch { instrucciones = true; }
		}
	};
}
