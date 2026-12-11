<script setup>
import { ref, useId } from "vue";
import { usarMovimentoDecorativo } from "@/utils/movimentoDecorativo";

const props = defineProps({ codigo: { type: String, required: true } });
const cena = ref(null);
const id = useId();
const tinta = (nome) => `url(#${id}-${nome})`;
const vagalumes = [
  [24, 114], [52, 79], [85, 142], [112, 101], [136, 128], [162, 62],
  [194, 116], [214, 85], [235, 147], [268, 74], [289, 119], [326, 91],
  [343, 141], [313, 54], [75, 51], [175, 152],
];
const bolhas = [[41, 138], [77, 177], [134, 100], [187, 157], [235, 126], [287, 160], [318, 104], [347, 163]];
const estrelas = [[16, 32], [41, 49], [66, 14], [92, 62], [119, 36], [147, 14], [171, 53], [203, 30], [227, 57], [248, 18], [332, 34], [349, 67]];

usarMovimentoDecorativo(cena, (animar, stagger) => {
  if (props.codigo === "fundo-vagalumes") {
    return [
      animar(".vagalume", { x: [-5, 9], y: [3, -12], opacity: [.35, 1], delay: stagger(155), duration: 2700, alternate: true, ease: "inOutSine" }),
      animar(".ramagem", { rotate: [-2, 3], duration: 4200, alternate: true, ease: "inOutSine" }),
    ];
  }
  if (props.codigo === "fundo-mare-bioluminescente") {
    return [
      animar(".agua-viva", { y: [2, -13], rotate: [-4, 4], delay: stagger(510), duration: 3300, alternate: true, ease: "inOutSine" }),
      animar(".tentaculos", { skewX: [-9, 9], duration: 1500, alternate: true, ease: "inOutSine" }),
      animar(".bolha", { y: [20, -85], x: [0, 11], opacity: [.8, 0], delay: stagger(390), duration: 4700, ease: "outSine" }),
      animar(".raios", { x: [-13, 13], opacity: [.4, .85], duration: 4900, alternate: true, ease: "inOutSine" }),
    ];
  }
  return [
    animar(".trem", { x: [305, -225], duration: 10600, ease: "linear" }),
    animar(".fumaca", { x: [1, 24], y: [0, -18], scale: [.55, 1.4], opacity: [.65, 0], delay: stagger(290), duration: 1400, ease: "outSine" }),
    animar(".estrela", { opacity: [.25, .9], delay: stagger(230), duration: 1750, alternate: true, ease: "inOutSine" }),
  ];
});
</script>

<template>
  <div ref="cena" class="fundo-animado fundo-anime" aria-hidden="true">
    <svg viewBox="0 0 360 180" :preserveAspectRatio="codigo === 'fundo-trem-lua' ? 'xMidYMax slice' : 'xMidYMid slice'" focusable="false">
      <defs>
        <linearGradient :id="`${id}-ceu`" x2="0" y2="1">
          <template v-if="codigo === 'fundo-vagalumes'">
            <stop stop-color="#071c21" /><stop offset="1" stop-color="#185245" />
          </template>
          <template v-else-if="codigo === 'fundo-mare-bioluminescente'">
            <stop stop-color="#165486" /><stop offset="1" stop-color="#100f38" />
          </template>
          <template v-else>
            <stop stop-color="#111437" /><stop offset="1" stop-color="#624075" />
          </template>
        </linearGradient>
        <radialGradient :id="`${id}-halo`">
          <stop stop-color="#fff8b2" /><stop offset=".25" stop-color="#e3ff78" stop-opacity=".65" />
          <stop offset="1" stop-color="#b7ff57" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${id}-medusa`" x2="0" y2="1">
          <stop stop-color="#e5f5ff" /><stop offset=".55" stop-color="#8ee1ff" />
          <stop offset="1" stop-color="#a882fa" />
        </linearGradient>
        <radialGradient :id="`${id}-lua`" cx=".34" cy=".3" r=".7">
          <stop stop-color="#fffee4" /><stop offset="1" stop-color="#ffc992" />
        </radialGradient>
      </defs>

      <path d="M0 0h360v180H0z" :fill="tinta('ceu')" />

      <template v-if="codigo === 'fundo-vagalumes'">
        <circle cx="259" cy="37" r="25" fill="#b9f8af" opacity=".18" />
        <path d="M0 100Q60 64 112 113T218 109T360 92V180H0Z" fill="#308378" opacity=".48" />
        <path d="M0 136Q80 91 146 147T270 127Q322 97 360 116V180H0Z" fill="#124d41" />
        <path d="M0 151Q61 133 115 160T234 157T360 146V180H0Z" fill="#082f30" />
        <g class="ramagem" fill="#092a2c">
          <path d="M0 0h68C55 15 43 22 25 23 37 36 38 50 34 66 21 61 13 52 11 43L0 78Z" />
          <path d="M360 0h-70c15 19 30 25 48 21-9 14-8 29-3 40 10-4 19-14 25-22Z" />
          <path d="M0 180v-42q18 6 26 28-3-28 6-36 14 12 12 39 10-24 26-24-3 16-16 35zm360 0h-65q-13-14-11-27 19 2 29 20-2-29 10-40 12 12 10 35 10-23 27-27z" />
        </g>
        <g v-for="([x,y]) in vagalumes" :key="x + ',' + y" :transform="`translate(${x} ${y})`">
          <g class="vagalume">
            <circle r="10" :fill="tinta('halo')" /><circle r="1.7" fill="#fffbc1" />
          </g>
        </g>
      </template>

      <template v-else-if="codigo === 'fundo-mare-bioluminescente'">
        <path class="raios" d="M32 0h21l85 138zm94 0h36l57 143zm97 0h27l-2 162zm87 0h32l-71 147z" fill="#8ee9ff" opacity=".45" />
        <path d="M0 159c38-16 68 13 109 8s49-16 84-9 82 15 109-4 44-9 58-14v40H0Z" fill="#17224d" />
        <path d="M0 173q82-11 137 4t117-5q60-23 106-14v22H0Z" fill="#111a3a" />
        <g v-for="([x,y,escala]) in [[71,58,.68],[177,78,.96],[276,47,.71]]" :key="x" :transform="`translate(${x} ${y}) scale(${escala})`">
          <g class="agua-viva">
            <circle cy="9" r="39" fill="#a2c9ff" opacity=".09" />
            <g class="tentaculos" fill="none" stroke-linecap="round" stroke-width="2">
              <path d="M-16 11q-10 14 1 25t-4 22M-2 12q-8 15 2 24t-1 26M13 11q-6 9 2 20t2 23" stroke="#b6a4ff" />
              <path d="M-9 12q3 8 1 16m15-16q8 10 2 24m14-25q-4 9 2 18" stroke="#79e4f5" />
            </g>
            <path d="M-28 8q3-28 27-28T28 8Q23 19 0 17T-28 8Z" :fill="tinta('medusa')" />
            <path d="M-18 0q7-12 18-11" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8" />
            <path d="M-27 8q26 10 54 0" fill="none" stroke="#deedff" stroke-width="2" />
          </g>
        </g>
        <g v-for="([x,y], indice) in bolhas" :key="x" :transform="`translate(${x} ${y})`">
          <circle class="bolha" :r="2 + indice % 4" fill="none" stroke="#a8e8ff" opacity=".55" />
        </g>
      </template>

      <template v-else>
        <circle cx="292" cy="43" r="36" fill="#ffd9a6" opacity=".16" />
        <circle cx="292" cy="43" r="26" :fill="tinta('lua')" />
        <path d="M303 31a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-20 16a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fill="#df8e8a" opacity=".24" />
        <circle v-for="([x,y], indice) in estrelas" :key="x" class="estrela" :cx="x" :cy="y" :r="indice % 4 === 0 ? 1.9 : 1.1" fill="#fff2d2" opacity=".75" />
        <path d="M0 105 45 63l43 42 43-33 39 29 64-44 65 57 36-33 25 25v74H0Z" fill="#65517e" />
        <path d="M0 133Q46 94 88 125t88 3q58-32 106-3t78-8v63H0Z" fill="#372b58" />
        <path d="M0 151q93-14 169 0t191-5v34H0Z" fill="#231d42" />
        <path d="M0 157h360M0 165h360" stroke="#b88eb1" stroke-width="2" />
        <path d="M0 162h360" stroke="#e5b9bf" stroke-width="6" stroke-dasharray="2 11" opacity=".4" />
        <g transform="translate(117 154)">
          <g class="trem">
            <path d="M-27-21-49-32v15l22 1z" fill="#ffd58f" opacity=".24" />
            <circle class="fumaca" cx="-12" cy="-34" r="5" fill="#dbc4e6" opacity=".55" />
            <circle class="fumaca" cx="-6" cy="-38" r="6" fill="#dbc4e6" opacity=".45" />
            <circle class="fumaca" cx="4" cy="-41" r="5" fill="#dbc4e6" opacity=".35" />
            <path d="M-30-7h134M-12-25v-9" stroke="#ffc084" stroke-width="3" />
            <path d="M-31-7v-12h10v-7H1v-11h19v30Zm57 0v-21h34v21Zm40 0v-21h34v21Z" fill="#c65b78" stroke="#f78990" stroke-width="1.4" />
            <path d="M7-32h8v8H7zM31-23h8v8h-8zm15 0h8v8h-8zm25 0h8v8h-8zm15 0h8v8h-8z" fill="#ffe9a7" />
            <path d="M-30-16h6" stroke="#fff2be" stroke-width="3" stroke-linecap="round" />
            <circle v-for="x in [-21,10,32,53,73,93]" :key="x" :cx="x" cy="-3" r="4" fill="#231d42" stroke="#eb9eaa" />
          </g>
        </g>
      </template>
    </svg>
  </div>
</template>

<style scoped>
.fundo-anime { opacity: .34; }
.fundo-anime svg { display: block; width: 100%; height: 100%; }
.loja-previa .fundo-anime { opacity: 1; }
.ramagem, .agua-viva, .tentaculos, .fumaca { transform-box: fill-box; transform-origin: center; }
.ramagem { transform-origin: center bottom; }
</style>
