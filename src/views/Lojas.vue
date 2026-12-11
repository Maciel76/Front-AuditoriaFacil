<script setup>
import { computed, onMounted, ref, watch } from "vue";
import api from "@/services/api";
import Loader from "@/components/Loader.vue";
import { useAuthStore } from "@/stores/auth";
import StoreAvatar from "@/components/StoreAvatar.vue";
import PeriodoSelector from "@/components/PeriodoSelector.vue";

const auth = useAuthStore();
const carregando = ref(true);
const atualizando = ref(false);
const erro = ref("");
const busca = ref("");
const periodo = ref("1d");
const dataInicio = ref("");
const dataFim = ref("");
const periodoApi = ref(null);
const items = ref([]);

const labelsTipo = {
  ETIQUETA: "Etiqueta",
  PRESENCA: "Presença",
  RUPTURA: "Ruptura",
};

const iconesTipo = {
  ETIQUETA: "tags",
  PRESENCA: "clipboard-check",
  RUPTURA: "boxes-stacked",
};

const labelsPeriodo = {
  "1d": "Hoje",
  semana: "Semana",
  mes: "Mês",
  ano: "Ano",
  tudo: "Histórico",
  custom: "Período personalizado",
};

const resumoVazio = {
  totalAuditorias: 0,
  tiposComAuditoria: 0,
  totalItens: 0,
  totalItensAuditaveis: 0,
  totalLidos: 0,
  totalConformes: 0,
  totalNaoConformes: 0,
  pontuacao: 0,
  custoRuptura: 0,
  taxaConformidade: 0,
  ultimaAuditoriaEm: null,
  porTipo: {
    ETIQUETA: { totalAuditorias: 0 },
    PRESENCA: { totalAuditorias: 0 },
    RUPTURA: { totalAuditorias: 0 },
  },
  ultimaAuditoria: null,
};

function normalizar(valor = "") {
  return valor
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function formatarInteiro(valor = 0) {
  return Number(valor || 0).toLocaleString("pt-BR");
}

function formatarPercentual(valor = 0) {
  return `${Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function formatarMoeda(valor = 0) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatarData(valor) {
  if (!valor) return "Sem auditoria no período";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "Sem auditoria no período";
  return data.toLocaleDateString("pt-BR");
}

function localizacaoLoja(loja) {
  const local = [loja?.cidade, loja?.estado].filter(Boolean).join(" / ");
  return [loja?.codigo, local].filter(Boolean).join(" ") || "Local não informado";
}

function resumoLoja(loja) {
  return loja?.resumoPeriodo || resumoVazio;
}

function custoRupturaLoja(loja) {
  const resumo = resumoLoja(loja);
  return Number(
    resumo.porTipo?.RUPTURA?.custoRupturaOperacional ??
      resumo.custoRupturaOperacionalRuptura ??
      resumo.porTipo?.RUPTURA?.custoRuptura ??
      0,
  );
}

function ultimaAuditoriaLoja(loja) {
  return resumoLoja(loja).ultimaAuditoria || null;
}

function auditoriasPorTipo(loja) {
  const resumo = resumoLoja(loja);
  return Object.entries(labelsTipo).map(([key, label]) => ({
    key,
    label,
    icone: iconesTipo[key],
    total: Number(resumo.porTipo?.[key]?.totalAuditorias || 0),
  }));
}

function percentualConformidade(loja) {
  return Math.max(0, Math.min(100, Number(resumoLoja(loja).taxaConformidade || 0)));
}

async function carregar() {
  const primeiraCarga = !periodoApi.value;
  carregando.value = primeiraCarga;
  atualizando.value = !primeiraCarga;
  erro.value = "";

  try {
    const params = { periodo: periodo.value };
    if (periodo.value === "custom" && dataInicio.value && dataFim.value) {
      params.dataInicio = dataInicio.value;
      params.dataFim = dataFim.value;
    }

    const { data } = await api.get("/lojas/catalogo", { params });
    items.value = data.items || [];
    periodoApi.value = data.periodo || null;
  } catch (error) {
    erro.value =
      error?.response?.data?.error || "Não foi possível carregar as lojas.";
  } finally {
    carregando.value = false;
    atualizando.value = false;
  }
}

onMounted(carregar);
watch([periodo, dataInicio, dataFim], () => {
  if (periodo.value !== "custom" || (dataInicio.value && dataFim.value)) {
    carregar();
  }
});

const periodoAtivoLabel = computed(() => {
  if (periodo.value === "custom") {
    return `${dataInicio.value || "--"} a ${dataFim.value || "--"}`;
  }
  return labelsPeriodo[periodo.value] || periodo.value;
});

const resumoCatalogo = computed(() => {
  const base = items.value.reduce(
    (acc, loja) => {
      const resumo = resumoLoja(loja);
      acc.totalLojas += 1;
      acc.totalAuditorias += Number(resumo.totalAuditorias || 0);
      acc.totalLidos += Number(resumo.totalLidos || 0);
      acc.totalConformes += Number(resumo.totalConformes || 0);
      acc.totalNaoConformes += Number(resumo.totalNaoConformes || 0);
      acc.totalItensAuditaveis += Number(resumo.totalItensAuditaveis || 0);
      acc.lojasComAuditoria += Number(resumo.totalAuditorias || 0) > 0 ? 1 : 0;

      const etiqueta = resumo.porTipo?.ETIQUETA || {};
      acc.numeradorConformidade += Number(etiqueta.totalLidos || 0);
      acc.denominadorConformidade += Number(etiqueta.totalItensAuditaveis || 0);

      for (const tipo of ["PRESENCA", "RUPTURA"]) {
        const tipoResumo = resumo.porTipo?.[tipo] || {};
        acc.numeradorConformidade += Number(tipoResumo.totalConformes || 0);
        acc.denominadorConformidade += Number(tipoResumo.totalLidos || 0);
      }
      return acc;
    },
    {
      totalLojas: 0,
      lojasComAuditoria: 0,
      totalAuditorias: 0,
      totalItensAuditaveis: 0,
      totalLidos: 0,
      totalConformes: 0,
      totalNaoConformes: 0,
      numeradorConformidade: 0,
      denominadorConformidade: 0,
    },
  );

  base.taxaConformidade =
    base.denominadorConformidade > 0
      ? (base.numeradorConformidade / base.denominadorConformidade) * 100
      : 0;
  return base;
});

const lojasFiltradas = computed(() => {
  const termo = normalizar(busca.value);
  return [...items.value]
    .filter((item) => {
      if (!termo) return true;
      const alvo = normalizar(
        [item.nome, item.slug, item.codigo, item.cidade, item.estado]
          .filter(Boolean)
          .join(" "),
      );
      return alvo.includes(termo);
    })
    .sort((a, b) => {
      const aPropria = String(a._id) === String(auth.loja?._id || "");
      const bPropria = String(b._id) === String(auth.loja?._id || "");
      if (aPropria !== bPropria) return aPropria ? -1 : 1;

      const resumoA = resumoLoja(a);
      const resumoB = resumoLoja(b);
      if (resumoA.totalAuditorias !== resumoB.totalAuditorias) {
        return resumoB.totalAuditorias - resumoA.totalAuditorias;
      }
      if (resumoA.totalLidos !== resumoB.totalLidos) {
        return resumoB.totalLidos - resumoA.totalLidos;
      }
      return a.nome.localeCompare(b.nome, "pt-BR");
    });
});
</script>

<template>
  <div class="stores-shell">
    <div class="row stores-toolbar">
      <div>
        <h3 class="mt-0 mb-0">Catálogo de lojas</h3>
        <p class="muted stores-copy">
          Leituras, auditorias por tipo e resultado das lojas no período.
        </p>
      </div>
      <span class="spacer" />
      <PeriodoSelector
        class="stores-period"
        v-model="periodo"
        v-model:dataInicio="dataInicio"
        v-model:dataFim="dataFim"
        :loading="carregando"
      />
      <input
        v-model="busca"
        class="stores-search"
        placeholder="Buscar por nome, código, cidade ou slug"
      />
      <RouterLink v-if="auth.isSuperAdmin" to="/admin/lojas" class="btn ghost">
        <fa icon="gear" /> Administração
      </RouterLink>
    </div>

    <div v-if="!carregando && !erro" class="stores-summary-grid">
      <article class="stores-summary-item">
        <span class="muted">Período</span>
        <strong>{{ periodoAtivoLabel }}</strong>
      </article>
      <article class="stores-summary-item">
        <span class="muted">Lojas com auditoria</span>
        <strong>
          {{ formatarInteiro(resumoCatalogo.lojasComAuditoria) }} /
          {{ formatarInteiro(resumoCatalogo.totalLojas) }}
        </strong>
      </article>
      <article class="stores-summary-item">
        <span class="muted">Auditorias</span>
        <strong>{{ formatarInteiro(resumoCatalogo.totalAuditorias) }}</strong>
      </article>
      <article class="stores-summary-item">
        <span class="muted">Itens lidos</span>
        <strong>{{ formatarInteiro(resumoCatalogo.totalLidos) }}</strong>
      </article>
      <article class="stores-summary-item">
        <span class="muted">Conformidade</span>
        <strong>{{
          formatarPercentual(resumoCatalogo.taxaConformidade)
        }}</strong>
      </article>
      <span v-if="atualizando" class="badge info stores-refresh">
        Atualizando...
      </span>
    </div>

    <Loader v-if="carregando" />

    <div v-else-if="erro" class="empty">
      {{ erro }}
    </div>

    <div v-else-if="!lojasFiltradas.length" class="empty">
      Nenhuma loja encontrada para o filtro informado.
    </div>

    <div v-else class="stores-grid" :class="{ 'is-refreshing': atualizando }">
      <RouterLink
        v-for="loja in lojasFiltradas"
        :key="loja._id"
        :to="`/lojas/${loja._id}`"
        class="store-card"
        :aria-labelledby="`store-name-${loja._id} store-action-${loja._id}`"
        @keydown.space.prevent="$event.currentTarget.click()"
      >
        <div class="store-card-head">
          <StoreAvatar
            :nome="loja.nome"
            :avatar-url="loja.avatarUrl"
            :size="46"
            :font-size="16"
            class="store-card-avatar"
          />
          <div class="store-card-identity">
            <h4 :id="`store-name-${loja._id}`">{{ loja.nome }}</h4>
            <p>{{ localizacaoLoja(loja) }}</p>
          </div>
          <span
            v-if="String(loja._id) === String(auth.loja?._id || '')"
            class="badge ok"
          >Sua loja</span>
        </div>

        <dl class="store-card-metrics">
          <div>
            <dt>Itens lidos</dt>
            <dd class="store-card-total">{{ formatarInteiro(resumoLoja(loja).totalLidos) }}</dd>
          </div>
          <div class="store-card-compliance">
            <dt>Conformidade</dt>
            <dd>
              {{
                resumoLoja(loja).totalAuditorias > 0
                  ? formatarPercentual(percentualConformidade(loja))
                  : "—"
              }}
            </dd>
            <span
              class="store-card-ring"
              aria-hidden="true"
              :style="{ '--store-progress': percentualConformidade(loja) + '%' }"
            ></span>
          </div>
        </dl>

        <div>
          <div class="store-card-audits-heading">
            <h5>Auditorias por tipo</h5>
            <span v-if="resumoLoja(loja).tiposComAuditoria">
              {{ formatarInteiro(resumoLoja(loja).tiposComAuditoria) }} de 3 tipos auditados
            </span>
          </div>
          <dl class="store-card-types">
            <div
              v-for="tipoItem in auditoriasPorTipo(loja)"
              :key="tipoItem.key"
              class="store-card-type"
              :class="`tipo-${tipoItem.key}`"
            >
              <dt>
                <fa :icon="tipoItem.icone" aria-hidden="true" />
                {{ tipoItem.label }}
              </dt>
              <dd>{{ formatarInteiro(tipoItem.total) }}</dd>
            </div>
          </dl>
        </div>

        <div class="store-card-insights">
          <div class="store-card-last-audit">
            <fa icon="calendar" aria-hidden="true" />
            <span>
              <template v-if="resumoLoja(loja).ultimaAuditoriaEm">Última auditoria em </template>
              {{ formatarData(resumoLoja(loja).ultimaAuditoriaEm) }}
            </span>
            <span v-if="ultimaAuditoriaLoja(loja)?.tipo" class="badge" :class="`tipo-${ultimaAuditoriaLoja(loja).tipo}`">
              {{ labelsTipo[ultimaAuditoriaLoja(loja).tipo] || ultimaAuditoriaLoja(loja).tipo }}
            </span>
          </div>
          <div v-if="custoRupturaLoja(loja)" class="store-card-cost">
            <span>Custo de ruptura</span>
            <strong>{{ formatarMoeda(custoRupturaLoja(loja)) }}</strong>
          </div>
        </div>

        <div class="store-card-footer">
          <span :id="`store-action-${loja._id}`">Ver perfil analítico</span>
          <span class="store-card-arrow"><fa icon="chevron-right" aria-hidden="true" /></span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.stores-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

.stores-toolbar {
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.stores-copy {
  margin: 6px 0 0;
  max-width: 620px;
}

.stores-search {
  min-width: min(100%, 320px);
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--bg-2);
  color: var(--text);
}

.stores-summary-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}

.stores-summary-item {
  display: grid;
  gap: 4px;
  min-height: 74px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.stores-summary-item strong {
  font-size: 18px;
}

.stores-refresh {
  position: absolute;
  right: 8px;
  top: -32px;
}

.stores-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 16px;
}

.stores-grid.is-refreshing {
  opacity: 0.72;
  filter: blur(1px);
  pointer-events: none;
}

.store-card {
  --store-panel: color-mix(in srgb, var(--bg-1) 72%, var(--bg-2));
  --store-link: #b5a8ff;
  --store-etiqueta: #b5a8ff;
  --store-presenca: #68dbd1;
  --store-ruptura: #f6be79;
  display: grid;
  grid-template-rows: auto auto auto 1fr auto;
  gap: 16px;
  min-width: 0;
  padding: 20px 20px 12px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg-2);
  color: var(--text);
  box-shadow: var(--shadow-sm);
  container-type: inline-size;
  transition: border-color 160ms ease, box-shadow 160ms ease;
}

[data-theme="light"] .store-card {
  --store-link: #5141ba;
  --store-etiqueta: #5845bd;
  --store-presenca: #00766e;
  --store-ruptura: #a15819;
}

.store-card:hover {
  border-color: var(--store-link);
  box-shadow: var(--shadow);
}

.store-card:focus-visible {
  outline: 2px solid var(--store-link);
  outline-offset: 3px;
}

.store-card-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.store-card-avatar {
  border-radius: 12px;
}

.store-card-identity {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.store-card-identity h4 {
  margin: 0;
  font-size: 18px;
  line-height: 1.25;
}

.store-card-identity p {
  margin: 4px 0 0;
  color: var(--text-dim);
  font-size: 12px;
}

.store-card-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  margin: 0;
  border-radius: 12px;
  background: var(--store-panel);
}

.store-card-metrics > div {
  padding: 12px;
  min-width: 0;
}

.store-card-metrics dt {
  color: var(--text-dim);
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.store-card-metrics dd {
  min-width: 0;
  margin: 3px 0 0;
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.store-card-metrics .store-card-total {
  font-size: 28px;
  letter-spacing: -0.04em;
}

.store-card-compliance {
  display: grid;
  align-content: center;
  border-inline-start: 1px solid var(--border);
}

.store-card-ring {
  display: none;
}

.store-card-audits-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 10px;
  margin-bottom: 10px;
  color: var(--text-dim);
  font-size: 11px;
}

.store-card-audits-heading h5 {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
}

.store-card-types {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  padding: 10px 0;
  border-block: 1px solid var(--border);
}

.store-card-type {
  min-width: 0;
  padding-inline: 10px;
}

.store-card-type:first-child {
  padding-inline-start: 0;
}

.store-card-type + .store-card-type {
  border-inline-start: 1px solid var(--border);
}

.store-card-type dt {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--store-type-ink);
  font-size: 11px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.store-card-type dt svg {
  flex-shrink: 0;
}

.store-card-type dd {
  margin: 4px 0 0;
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.store-card-type.tipo-ETIQUETA { --store-type-ink: var(--store-etiqueta); }
.store-card-type.tipo-PRESENCA { --store-type-ink: var(--store-presenca); }
.store-card-type.tipo-RUPTURA { --store-type-ink: var(--store-ruptura); }

.store-card-insights {
  display: grid;
  align-content: start;
  gap: 7px;
  color: var(--text-dim);
  font-size: 12px;
}

.store-card-last-audit,
.store-card-cost {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 8px;
}

.store-card-cost strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.store-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 9px;
  border-top: 1px solid var(--border);
  color: var(--store-link);
  font-size: 13px;
  font-weight: 700;
}

.store-card-arrow {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--store-panel);
}

.store-card:hover .store-card-arrow,
.store-card:focus-visible .store-card-arrow {
  background: color-mix(in srgb, var(--store-link) 16%, var(--bg-2));
}

@container (min-width: 340px) {
  .store-card-compliance {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 8px;
  }

  .store-card-ring {
    display: block;
    grid-area: 1 / 2 / 3 / 3;
    align-self: center;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background:
      radial-gradient(circle, var(--store-panel) 52%, transparent 55%),
      conic-gradient(var(--store-link) var(--store-progress), var(--border-strong) 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .store-card {
    transition: none;
  }
}

@media (max-width: 720px) {
  .stores-toolbar > .spacer {
    display: none;
  }

  .stores-period {
    width: 100%;
  }

  .stores-period :deep(.tabs) {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
  }

  .stores-period :deep(.tabs button) {
    padding-inline: 6px;
  }

  .stores-search {
    width: 100%;
  }

  .stores-refresh {
    position: static;
    width: fit-content;
  }
}
</style>
