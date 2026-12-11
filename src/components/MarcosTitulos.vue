<script setup>
import { computed } from "vue";
import TituloConquista from "@/components/TituloConquista.vue";

const props = defineProps({
  marcos: { type: Array, default: () => [] },
  tituloAtual: { type: Object, default: null },
});

const proximoMarco = computed(() => props.marcos.find((marco) => marco.nivel > (props.tituloAtual?.nivel || 0)));
const formatarNivel = (nivel) => nivel.toLocaleString("pt-BR");
</script>

<template>
  <details v-if="marcos.length" class="card marcos-titulos">
    <summary>
      <span class="marcos-resumo">
        <strong>Títulos por nível</strong>
        <span class="muted">
          {{ proximoMarco ? `Próximo título no nível ${formatarNivel(proximoMarco.nivel)}` : "Último marco alcançado" }}
        </span>
      </span>
      <fa icon="chevron-right" class="marcos-seta" />
    </summary>
    <ol class="marcos-lista">
      <li
        v-for="marco in marcos"
        :key="marco.codigo"
        class="marco-titulo"
        :class="{ atual: tituloAtual?.codigo === marco.codigo }"
        :aria-current="tituloAtual?.codigo === marco.codigo ? 'step' : undefined"
      >
        <span class="marco-nivel">Nível {{ formatarNivel(marco.nivel) }}</span>
        <TituloConquista :titulo="marco" />
        <small class="muted">{{ tituloAtual?.codigo === marco.codigo ? "Em destaque" : marco.nivel <= tituloAtual?.nivel ? "Conquistado" : "A conquistar" }}</small>
      </li>
    </ol>
  </details>
</template>

<style scoped>
.marcos-titulos summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  list-style: none;
}
.marcos-titulos summary::-webkit-details-marker { display: none; }
.marcos-resumo { display: grid; gap: 4px; }
.marcos-resumo .muted { font-size: .8rem; }
.marcos-seta { color: var(--primary); }
.marcos-titulos[open] .marcos-seta { transform: rotate(90deg); }
.marcos-lista {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 205px), 1fr));
  gap: 10px;
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
}
.marco-titulo {
  display: grid;
  justify-items: start;
  gap: 7px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--border);
}
.marco-titulo.atual { border-color: var(--primary); }
.marco-nivel { font-size: .8rem; font-weight: 750; }
</style>
