<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import DispositivoIlustracao from "@/components/DispositivoIlustracao.vue";
import { animate, createScope, stagger } from "@/vendor/animejs/anime.esm.min.js";

const props = defineProps({
  item: { type: Object, required: true },
  salvando: Boolean,
  editavel: { type: Boolean, default: true },
  autoatendimento: Boolean,
  retiradaBloqueada: Boolean,
});
const emit = defineEmits(["alternar", "aviso", "base", "movimentar"]);
const root = ref(null);
const labels = { LIVRE: "Disponível", EM_USO: "Em uso", AVISO: "Aviso", SEM_BASE: "Fora base" };
const menuId = useId();
const menuAberto = ref(false);
const gatilho = ref(null);
const nomeColetor = computed(() => `Coletor ${String(props.item.base).padStart(2, "0")}`);
const semColetor = computed(() => props.item.status === "SEM_BASE" ||
  (props.item.status === "AVISO" && props.item.statusAnteriorAviso === "SEM_BASE"));
const podeAlternar = computed(() => props.editavel && props.item.status !== "SEM_BASE");
const acaoPortal = computed(() => {
  if (!props.autoatendimento) return "";
  if (props.item.comigo) return "Devolver";
  return props.item.status === "LIVRE" ? "Retirar" : "";
});
const proximos = { LIVRE: "Em uso", EM_USO: "Disponível" };
let scope, observer, media;
let loops = [];
let visible = false;

function alternarMenu() {
  menuAberto.value = !menuAberto.value;
  if (menuAberto.value) gatilho.value?.focus();
}

function fecharAoSair(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) menuAberto.value = false;
}

function fecharMenu() {
  menuAberto.value = false;
  gatilho.value?.focus();
}

function escolherAcao(acao) {
  fecharMenu();
  emit(acao, props.item);
}

function playback() {
  loops.forEach((loop) => visible && !document.hidden ? loop.resume() : loop.pause());
}

function motion(changed = false) {
  scope?.revert();
  loops = [];
  if (!root.value || media?.matches) return;
  scope = createScope({ root: root.value });
  scope.add(() => {
    if (changed) {
      animate(root.value, { scale: [0.96, 1], duration: 450, ease: "out(3)" });
      animate(".device-handset", { y: [-12, 0], duration: 650, ease: "outElastic(1, .6)" });
    }
    if (props.item.status === "EM_USO") {
      // Staggered wave, adapted from the reference repository's grid examples.
      loops.push(animate(".device-wave i", {
        scaleY: (_, index) => [0.25 + (index % 3) * 0.1, 0.6 + (index % 4) * 0.13],
        duration: 700, delay: stagger(75), alternate: true, loop: true,
        ease: "inOutSine", autoplay: false, frameRate: 30,
      }));
    }
    if (props.item.status !== "LIVRE") {
      loops.push(animate(".device-aura", {
        opacity: [0.18, 0.48], duration: 2100, alternate: true,
        loop: true, ease: "inOutSine", autoplay: false, frameRate: 30,
      }));
      playback();
    }
  });
}

watch(() => props.item.status, () => motion(true), { flush: "post" });
onMounted(() => {
  media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", motionPreference);
  observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; playback(); });
  observer.observe(root.value);
  document.addEventListener("visibilitychange", playback);
  motion();
});
function motionPreference() { motion(); }
onBeforeUnmount(() => {
  scope?.revert();
  observer?.disconnect();
  media?.removeEventListener("change", motionPreference);
  document.removeEventListener("visibilitychange", playback);
});
</script>

<template>
  <article ref="root" class="device-card" :class="`is-${item.status.toLowerCase()}`" :aria-busy="salvando">
    <button v-if="!autoatendimento" type="button" class="device-card-toggle"
      :aria-label="`${nomeColetor}, ${labels[item.status]}${item.status === 'AVISO' ? '. Ver aviso' : podeAlternar ? '. Clique para marcar como ' + proximos[item.status] : ''}`"
      :aria-disabled="!podeAlternar && item.status !== 'AVISO'"
      @click="item.status === 'AVISO' ? $emit('aviso', item) : podeAlternar && $emit('alternar', item)"></button>
    <div class="device-card-top">
      <span>{{ nomeColetor }}</span>
      <div v-if="!autoatendimento" class="device-card-actions" @focusout="fecharAoSair" @keydown.esc.stop.prevent="fecharMenu">
        <button ref="gatilho" type="button" class="device-add-alert" :class="{ active: item.status === 'AVISO' }"
          :disabled="salvando || (!editavel && item.status !== 'AVISO')"
          :aria-label="`Opções do ${nomeColetor}`" :aria-expanded="menuAberto" :aria-controls="menuId"
          title="Opções do coletor" @click="alternarMenu">
          <fa :icon="salvando ? 'spinner' : 'plus'" :spin="salvando" />
        </button>
        <div v-show="menuAberto" :id="menuId" class="device-action-menu">
          <button type="button" @click="escolherAcao('aviso')">
            <fa icon="triangle-exclamation" aria-hidden="true" /> Aviso
          </button>
          <button v-if="editavel" type="button" :disabled="item.status === 'AVISO'"
            :title="item.status === 'AVISO' ? 'Remova o aviso antes de mudar a base' : semColetor ? 'Retornar à base' : 'Marcar como fora da base'"
            @click="escolherAcao('base')">
            <fa icon="boxes-stacked" aria-hidden="true" /> {{ semColetor ? 'Voltar à base' : 'Base' }}
          </button>
        </div>
      </div>
    </div>
    <DispositivoIlustracao :status="item.status" :vazio="semColetor" />
    <strong class="device-state">{{ autoatendimento && item.comigo && item.status !== 'AVISO' ? 'Com você' : labels[item.status] }}</strong>
    <button v-if="acaoPortal" type="button" class="device-portal-action"
      :disabled="salvando || (!item.comigo && retiradaBloqueada)"
      :aria-label="`${acaoPortal} ${nomeColetor}`" @click="emit('movimentar', item)">
      {{ acaoPortal }}
    </button>
    <span v-if="item.responsavelAcesso && item.responsavel" class="device-borrower" :title="item.responsavel">
      {{ item.responsavel }}
    </span>
    <span v-if="item.status === 'AVISO' && item.observacao" class="device-note" :title="item.observacao">{{ item.observacao }}</span>
  </article>
</template>
