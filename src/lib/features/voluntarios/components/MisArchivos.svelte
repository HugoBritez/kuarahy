<script lang="ts">
	import { onMount } from 'svelte';
	import { Download, FileText, Trash2, Upload } from '@lucide/svelte';
	import { Button } from '#lib/ui/index.js';
	import { MAX_ARCHIVOS, MAX_BYTES, TIPOS, type Archivo } from '../archivos';

	const api = '/api/perfil/archivos';
	let lista = $state<Archivo[]>([]);
	let ocupado = $state(true);
	let error = $state('');
	let listo = $state(false);
	let entrada = $state<HTMLInputElement>();

	async function cargar() {
		ocupado = true;
		error = '';
		try {
			const res = await fetch(api, { cache: 'no-store' });
			if (!res.ok) throw new Error();
			lista = await res.json();
			listo = true;
		} catch {
			error = 'No se pudieron cargar tus archivos. Revisá tu conexión y tu sesión.';
		} finally { ocupado = false; }
	}
	onMount(() => { cargar(); });

	async function subir() {
		if (!entrada) return;
		const archivo = entrada.files?.[0];
		entrada.value = '';
		if (!archivo || ocupado) return;
		if (!TIPOS.includes(archivo.type)) { error = 'Elegí un PDF o una imagen JPG, PNG o WebP.'; return; }
		if (!archivo.size || archivo.size > MAX_BYTES) { error = 'El archivo está vacío o supera los 5 MB.'; return; }
		if (archivo.name.length > 120) { error = 'Acortá el nombre del archivo a 120 caracteres.'; return; }
		ocupado = true;
		error = '';
		try {
			const res = await fetch(api, {
				method: 'POST', body: archivo, headers: { 'x-nombre': encodeURIComponent(archivo.name) }
			});
			if (res.status === 409) { await cargar(); error = 'Ya tenés cinco archivos. Eliminá uno antes de subir otro.'; return; }
			if (res.status === 415) { error = 'El formato del archivo no coincide con su contenido.'; return; }
			if (!res.ok) throw new Error();
			lista = [...lista, await res.json()];
		} catch { error = 'No pudimos subir el archivo. Revisá tu conexión y tu sesión.'; }
		finally { ocupado = false; }
	}

	async function eliminar(archivo: Archivo) {
		if (ocupado || !confirm('¿Querés eliminar «' + archivo.nombre + '» de forma permanente?')) return;
		ocupado = true;
		error = '';
		try {
			const res = await fetch(api + '?id=' + archivo.id, { method: 'DELETE' });
			if (!res.ok) throw new Error();
			lista = lista.filter(a => a.id !== archivo.id);
		} catch { error = 'No pudimos eliminar el archivo. Volvé a intentar.'; }
		finally { ocupado = false; }
	}
</script>

<div class="grid gap-3" aria-busy={ocupado}>
	<p class="text-sm text-muted">Solo vos podés ver estos archivos. No se comparten con coordinación.</p>
	{#if listo}
		{#each lista as archivo (archivo.id)}
			<div class="flex min-w-0 items-center gap-2 border-b border-border py-1">
				<FileText class="size-5 shrink-0 text-[#4c6393]" />
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-medium" title={archivo.nombre}>{archivo.nombre}</p>
					<p class="text-xs text-muted">{Math.ceil(archivo.bytes / 1024)} KB</p>
				</div>
				<a class="grid size-11 place-items-center text-[#4c6393]" href={api + '?id=' + archivo.id} download={archivo.nombre} aria-label={'Descargar ' + archivo.nombre}><Download class="size-5" /></a>
				<button class="grid size-11 place-items-center text-danger" disabled={ocupado} onclick={() => eliminar(archivo)} aria-label={'Eliminar ' + archivo.nombre}><Trash2 class="size-5" /></button>
			</div>
		{:else}
			<p class="py-4 text-center text-sm">Todavía no subiste archivos.</p>
		{/each}
		<input hidden type="file" bind:this={entrada} accept={TIPOS.join(',')} onchange={subir} />
		<Button fullWidth size="lg" class="bg-[#4c6393] text-white hover:bg-[#3f5582]" disabled={ocupado || lista.length >= MAX_ARCHIVOS} onclick={() => entrada?.click()}>
			<Upload class="size-4" /> Subir archivo ({lista.length}/{MAX_ARCHIVOS})
		</Button>
		<p class="text-center text-xs text-muted">PDF, JPG, PNG o WebP · Hasta 5 MB por archivo</p>
	{:else if error}
		<Button variant="secondary" onclick={cargar}>Reintentar</Button>
	{:else}
		<p role="status">Cargando archivos…</p>
	{/if}
	{#if error}<p class="text-sm text-danger" role="alert">{error}</p>{/if}
</div>
