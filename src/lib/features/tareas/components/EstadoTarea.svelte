<script lang="ts">
	import { FASES, type Fase } from '../tareas';
	let { fase }: { fase: Fase } = $props();
</script>

<span class="fase" data-f={fase}>{FASES[fase]}</span>

<style>
	.fase{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:650;color:#4c6393}
	.fase::before{content:'';width:8px;height:8px;border-radius:50%;background:currentColor}
	.fase[data-f='pendiente']{color:#62718a}
	.fase[data-f='en_curso']{color:#a2620a}
	.fase[data-f='para_verificar']{color:#1d6b4a}
	.fase[data-f='cancelada']{color:#8a96a8}
</style>
