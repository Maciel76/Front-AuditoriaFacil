<script setup>
import { ref, useId } from "vue";
import { usarMovimentoDecorativo } from "@/utils/movimentoDecorativo";

const props = defineProps({ codigo: { type: String, required: true } });
const cena = ref(null);
const id = useId();
const pingo = props.codigo === "mascote-pingo";
const tinta = (nome) => `url(#${id}-${nome})`;

usarMovimentoDecorativo(cena, (animar, stagger) => {
  const flutuar = { y: [0, -8], duration: 1450, alternate: true, ease: "inOutSine" };
  const piscar = { scaleY: [1, .08, 1, 1], duration: 240, loopDelay: 2500, ease: "inOutSine" };
  if (pingo) {
    return [
      animar(".personagem", flutuar),
      animar(".cauda", { rotate: [-9, 11], duration: 780, alternate: true, ease: "inOutSine" }),
      animar(".branquias", { rotate: [-5, 5], duration: 520, alternate: true, ease: "inOutSine" }),
      animar(".olhos", piscar),
      animar(".bolhinha", { y: [0, -23], opacity: [.9, 0], duration: 1600, delay: stagger(290), ease: "outSine" }),
    ];
  }
  return [
    animar(".personagem", { ...flutuar, x: [-4, 4], rotate: [-3, 3] }),
    animar(".olhos", piscar),
    animar(".gota", { y: [-3, 15], opacity: [1, .1], duration: 780, delay: stagger(190), ease: "inQuad" }),
    animar(".arco", { opacity: [.38, 1], y: [1, -2], duration: 1450, alternate: true, ease: "inOutSine" }),
  ];
});
</script>

<template>
  <svg ref="cena" class="mascote-anime" viewBox="0 0 144 112" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient :id="`${id}-corpo`" x2="0" y2="1">
        <template v-if="pingo"><stop stop-color="#fff0ed" /><stop offset="1" stop-color="#ff9ab6" /></template>
        <template v-else><stop stop-color="#fff" /><stop offset="1" stop-color="#c6dbff" /></template>
      </linearGradient>
      <linearGradient :id="`${id}-cauda`" x2="1" y2="1">
        <stop stop-color="#ff8eb3" /><stop offset="1" stop-color="#c16ee3" />
      </linearGradient>
    </defs>

    <template v-if="pingo">
      <ellipse cx="73" cy="99" rx="42" ry="5" fill="#693b84" opacity=".16" />
      <g fill="#b8fff8" stroke="#278da7" stroke-width="1.2">
        <circle class="bolhinha" cx="116" cy="37" r="4.1" />
        <circle class="bolhinha" cx="123" cy="24" r="2.9" />
        <circle class="bolhinha" cx="110" cy="17" r="2.5" />
      </g>
      <g class="personagem">
        <path class="cauda" d="M82 77c17-18 36-15 47-34 11 16 1 41-19 46-13 4-23 2-31-1Z" :fill="tinta('cauda')" stroke="#a83d82" stroke-width="2" />
        <path d="M44 89c-6 0-8 4-13 5-5 1-9-4-6-8l14-9m39 14c6 0 7 6 14 5 7-1 7-9-1-10l-8-4" fill="#f687ae" stroke="#a83d82" stroke-width="2" />
        <path d="M31 77c0-11 12-17 31-17 18 0 33 5 35 16 3 13-10 18-35 18-21 0-31-5-31-17Z" fill="#f7a1bf" stroke="#a83d82" stroke-width="2" />
        <g class="branquias" fill="none" stroke-linecap="round">
          <path d="M39 49Q27 32 20 29m16 24Q21 47 15 51m23 9Q22 63 18 69m70-20q9-13 18-19M88 53q15-6 21-3M87 60q13 2 19 8" stroke="#a83d82" stroke-width="9" />
          <path d="M39 49Q27 32 20 29m16 24Q21 47 15 51m23 9Q22 63 18 69m70-20q9-13 18-19M88 53q15-6 21-3M87 60q13 2 19 8" stroke="#ed6ca7" stroke-width="5.5" />
        </g>
        <path d="M32 56c0-17 11-25 31-25s31 9 31 25-16 23-31 23-31-6-31-23Z" :fill="tinta('corpo')" stroke="#a83d82" stroke-width="2" />
        <path d="M44 45q8-7 18-6" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3" />
        <g class="olhos" fill="#392445"><ellipse cx="49" cy="56" rx="3.8" ry="4.4" /><ellipse cx="77" cy="56" rx="3.8" ry="4.4" /></g>
        <path d="M58 64q5 6 10 0" fill="none" stroke="#392445" stroke-linecap="round" stroke-width="2" />
        <ellipse cx="42" cy="64" rx="5" ry="2.6" fill="#ed6ca7" />
        <ellipse cx="84" cy="64" rx="5" ry="2.6" fill="#ed6ca7" />
      </g>
    </template>

    <template v-else>
      <ellipse cx="72" cy="102" rx="37" ry="4" fill="#3c5d9b" opacity=".14" />
      <g class="personagem">
        <g class="arco" fill="none" stroke-width="4" stroke-linecap="round">
          <path d="M76 43a24 24 0 0 1 48 0" stroke="#fa798e" />
          <path d="M82 43a18 18 0 0 1 36 0" stroke="#ffba60" />
          <path d="M88 43a12 12 0 0 1 24 0" stroke="#63c5a8" />
        </g>
        <path d="M25 38l3-6 3 6 6 2-6 2-3 6-3-6-6-2zM121 58l2-4 2 4 4 1-4 2-2 4-2-4-4-2z" fill="#ffca70" stroke="#a76650" stroke-width="1" />
        <path d="M38 75a15 15 0 0 1-1-30c3-14 16-21 28-17 8 2 12 6 15 13 12-7 24-2 27 9a13 13 0 0 1-3 25Z" :fill="tinta('corpo')" stroke="#6383c2" stroke-width="2.5" />
        <path d="M43 45q8-13 21-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
        <g class="olhos" fill="#2b355a"><ellipse cx="57" cy="55" rx="3.5" ry="4.2" /><ellipse cx="82" cy="55" rx="3.5" ry="4.2" /></g>
        <path d="M65 62q4 6 9 0" fill="none" stroke="#2b355a" stroke-width="2" stroke-linecap="round" />
        <ellipse cx="48" cy="61" rx="5" ry="2.5" fill="#f1a1b6" />
        <ellipse cx="91" cy="61" rx="5" ry="2.5" fill="#f1a1b6" />
        <path v-for="[x,cor] in [[53,'#6ca6ee'],[70,'#ac89ef'],[88,'#60c7c4']]" :key="x" class="gota" :d="`M${x} 80q-8 9 0 10 8-1 0-10Z`" :fill="cor" />
      </g>
    </template>
  </svg>
</template>

<style scoped>
.mascote-anime { display: block; width: 100%; height: 100%; }
.personagem, .olhos, .cauda, .branquias { transform-box: fill-box; transform-origin: center; }
.cauda { transform-origin: left center; }
</style>
