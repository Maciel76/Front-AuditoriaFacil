<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = defineProps({
  titulo: { type: Object, default: null },
  compacto: Boolean,
});

const distintivo = ref(null);
const emVista = ref(false);
let observador;

function observar() {
  observador?.disconnect();
  emVista.value = false;
  if (!distintivo.value) return;
  observador = new IntersectionObserver(([entrada], alvo) => {
    if (!entrada.isIntersecting) return;
    emVista.value = true;
    alvo.disconnect();
  });
  observador.observe(distintivo.value);
}

onMounted(observar);
watch(() => props.titulo?.codigo, observar, { flush: "post" });
onBeforeUnmount(() => observador?.disconnect());
</script>

<template>
  <span
    v-if="titulo"
    ref="distintivo"
    class="titulo-conquista"
    :class="[titulo.codigo, { compacto, 'em-vista': emVista }]"
    :style="{ '--titulo-cor': titulo.cor, '--titulo-luz': titulo.luz, '--titulo-fundo': titulo.fundo }"
  >
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <g v-if="titulo.codigo === 'primeiro-passo'">
        <path d="M6 30h10v-6h9v-6h9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" opacity=".55" />
        <path class="passo" d="M12 24c-1-2 1-4 3-4h2l1 3c-1 2-4 3-6 1Z" fill="currentColor" />
        <path class="passo adiante" d="M21 18c-1-2 1-4 3-4h2l1 3c-1 2-4 3-6 1Z" fill="var(--titulo-luz)" />
        <circle cx="32" cy="11" r="2" fill="var(--titulo-luz)" />
      </g>

      <g v-else-if="titulo.codigo === 'explorador'">
        <circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" opacity=".45" />
        <path d="M20 3v5m0 24v5M3 20h5m24 0h5" stroke="currentColor" stroke-linecap="round" />
        <g class="agulha">
          <path d="m26 10-3 13-9 7 3-13Z" fill="currentColor" />
          <path d="m26 10-3 13-6-6Z" fill="var(--titulo-luz)" />
          <circle cx="20" cy="20" r="1.4" fill="var(--titulo-fundo)" />
        </g>
      </g>

      <g v-else-if="titulo.codigo === 'olhar-lince'">
        <path d="M5 11V7h6m18 0h6v4M5 29v4h6m18 0h6v-4" fill="none" stroke="currentColor" opacity=".52" />
        <g class="olho">
          <path d="M4 20q16-17 32 0Q20 37 4 20Z" fill="currentColor" />
          <circle cx="20" cy="20" r="7" fill="var(--titulo-fundo)" />
          <path d="M20 15q5 5 0 10-5-5 0-10Z" fill="var(--titulo-luz)" />
        </g>
      </g>

      <g v-else-if="titulo.codigo === 'guardiao-etiquetas'">
        <path d="m20 4 13 6v10q-1 11-13 16Q8 31 7 20V10Z" fill="none" stroke="currentColor" stroke-width="1.7" />
        <g class="etiqueta">
          <path d="M19 12h9v9l-9 9-9-9Z" fill="currentColor" />
          <circle cx="24" cy="16" r="1.7" fill="var(--titulo-fundo)" />
          <path d="m15 22 5-5m-3 7 5-5" stroke="var(--titulo-fundo)" />
        </g>
      </g>

      <g v-else-if="titulo.codigo === 'radar-estoque'">
        <circle cx="20" cy="20" r="15" fill="none" stroke="currentColor" />
        <circle cx="20" cy="20" r="9" fill="none" stroke="currentColor" opacity=".45" />
        <path d="M20 5v30M5 20h30" stroke="currentColor" opacity=".45" />
        <path class="varredura" d="M20 20V5a15 15 0 0 1 13 7Z" fill="currentColor" opacity=".76" />
        <circle cx="25" cy="15" r="2" fill="var(--titulo-luz)" />
        <circle cx="13" cy="24" r="1.5" fill="var(--titulo-luz)" />
      </g>

      <g v-else-if="titulo.codigo === 'mestre-verificacao'">
        <path d="m20 3 4.4 4.2 6.1.2 1.4 6 4.1 4.5-2.2 5.8.8 6.1-5.5 2.7-3.2 5.2-5.9-1.5-5.9 1.5-3.2-5.2-5.5-2.7.8-6.1L4 17.9l4.1-4.5 1.4-6 6.1-.2Z" fill="currentColor" />
        <circle cx="20" cy="20" r="11.5" fill="var(--titulo-fundo)" />
        <path class="visto" d="m14 20 4 4 8-9" fill="none" stroke="var(--titulo-luz)" pathLength="1" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7" />
      </g>

      <g v-else-if="titulo.codigo === 'sentinela-rede'">
        <path d="m20 4 13 7v16l-13 9-13-9V11Z" fill="none" stroke="currentColor" opacity=".5" />
        <path d="m20 11 9 14H11Z" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle class="no-rede" cx="20" cy="11" r="3.3" fill="var(--titulo-luz)" />
        <circle class="no-rede lateral" cx="11" cy="25" r="3.3" fill="var(--titulo-luz)" />
        <circle class="no-rede ponta" cx="29" cy="25" r="3.3" fill="var(--titulo-luz)" />
        <path d="m20 19 2 2-2 2-2-2Z" fill="currentColor" />
      </g>

      <g v-else-if="titulo.codigo === 'cartografo'">
        <path d="m5 9 10-4 10 4 10-4v25l-10 4-10-4-10 4Z" fill="currentColor" opacity=".32" />
        <path d="m5 9 10-4 10 4 10-4v25l-10 4-10-4-10 4Zm10-4v25m10-21v25" fill="none" stroke="currentColor" opacity=".75" />
        <path class="rota" d="M9 26q6-12 11-3t10-10" fill="none" stroke="var(--titulo-luz)" stroke-width="2.2" stroke-linecap="round" pathLength="1" />
        <path d="m30 8 3 4-3 4-3-4Z" fill="var(--titulo-luz)" />
      </g>

      <g v-else-if="titulo.codigo === 'estrategista'">
        <path d="m20 21 16 8-16 8-16-8Z" fill="currentColor" opacity=".35" />
        <path d="m12 25 16 8m0-8-16 8M4 29l16 8 16-8" fill="none" stroke="currentColor" opacity=".65" />
        <g class="cavalo">
          <path d="m14 30 2-8-5 2-1-5 6-8 1-6 5 5 3-2 3 8q1 6-4 11l3 3Z" fill="currentColor" stroke="var(--titulo-luz)" stroke-width="1.1" stroke-linejoin="round" />
          <circle cx="17" cy="16" r="1.2" fill="var(--titulo-fundo)" />
        </g>
      </g>

      <g v-else-if="titulo.codigo === 'farol'">
        <circle cx="20" cy="20" r="17" fill="currentColor" opacity=".19" />
        <path class="feixe" d="m20 14 17-7v14Z" fill="var(--titulo-luz)" opacity=".75" />
        <path d="m16 15 8 0 3 16H13Z" fill="currentColor" />
        <path d="M15 11h10v6H15Zm-3 20h16v3H12Z" fill="var(--titulo-luz)" />
        <path d="m20 7 7 5H13Zm-6 16h12v3H14Z" fill="var(--titulo-fundo)" />
        <path d="M5 34q4-3 8 0t7 0 7 0 8 0" fill="none" stroke="currentColor" opacity=".7" />
      </g>

      <g v-else-if="titulo.codigo === 'lenda'">
        <path d="m20 7 3.3 7.5 8 .6-6 5.4 1.8 8-7.1-4.2-7.1 4.2 1.8-8-6-5.4 8-.6Z" fill="var(--titulo-luz)" />
        <path class="louro esquerdo" d="M16 35q-8-1-11-7 5 0 7 3-7-6-7-12 5 2 6 7 1-3-1-7 6 3 5 11Z" fill="currentColor" />
        <path class="louro direito" d="M24 35q8-1 11-7-5 0-7 3 7-6 7-12-5 2-6 7-1-3 1-7-6 3-5 11Z" fill="currentColor" />
      </g>

      <g v-else-if="titulo.codigo === 'legado-mil'">
        <g class="astros">
          <ellipse cx="20" cy="20" rx="17" ry="11" fill="none" stroke="currentColor" opacity=".62" transform="rotate(-40 20 20)" />
          <circle cx="29" cy="7" r="2.3" fill="var(--titulo-luz)" />
          <circle cx="9" cy="30" r="2" fill="currentColor" />
          <path d="m30 28 2 2-2 2-2-2Zm-20-20 2 2-2 2-2-2Z" fill="var(--titulo-luz)" />
        </g>
        <path d="m10 16 5 4 5-9 5 9 5-4-3 13H13Z" fill="currentColor" stroke="var(--titulo-fundo)" stroke-width="1.3" stroke-linejoin="round" />
        <path d="m20 19 3 4-3 4-3-4Z" fill="var(--titulo-luz)" />
      </g>
    </svg>
    <span>{{ titulo.nome }}</span>
  </span>
</template>

<style scoped>
.titulo-conquista {
  display: inline-flex;
  align-items: center;
  gap: .45em;
  max-width: 100%;
  padding: .14em .75em .14em .24em;
  border: 1px solid color-mix(in srgb, var(--titulo-cor) 70%, var(--titulo-fundo));
  border-radius: 8px;
  background: var(--titulo-fundo);
  color: var(--titulo-luz);
  font-size: .8rem;
  font-weight: 750;
  line-height: 1.2;
  vertical-align: middle;
  text-align: left;
  text-wrap: balance;
}
.titulo-conquista > span { overflow-wrap: anywhere; }
.titulo-conquista svg { flex: none; width: 2.35em; height: 2.35em; color: var(--titulo-cor); }
.titulo-conquista.compacto { font-size: .7rem; border-radius: 6px; }
.titulo-conquista.compacto svg { width: 1.85em; height: 1.85em; }
.primeiro-passo { border-style: dashed; }
.olhar-lince { border-radius: 15px 5px 15px 5px; }
.guardiao-etiquetas { border-radius: 5px 13px 13px 5px; }
.radar-estoque { border-radius: 50px; }
.mestre-verificacao, .lenda, .legado-mil {
  background: linear-gradient(110deg, var(--titulo-fundo), color-mix(in srgb, var(--titulo-fundo) 80%, var(--titulo-cor)));
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--titulo-cor) 18%, transparent);
}
.sentinela-rede { border-radius: 3px 11px; }
.cartografo { border-inline-width: 3px; }
.estrategista { border-bottom-width: 3px; }
.farol { border-inline-end-width: 4px; }
.lenda { border-radius: 4px 18px 4px 18px; }
.legado-mil { border: 3px double var(--titulo-cor); border-radius: 20px; }
.agulha, .olho, .etiqueta, .varredura, .no-rede, .cavalo, .feixe, .louro, .astros { transform-origin: 20px 20px; }
.no-rede { transform-box: fill-box; transform-origin: center; }
.feixe { transform-origin: 20px 14px; }
.louro.esquerdo { transform-origin: 16px 35px; }
.louro.direito { transform-origin: 24px 35px; }
.em-vista .passo { animation: pisada .65s ease-out both; }
.em-vista .passo.adiante { animation-delay: .24s; }
.em-vista .agulha { animation: bussola 1.25s cubic-bezier(.18,.85,.35,1.2) both; }
.em-vista .olho { animation: foco-lince 1s ease-out both; }
.em-vista .etiqueta { animation: encaixe .9s cubic-bezier(.24,.8,.35,1.2) both; }
.em-vista .varredura { animation: escanear 1.65s linear both; }
.em-vista .visto { stroke-dasharray: 1; animation: confirmar .8s ease-in-out .13s both; }
.em-vista .no-rede { animation: conectar .68s ease-out both; }
.em-vista .no-rede.lateral { animation-delay: .17s; }
.em-vista .no-rede.ponta { animation-delay: .34s; }
.em-vista .rota { stroke-dasharray: 1; animation: tracar-rota 1.15s cubic-bezier(.3,.15,.27,1) both; }
.em-vista .cavalo { animation: jogada 1.12s cubic-bezier(.28,.55,.27,1) both; }
.em-vista .feixe { animation: iluminar 1.6s ease-in-out both; }
.em-vista .louro.esquerdo { animation: abrir-louro .94s ease-out both; --giro-louro: -50deg; }
.em-vista .louro.direito { animation: abrir-louro .94s ease-out .11s both; --giro-louro: 50deg; }
.em-vista .astros { animation: orbitar 1.75s cubic-bezier(.15,.85,.3,1) both; }

@keyframes pisada { from { opacity: 0; transform: translate(-3px, 5px); } 65% { opacity: 1; transform: translate(0, -1px); } to { transform: translate(0); } }
@keyframes bussola { 0% { transform: rotate(-250deg); } 75% { transform: rotate(18deg); } 100% { transform: rotate(0); } }
@keyframes foco-lince { 0%, 28% { transform: scaleY(.1); } 67% { transform: scaleY(1.08); } to { transform: scaleY(1); } }
@keyframes encaixe { from { transform: translate(8px, -10px) rotate(-35deg); opacity: 0; } to { transform: translate(0) rotate(0); opacity: 1; } }
@keyframes escanear { from { transform: rotate(-360deg); } to { transform: rotate(0); } }
@keyframes confirmar { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes conectar { 0% { transform: scale(.2); } 60% { transform: scale(1.55); } 100% { transform: scale(1); } }
@keyframes tracar-rota { 0% { stroke-dashoffset: 1; opacity: .25; } 100% { stroke-dashoffset: 0; opacity: 1; } }
@keyframes jogada { 0% { transform: translate(-9px, 3px); } 45% { transform: translate(-3px, -9px) rotate(-12deg); } 75% { transform: translate(2px, 0) rotate(6deg); } 100% { transform: translate(0) rotate(0); } }
@keyframes iluminar { 0% { transform: rotate(-72deg) scaleX(.22); opacity: 0; } 65% { transform: rotate(12deg) scaleX(1); opacity: .9; } 100% { transform: rotate(0) scaleX(1); opacity: .75; } }
@keyframes abrir-louro { from { transform: rotate(var(--giro-louro)) scale(.6); opacity: .25; } to { transform: rotate(0) scale(1); opacity: 1; } }
@keyframes orbitar { 0% { transform: rotate(150deg) scale(.5); opacity: .15; } 65% { opacity: 1; } 100% { transform: rotate(0) scale(1); } }

@media (prefers-reduced-motion: reduce) {
  .titulo-conquista svg * { animation: none !important; }
}
</style>
