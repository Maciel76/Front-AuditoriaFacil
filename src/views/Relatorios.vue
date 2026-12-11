<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import html2canvas from "html2canvas";
import {
  canvasParaBlob,
  normalizarCoresParaCaptura,
} from "@/utils/captureExport";
import api from "@/services/api";
import { useAuthStore } from "@/stores/auth";
import ColaboradorAvatar from "@/components/ColaboradorAvatar.vue";
import Loader from "@/components/Loader.vue";
import LoadingOverlay from "@/components/LoadingOverlay.vue";
import AppChart from "@/components/AppChart.vue";
import PeriodoSelector from "@/components/PeriodoSelector.vue";

/**
 * Em `modoCaptura` a tela roda fora da navegação só para virar imagem do
 * compartilhamento automático: filtros vêm prontos e nem a rota nem o
 * localStorage são tocados.
 */
const props = defineProps({
  modoCaptura: { type: Boolean, default: false },
  capturaFiltros: { type: Object, default: null },
});

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const RELATORIOS_LOJA_STORAGE_KEY = "na_relatorios_superadmin_loja";

const periodo = ref(
  ["1d", "semana", "mes", "ano", "tudo", "custom"].includes(route.query.periodo)
    ? route.query.periodo : "1d",
);
const dataInicio = ref(
  typeof route.query.dataInicio === "string" ? route.query.dataInicio : "",
);
const dataFim = ref(
  typeof route.query.dataFim === "string" ? route.query.dataFim : "",
);
const tipo = ref(
  ["ETIQUETA", "PRESENCA", "RUPTURA"].includes(route.query.tipo) ? route.query.tipo : "",
);
const lojasDisponiveis = ref([]);
const lojaSelecionadaId = ref("");
const carregandoLojas = ref(false);
const erroLojas = ref("");
const carregando = ref(true);
const refreshing = ref(false);
const situacoes = ref([]);
const classes = ref([]);
const corredores = ref([]);
const detalheOverlay = ref(null);
const indicadorDetalhe = computed(() => {
  const detalhe = detalheOverlay.value;
  const tipoCorredor = tipo.value || (detalhe?.tipos?.length === 1 ? detalhe.tipos[0] : "");
  return detalhe?.dimensao === "corredor" && tipoCorredor === "ETIQUETA"
    ? "de cobertura"
    : "de conformidade";
});
const carregandoDetalheCorredor = ref(false);
const erroDetalheCorredor = ref("");
const filtroProdutosCorredor = ref("lidos");
const sincronizandoRotaLoja = ref(false);
const carregamentoInicialConcluido = ref(false);
const corredorGridRef = ref(null);
const exportandoCorredor = ref(false);
const classeTableRef = ref(null);
const exportandoClasse = ref(false);
let requisicaoDetalheCorredor = 0;

function tipoSugeridoHoje() {
  const diaSemana = new Date().getDay(); // 0=Dom, 1=Seg, ...
  if (diaSemana === 1 || diaSemana === 4) return "ETIQUETA";
  if (diaSemana === 2) return "PRESENCA";
  if (diaSemana === 3) return "RUPTURA";
  return "";
}

function iniciais(nome) {
  return (nome || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

const labelsPeriodo = {
  "1d": "Hoje",
  semana: "Semana",
  mes: "Mês",
  ano: "Ano",
  tudo: "Histórico",
  custom: "Período personalizado",
};

const labelsTipo = {
  ETIQUETA: "Etiqueta",
  PRESENCA: "Presença",
  RUPTURA: "Ruptura",
};

const coresTipo = {
  ETIQUETA: "#7c5cff",
  PRESENCA: "#22d3ee",
  RUPTURA: "#f59e0b",
};

function paramsEscopoLoja(extra = {}) {
  if (auth.isSuperAdmin && lojaSelecionadaId.value) {
    return { ...extra, lojaId: lojaSelecionadaId.value };
  }
  return { ...extra };
}

function persistirLojaSelecionada() {
  if (props.modoCaptura) return;
  if (!auth.isSuperAdmin) return;
  if (lojaSelecionadaId.value) {
    localStorage.setItem(RELATORIOS_LOJA_STORAGE_KEY, lojaSelecionadaId.value);
    return;
  }
  localStorage.removeItem(RELATORIOS_LOJA_STORAGE_KEY);
}

async function sincronizarRotaLoja() {
  if (props.modoCaptura) return;
  if (!auth.isSuperAdmin) return;

  const lojaAtualNaRota =
    typeof route.query.lojaId === "string" ? route.query.lojaId : "";
  const proximaLojaId = lojaSelecionadaId.value || "";
  if (lojaAtualNaRota === proximaLojaId) return;

  const query = { ...route.query };
  if (proximaLojaId) query.lojaId = proximaLojaId;
  else delete query.lojaId;

  sincronizandoRotaLoja.value = true;
  try {
    await router.replace({ query });
  } finally {
    sincronizandoRotaLoja.value = false;
  }
}

async function carregarLojasRelatorios() {
  if (!auth.isSuperAdmin) return;

  carregandoLojas.value = true;
  erroLojas.value = "";
  try {
    const { data } = await api.get("/lojas");
    lojasDisponiveis.value = (data.items || []).filter(
      (loja) => loja.ativa !== false,
    );

    const lojaDaRota =
      typeof route.query.lojaId === "string" ? route.query.lojaId : "";
    const lojaSalva = localStorage.getItem(RELATORIOS_LOJA_STORAGE_KEY) || "";
    const lojaInicial =
      lojasDisponiveis.value.find((loja) => loja._id === lojaDaRota) ||
      lojasDisponiveis.value.find((loja) => loja._id === lojaSalva) ||
      null;

    lojaSelecionadaId.value = lojaInicial?._id || "";
    persistirLojaSelecionada();
    await sincronizarRotaLoja();
  } catch (error) {
    erroLojas.value =
      error?.response?.data?.error || "Não foi possível carregar as lojas.";
    lojasDisponiveis.value = [];
    lojaSelecionadaId.value = "";
    persistirLojaSelecionada();
    await sincronizarRotaLoja();
  } finally {
    carregandoLojas.value = false;
  }
}

async function trocarLojaSelecionada() {
  persistirLojaSelecionada();
  await sincronizarRotaLoja();
  await carregar();
}

function montarParamsRelatoriosAtivos() {
  const params = paramsEscopoLoja({ periodo: periodo.value });
  if (periodo.value === "custom" && dataInicio.value && dataFim.value) {
    params.dataInicio = dataInicio.value;
    params.dataFim = dataFim.value;
  }
  if (tipo.value) params.tipo = tipo.value;
  return params;
}

async function carregar() {
  erroCaptura.value = "";
  if (carregamentoInicialConcluido.value) refreshing.value = true;
  else carregando.value = true;
  detalheOverlay.value = null;
  try {
    const paramsBase = montarParamsRelatoriosAtivos();

    const carregarRelatorios = async (tipoSelecionado) => {
      const params = { ...paramsBase, tipo: tipoSelecionado || undefined };
      const [situacoesResp, classesResp, corredoresResp] = await Promise.all([
        api.get("/metricas/relatorios/situacoes", { params }),
        api.get("/metricas/relatorios/classes", { params }),
        api.get("/metricas/relatorios/corredores", { params }),
      ]);

      return {
        situacoes: situacoesResp.data.items || [],
        classes: classesResp.data.items || [],
        corredores: corredoresResp.data.items || [],
      };
    };

    const respostaAtual = await carregarRelatorios(tipo.value);

    let dadosFinais = respostaAtual;

    // Regra padrão: em seg/ter/qua/qui inicia no tipo sugerido do dia.
    // Se não houver dados para esse tipo no dia, volta automaticamente para "Todos os tipos".
    const semDados =
      !respostaAtual.situacoes.length &&
      !respostaAtual.classes.length &&
      !respostaAtual.corredores.length;
    if (
      periodo.value === "1d" &&
      tipo.value &&
      tipo.value === tipoSugeridoHoje() &&
      semDados
    ) {
      tipo.value = "";
      dadosFinais = await carregarRelatorios("");
    }

    situacoes.value = dadosFinais.situacoes;
    classes.value = dadosFinais.classes;
    corredores.value = dadosFinais.corredores;
  } catch (erro) {
    if (!props.modoCaptura) throw erro;
    erroCaptura.value = erro?.response?.data?.error || erro?.message || "Não foi possível carregar os relatórios";
  } finally {
    carregamentoInicialConcluido.value = true;
    carregando.value = false;
    refreshing.value = false;
  }
}

function aplicarFiltrosDeCaptura() {
  const filtros = props.capturaFiltros || {};
  if (filtros.lojaId) lojaSelecionadaId.value = String(filtros.lojaId);
  tipo.value = filtros.tipo || "";
  if (filtros.dataInicio && filtros.dataFim) {
    periodo.value = "custom";
    dataInicio.value = filtros.dataInicio;
    dataFim.value = filtros.dataFim;
  } else if (filtros.periodo) {
    // O compartilhamento chama de "hoje" o que esta tela chama de "1d".
    periodo.value = filtros.periodo === "hoje" ? "1d" : filtros.periodo;
  }
}

onMounted(async () => {
  if (props.modoCaptura) {
    if (auth.isSuperAdmin) {
      try {
        const { data } = await api.get("/lojas");
        lojasDisponiveis.value = (data.items || []).filter(
          (loja) => loja.ativa !== false,
        );
      } catch {
        /* a captura segue sem o seletor de lojas */
      }
    }
    aplicarFiltrosDeCaptura();
    await carregar();
    return;
  }

  if (!route.query.periodo && !route.query.tipo) tipo.value = tipoSugeridoHoje();
  if (auth.isSuperAdmin) await carregarLojasRelatorios();
  await carregar();
});

function aoPressionarTecla(event) {
  if (event.key === "Escape" && detalheOverlay.value) fecharOverlay();
}

onMounted(() => {
  if (typeof window !== "undefined")
    window.addEventListener("keydown", aoPressionarTecla);
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined")
    window.removeEventListener("keydown", aoPressionarTecla);
  if (typeof document !== "undefined") document.body.style.overflow = "";
});

watch([periodo, tipo, dataInicio, dataFim], () => {
  // Em captura os filtros entram de uma vez antes do primeiro carregamento;
  // reagir aqui renderizaria a tela duas vezes.
  if (props.modoCaptura) return;
  if (periodo.value !== "custom" || (dataInicio.value && dataFim.value))
    carregar();
});

watch(
  () => route.query.lojaId,
  async (novoValor) => {
    if (props.modoCaptura) return;
    if (
      !auth.isSuperAdmin ||
      sincronizandoRotaLoja.value ||
      carregandoLojas.value
    )
      return;

    const lojaDaRota = typeof novoValor === "string" ? novoValor : "";
    const lojaValida =
      lojaDaRota &&
      lojasDisponiveis.value.some((loja) => loja._id === lojaDaRota);
    const proximaLojaId = lojaValida ? lojaDaRota : "";
    if (proximaLojaId === lojaSelecionadaId.value) return;

    lojaSelecionadaId.value = proximaLojaId;
    persistirLojaSelecionada();
    await sincronizarRotaLoja();
    await carregar();
  },
);

watch(detalheOverlay, (valor) => {
  if (typeof document === "undefined") return;
  document.body.style.overflow = valor ? "hidden" : "";
});

function somar(items, key) {
  return items.reduce((total, item) => total + Number(item?.[key] || 0), 0);
}

function formatarInteiro(valor = 0) {
  return Number(valor || 0).toLocaleString("pt-BR");
}

const formatoQuantidadeEstoque = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 3,
});

function formatarMoeda(valor = 0) {
  return `R$ ${Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

function formatarPercentual(valor = 0, casas = 1) {
  return `${Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })}%`;
}

function formatarData(valor) {
  if (!valor) return "Sem data recente";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "Sem data recente";
  return data.toLocaleDateString("pt-BR");
}

function statusRelatorio(item) {
  const taxa = Number(item?.taxaConformidade || 0);
  if (taxa >= 92) {
    return {
      key: "excellent",
      label: "Excelente",
      color: "#22c55e",
      soft: "rgba(34, 197, 94, 0.14)",
    };
  }
  if (taxa >= 80) {
    return {
      key: "good",
      label: "Bom",
      color: "#4f9cf0",
      soft: "rgba(79, 156, 240, 0.16)",
    };
  }
  if (taxa >= 65) {
    return {
      key: "warn",
      label: "Atenção",
      color: "#f59e0b",
      soft: "rgba(245, 158, 11, 0.16)",
    };
  }
  return {
    key: "critical",
    label: "Crítico",
    color: "#ef4444",
    soft: "rgba(239, 68, 68, 0.15)",
  };
}

function estiloStatus(item) {
  const status = statusRelatorio(item);
  return {
    "--report-accent": status.color,
    "--report-accent-soft": status.soft,
  };
}

function descricaoTipos(item) {
  if (!item?.tipos?.length) return "Sem tipo identificado";
  if (item.tipos.length === 1)
    return labelsTipo[item.tipos[0]] || item.tipos[0];
  return `${item.tipos.length} tipos no período`;
}

function classeBadgeProdutoRelatorio(item) {
  if (!item?.foiLido) return "warn";
  if (item?.conforme === true) return "ok";
  if (item?.conforme === false) return "bad";
  return "dim";
}

function textoLeituraProdutoRelatorio(item) {
  if (item?.tipo === "PRESENCA") {
    return item?.foiLido ? "Com presença" : "Sem presença";
  }

  return item?.foiLido ? "Lido" : "Não lido";
}

function classeCardProdutoRelatorio(item) {
  return item?.foiLido ? "lido" : "nao-lido";
}

function valorDiasSemVendaProduto(item) {
  const diasSemVenda = Number(item?.diasSemVenda);
  return Number.isFinite(diasSemVenda) && diasSemVenda >= 0
    ? diasSemVenda
    : null;
}

function textoDiasSemVendaProduto(item) {
  const diasSemVenda = valorDiasSemVendaProduto(item);
  if (diasSemVenda === null) return "Sem histórico de venda";
  return `${formatarInteiro(diasSemVenda)} dia(s) sem venda`;
}

const contagemProdutosCorredor = computed(() => ({
  lidos: Number(detalheOverlay.value?.itensLidos?.length || 0),
  naoLidos: Number(detalheOverlay.value?.itensNaoLidos?.length || 0),
}));

const tipoOverlayProdutosCorredor = computed(() => {
  const tipos = Array.isArray(detalheOverlay.value?.tipos)
    ? detalheOverlay.value.tipos.filter(Boolean)
    : [];

  if (tipos.length === 1) return tipos[0];
  return tipo.value || "";
});

const produtosCorredorFiltrados = computed(() => {
  if (filtroProdutosCorredor.value === "nao-lidos") {
    return detalheOverlay.value?.itensNaoLidos || [];
  }

  return detalheOverlay.value?.itensLidos || [];
});

function rotuloFiltroProdutosCorredor(filtroAtual) {
  if (tipoOverlayProdutosCorredor.value === "PRESENCA") {
    return filtroAtual === "nao-lidos" ? "Sem presença" : "Com presença";
  }

  return filtroAtual === "nao-lidos" ? "Não lidos" : "Lidos";
}

function tituloProdutosCorredorAtivos() {
  if (tipoOverlayProdutosCorredor.value === "PRESENCA") {
    return filtroProdutosCorredor.value === "nao-lidos"
      ? "Produtos sem presença"
      : "Produtos com presença";
  }

  return filtroProdutosCorredor.value === "nao-lidos"
    ? "Produtos não lidos"
    : "Produtos lidos";
}

function mensagemVaziaProdutosCorredor() {
  if (tipoOverlayProdutosCorredor.value === "PRESENCA") {
    return filtroProdutosCorredor.value === "nao-lidos"
      ? "Nenhum produto sem presença neste corredor."
      : "Nenhum produto com presença neste corredor.";
  }

  return filtroProdutosCorredor.value === "nao-lidos"
    ? "Nenhum produto pendente neste corredor."
    : "Nenhum produto lido neste corredor.";
}

async function abrirOverlay(item, dimensao) {
  const requestId = ++requisicaoDetalheCorredor;
  filtroProdutosCorredor.value = "lidos";
  detalheOverlay.value = {
    ...item,
    dimensao,
    itensLidos: [],
    itensNaoLidos: [],
    semEstoqueIgnorados: 0,
  };

  erroDetalheCorredor.value = "";
  carregandoDetalheCorredor.value = false;

  if (dimensao !== "corredor") return;

  carregandoDetalheCorredor.value = true;
  try {
    const params = {
      ...montarParamsRelatoriosAtivos(),
      corredor: item.nome,
    };
    const { data } = await api.get("/metricas/relatorios/corredores/detalhe", {
      params,
    });

    if (
      requestId !== requisicaoDetalheCorredor ||
      detalheOverlay.value?.dimensao !== "corredor" ||
      detalheOverlay.value?.nome !== item.nome
    ) {
      return;
    }

    detalheOverlay.value = {
      ...detalheOverlay.value,
      itensLidos: data?.itensLidos || [],
      itensNaoLidos: data?.itensNaoLidos || [],
      semEstoqueIgnorados: Number(data?.semEstoqueIgnorados || 0),
    };

    if (
      !(data?.itensLidos || []).length &&
      (data?.itensNaoLidos || []).length
    ) {
      filtroProdutosCorredor.value = "nao-lidos";
    }
  } catch (error) {
    if (requestId !== requisicaoDetalheCorredor) return;
    erroDetalheCorredor.value =
      error?.response?.data?.error ||
      "Não foi possível carregar os produtos deste corredor.";
  } finally {
    if (requestId === requisicaoDetalheCorredor) {
      carregandoDetalheCorredor.value = false;
    }
  }
}

function fecharOverlay() {
  requisicaoDetalheCorredor += 1;
  detalheOverlay.value = null;
  erroDetalheCorredor.value = "";
  carregandoDetalheCorredor.value = false;
}

function tituloDimensao(dimensao) {
  return dimensao === "classe" ? "classe" : "corredor";
}

const mapaAvatarColaboradores = computed(() => {
  const mapa = new Map();
  for (const col of detalheOverlay.value?.colaboradores || []) {
    if (col?.codigoExterno) mapa.set(`cod:${col.codigoExterno}`, col.avatarUrl || "");
    if (col?.nome) mapa.set(`nome:${col.nome}`, col.avatarUrl || "");
  }
  return mapa;
});

function avatarDoProduto(produto) {
  const mapa = mapaAvatarColaboradores.value;
  return (
    mapa.get(`cod:${produto?.colaboradorCodigo}`) ??
    mapa.get(`nome:${produto?.colaboradorNome}`) ??
    ""
  );
}

function taxaColaborador(col) {
  const corredor = detalheOverlay.value;
  if (corredor?.dimensao === "corredor") {
    return progressoLeitura({
      totalLidos: col?.totalLidos,
      totalItens: corredor.totalItens,
    });
  }

  const lidos = Number(col?.totalLidos || 0);
  if (!lidos) return 0;
  return (Number(col?.conformes || 0) / lidos) * 100;
}

function statusColaborador(col) {
  return statusRelatorio({ taxaConformidade: taxaColaborador(col) });
}

function progressoLeitura(item) {
  const total = Number(item?.totalItens || 0);
  if (!total) return 0;
  const lidos = Number(item?.totalLidos || 0);
  return Math.min(100, Math.max(0, (lidos / total) * 100));
}

function colaboradoresLimitados(item, limite = 8) {
  return (item?.colaboradores || []).slice(0, limite);
}

function restantesColaboradores(item, limite = 8) {
  const total = Number(
    item?.totalColaboradores || item?.colaboradores?.length || 0,
  );
  return Math.max(0, total - limite);
}

const possuiDados = computed(
  () =>
    situacoes.value.length || classes.value.length || corredores.value.length,
);

const periodoAtivoLabel = computed(() => {
  if (periodo.value === "custom")
    return `${dataInicio.value || "--"} a ${dataFim.value || "--"}`;
  return labelsPeriodo[periodo.value] || periodo.value;
});

const tipoAtivoLabel = computed(() =>
  tipo.value ? labelsTipo[tipo.value] || tipo.value : "Todos os tipos",
);

const fonteResumo = computed(() =>
  classes.value.length ? classes.value : corredores.value,
);

const resumoOperacional = computed(() => {
  const base = fonteResumo.value;
  const totalLidos = somar(base, "totalLidos");
  const totalItens = somar(base, "totalItens");
  const totalConformes = somar(base, "conformes");
  const baseContinuidadeRuptura = somar(base, "baseContinuidade");
  const concluidosContinuidadeRuptura = somar(base, "concluidosContinuidade");
  const usaContinuidadeRuptura =
    tipo.value === "RUPTURA" && baseContinuidadeRuptura > 0;
  const taxaMedia = usaContinuidadeRuptura
    ? (concluidosContinuidadeRuptura / baseContinuidadeRuptura) * 100
    : totalLidos
      ? (totalConformes / totalLidos) * 100
      : 0;

  return [
    {
      titulo: "Classes mapeadas",
      valor: formatarInteiro(classes.value.length),
      detalhe: "classes com leitura no período",
      tone: "primary",
    },
    {
      titulo: "Corredores monitorados",
      valor: formatarInteiro(corredores.value.length),
      detalhe: "corredores com itens auditados",
      tone: "accent",
    },
    {
      titulo: "Itens lidos",
      valor: formatarInteiro(totalLidos),
      detalhe: `${formatarInteiro(totalItens)} itens considerados`,
      tone: "success",
    },
    {
      titulo: "Conformidade média",
      valor: formatarPercentual(taxaMedia, 1),
      detalhe: usaContinuidadeRuptura
        ? `${formatarInteiro(concluidosContinuidadeRuptura)} concluídos de ${formatarInteiro(baseContinuidadeRuptura)} na continuidade semanal`
        : `${formatarInteiro(totalConformes)} conformes no período`,
      tone: "info",
    },
    {
      titulo: "Custo de ruptura",
      valor: formatarMoeda(somar(base, "custoRuptura")),
      detalhe: "soma operacional do período",
      tone: "warning",
    },
  ];
});

const chartSituacoes = computed(() => {
  const labels = [...new Set(situacoes.value.map((item) => item._id.situacao))];
  const tipos = [...new Set(situacoes.value.map((item) => item._id.tipo))];

  return {
    labels,
    datasets: tipos.map((tipoAtual) => ({
      label: labelsTipo[tipoAtual] || tipoAtual,
      data: labels.map(
        (situacaoAtual) =>
          situacoes.value.find(
            (item) =>
              item._id.tipo === tipoAtual &&
              item._id.situacao === situacaoAtual,
          )?.total || 0,
      ),
      backgroundColor: coresTipo[tipoAtual] || "#888",
      borderRadius: 8,
    })),
  };
});

const chartSituacoesOptions = computed(() => ({
  scales: {
    x: { stacked: true },
    y: { stacked: true, ticks: { precision: 0 } },
  },
}));

const topClassesPorVolume = computed(() =>
  [...classes.value]
    .sort(
      (a, b) =>
        b.totalLidos - a.totalLidos ||
        b.totalItens - a.totalItens ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    )
    .slice(0, 8),
);

const chartClasses = computed(() => ({
  labels: topClassesPorVolume.value.map((item) => item.nome),
  datasets: [
    {
      label: "Itens lidos",
      data: topClassesPorVolume.value.map((item) => item.totalLidos),
      backgroundColor: "#5b8cff",
      borderRadius: 10,
    },
    {
      label: "Não conformes",
      data: topClassesPorVolume.value.map((item) => item.naoConformes),
      backgroundColor: "#f59e0b",
      borderRadius: 10,
    },
  ],
}));

const chartClassesOptions = computed(() => ({
  indexAxis: "y",
  scales: {
    x: { ticks: { precision: 0 } },
    y: { ticks: { autoSkip: false } },
  },
}));

const classesOrdenadas = computed(() =>
  [...classes.value].sort((a, b) => {
    const prioridade = (item) => {
      const status = statusRelatorio(item).key;
      if (status === "critical") return 0;
      if (status === "warn") return 1;
      if (status === "good") return 2;
      return 3;
    };

    return (
      prioridade(a) - prioridade(b) ||
      a.taxaConformidade - b.taxaConformidade ||
      b.naoConformes - a.naoConformes ||
      b.totalLidos - a.totalLidos ||
      a.nome.localeCompare(b.nome, "pt-BR")
    );
  }),
);

const corredoresOrdenados = computed(() =>
  [...corredores.value].sort(
    (a, b) =>
      b.taxaConformidade - a.taxaConformidade ||
      b.totalLidos - a.totalLidos ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  ),
);

// ============ Compartilhar corredores ============
const COLUNAS_CAPTURA = 6;

/**
 * Substitui todas as ocorrências de color-mix(...) por uma cor sólida.
 * Lida com parênteses aninhados em qualquer profundidade.
 */
function removerColorMix(texto) {
  let resultado = '';
  let i = 0;
  while (i < texto.length) {
    if (texto.startsWith('color-mix(', i)) {
      let profundidade = 0;
      let j = i + 'color-mix('.length;
      for (; j < texto.length; j++) {
        if (texto[j] === '(') profundidade++;
        else if (texto[j] === ')') {
          if (profundidade === 0) break;
          profundidade--;
        }
      }
      resultado += 'rgba(255,255,255,0.12)';
      i = j + 1;
    } else {
      resultado += texto[i];
      i++;
    }
  }
  return resultado;
}

/**
 * Gera o canvas da grade de corredores num container fora da tela.
 *
 * Fica separado do download porque o mesmo canvas alimenta o compartilhamento
 * automatico no WhatsApp: o grupo recebe exatamente a imagem que o botao
 * produz, sem uma segunda versao do layout para manter.
 */
async function gerarCanvasCorredor() {
  if (!corredorGridRef.value) return null;
  if (!corredoresOrdenados.value.length) return null;

  let tempContainer = null;

  try {
    const grid = corredorGridRef.value;
    const rootStyles = getComputedStyle(document.documentElement);
    const bgColor = rootStyles.getPropertyValue('--bg-0').trim() || '#0b0f1a';

    // Clona a grid (padrao Dashboard)
    const cloneGrid = grid.cloneNode(true);

    // Antes de remover qualquer no: o pareamento original/clone e por indice.
    normalizarCoresParaCaptura(grid, cloneGrid);

    // Aplica grid fixo de 6 colunas
    const larguraCard = 252;
    const gap = 14;
    const padding = 24;
    const alturaCard = 174;
    const larguraGrid = COLUNAS_CAPTURA * larguraCard + (COLUNAS_CAPTURA - 1) * gap;

    cloneGrid.style.display = 'grid';
    cloneGrid.style.gridTemplateColumns = `repeat(${COLUNAS_CAPTURA}, ${larguraCard}px)`;
    cloneGrid.style.gridAutoRows = `${alturaCard}px`;
    cloneGrid.style.gap = `${gap}px`;
    cloneGrid.style.width = `${larguraGrid}px`;
    cloneGrid.style.maxWidth = 'none';

    // Limpa cards clonados: remove interatividade e "Ver detalhes"
    const cardsClonados = cloneGrid.querySelectorAll('.corridor-card');
    for (const card of cardsClonados) {
      card.removeAttribute('tabindex');
      card.removeAttribute('role');
      card.style.cursor = 'default';
      card.style.width = `${larguraCard}px`;
      card.style.boxSizing = 'border-box';

      const toggle = card.querySelector('.corridor-toggle');
      if (toggle) toggle.remove();

      const name = card.querySelector('.corridor-name');
      if (name) {
        name.style.whiteSpace = 'nowrap';
        name.style.overflow = 'hidden';
        name.style.textOverflow = 'ellipsis';
      }
    }

    // Container off-screen (padrao Dashboard)
    tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-20000px';
    tempContainer.style.top = '0';
    tempContainer.style.width = `${larguraGrid + padding * 2}px`;
    tempContainer.style.padding = `${padding}px`;
    tempContainer.style.boxSizing = 'border-box';
    tempContainer.style.background = bgColor;
    tempContainer.style.overflow = 'visible';

    tempContainer.appendChild(cloneGrid);
    document.body.appendChild(tempContainer);

    await new Promise((resolve) => setTimeout(resolve, 400));

    return await html2canvas(tempContainer, {
      backgroundColor: bgColor,
      useCORS: true,
      allowTaint: true,
      logging: false,
      imageTimeout: 15000,
      scale: Math.max(2, window.devicePixelRatio || 1),
      width: Math.ceil(tempContainer.scrollWidth),
      height: Math.ceil(tempContainer.scrollHeight),
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        // UNICA modificacao: substitui color-mix() por 'transparent'
        // em todas as folhas de estilo. O resto fica intacto.
        clonedDoc.querySelectorAll('style').forEach((s) => {
          if (s.textContent && s.textContent.includes('color-mix')) {
            s.textContent = removerColorMix(s.textContent);
          }
        });
      },
    });
  } finally {
    if (tempContainer?.parentNode) tempContainer.parentNode.removeChild(tempContainer);
  }
}

function nomeArquivoRelatorio(prefixo) {
  const periodoLabel = periodo.value === '1d' ? 'hoje' : periodo.value || 'periodo';
  return `${prefixo}-${periodoLabel}-${new Date().toISOString().slice(0, 10)}.png`;
}

function baixarCanvas(canvas, nomeArquivo) {
  const link = document.createElement('a');
  link.download = nomeArquivo;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function compartilharCorredor() {
  if (!corredorGridRef.value || exportandoCorredor.value) return;
  if (!corredoresOrdenados.value.length) return;

  exportandoCorredor.value = true;
  try {
    const canvas = await gerarCanvasCorredor();
    if (canvas) baixarCanvas(canvas, nomeArquivoRelatorio('corredores'));
  } catch (err) {
    console.error('Falha ao gerar imagem dos corredores:', err);
  } finally {
    exportandoCorredor.value = false;
  }
}

/** Gera o canvas da tabela por classe num container fora da tela. */
async function gerarCanvasClasse() {
  if (!classeTableRef.value) return null;
  if (!classesOrdenadas.value.length) return null;

  let tempContainer = null;

  try {
    const table = classeTableRef.value;
    const rootStyles = getComputedStyle(document.documentElement);
    const bgColor = rootStyles.getPropertyValue('--bg-0').trim() || '#0b0f1a';

    // Clona a tabela (padrao Dashboard)
    const cloneTable = table.cloneNode(true);

    // Antes de remover qualquer no: o pareamento original/clone e por indice.
    normalizarCoresParaCaptura(table, cloneTable);

    // Largura fixa para caber todas as colunas
    const larguraTabela = 1100;
    const padding = 24;

    cloneTable.style.width = `${larguraTabela}px`;
    cloneTable.style.maxWidth = 'none';
    cloneTable.style.overflow = 'visible';

    // Remove botoes "Ver mais" do clone
    cloneTable.querySelectorAll('.class-collab-toggle').forEach((btn) => btn.remove());

    // Container off-screen (padrao Dashboard)
    tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-20000px';
    tempContainer.style.top = '0';
    tempContainer.style.width = `${larguraTabela + padding * 2}px`;
    tempContainer.style.padding = `${padding}px`;
    tempContainer.style.boxSizing = 'border-box';
    tempContainer.style.background = bgColor;
    tempContainer.style.overflow = 'visible';

    tempContainer.appendChild(cloneTable);
    document.body.appendChild(tempContainer);

    await new Promise((resolve) => setTimeout(resolve, 400));

    return await html2canvas(tempContainer, {
      backgroundColor: bgColor,
      useCORS: true,
      allowTaint: true,
      logging: false,
      imageTimeout: 15000,
      scale: Math.max(2, window.devicePixelRatio || 1),
      width: Math.ceil(tempContainer.scrollWidth),
      height: Math.ceil(tempContainer.scrollHeight),
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        clonedDoc.querySelectorAll('style').forEach((s) => {
          if (s.textContent && s.textContent.includes('color-mix')) {
            s.textContent = removerColorMix(s.textContent);
          }
        });
      },
    });
  } finally {
    if (tempContainer?.parentNode) tempContainer.parentNode.removeChild(tempContainer);
  }
}

async function compartilharClasse() {
  if (!classeTableRef.value || exportandoClasse.value) return;
  if (!classesOrdenadas.value.length) return;

  exportandoClasse.value = true;
  try {
    const canvas = await gerarCanvasClasse();
    if (canvas) baixarCanvas(canvas, nomeArquivoRelatorio('classes'));
  } catch (err) {
    console.error('Falha ao gerar imagem das classes:', err);
  } finally {
    exportandoClasse.value = false;
  }
}

// -- API usada pelo compartilhamento automatico --
async function gerarImagemCorredor() {
  const canvas = await gerarCanvasCorredor();
  return canvas ? canvasParaBlob(canvas) : null;
}

async function gerarImagemClasse() {
  const canvas = await gerarCanvasClasse();
  return canvas ? canvasParaBlob(canvas) : null;
}

const prontoParaCaptura = computed(() => !carregando.value && !refreshing.value);
const semDados = computed(
  () => !corredoresOrdenados.value.length && !classesOrdenadas.value.length,
);

const erroCaptura = ref("");
defineExpose({
  erroCaptura,
  gerarImagemCorredor,
  gerarImagemClasse,
  prontoParaCaptura,
  semDados,
});
</script>

<template>
  <!-- O overlay é fixo na viewport: no modo captura cobriria a tela real. -->
  <LoadingOverlay :show="!modoCaptura && (carregando || refreshing)" />
  <div class="grid gap-3">
    <div class="row reports-toolbar">
      <PeriodoSelector
        v-model="periodo"
        v-model:dataInicio="dataInicio"
        v-model:dataFim="dataFim"
        :loading="carregando || refreshing"
      />
      <select v-model="tipo" class="btn ghost" style="padding: 8px 14px">
        <option value="">Todos os tipos</option>
        <option value="ETIQUETA">Etiqueta</option>
        <option value="PRESENCA">Presença</option>
        <option value="RUPTURA">Ruptura</option>
      </select>
      <select
        v-if="auth.isSuperAdmin"
        v-model="lojaSelecionadaId"
        class="btn ghost"
        style="padding: 8px 14px; min-width: 240px"
        :disabled="carregandoLojas"
        @change="trocarLojaSelecionada"
      >
        <option value="">Todas as lojas</option>
        <option
          v-for="loja in lojasDisponiveis"
          :key="loja._id"
          :value="loja._id"
        >
          {{ loja.nome }}
        </option>
      </select>
      <span v-if="refreshing" class="badge dim reports-loading-pill">
        <span class="reports-loading-dot"></span>
        Atualizando...
      </span>
      <span v-if="auth.isSuperAdmin && erroLojas" class="badge bad">{{
        erroLojas
      }}</span>
      <RouterLink
        v-if="!modoCaptura"
        class="btn reports-performance-button"
        :to="{ name: 'desempenho-colaboradores', query: montarParamsRelatoriosAtivos() }"
      >
        <fa icon="chart-line" /> Desempenho dos colaboradores
      </RouterLink>
    </div>

    <Loader v-if="carregando" />

    <div
      v-else
      :class="['reports-content', { 'reports-refreshing': refreshing }]"
    >
      <div v-if="!possuiDados" class="empty">
        Não há dados suficientes para montar os relatórios desse período.
      </div>

      <template v-else>
        <section class="report-summary-grid">
          <article
            v-for="card in resumoOperacional"
            :key="card.titulo"
            class="card report-summary-card"
            :class="`tone-${card.tone}`"
          >
            <span class="report-summary-label">{{ card.titulo }}</span>
            <strong class="report-summary-value">{{ card.valor }}</strong>
            <span class="report-summary-detail">{{ card.detalhe }}</span>
          </article>
        </section>

        <section class="card report-panel">
          <div class="report-panel-head">
            <div>
              <h3 class="mt-0 mb-0">Relatório por corredor</h3>
              <p class="muted report-panel-copy">
                Lista todos os corredores auditados com conformidade, volume
                lido e custo de ruptura.
              </p>
            </div>
            <span class="badge dim"
              >{{
                formatarInteiro(corredoresOrdenados.length)
              }}
              corredores</span
            >
            <button
              class="btn ghost"
              :disabled="exportandoCorredor"
              :aria-busy="exportandoCorredor"
              title="Compartilhar relatório de corredores"
              @click="compartilharCorredor"
            >
              <fa
                :icon="exportandoCorredor ? 'spinner' : 'share-nodes'"
                :spin="exportandoCorredor"
              />
              Compartilhar
            </button>
          </div>

          <div ref="corredorGridRef" class="corridor-grid">
            <article
              v-for="item in corredoresOrdenados"
              :key="item.nome"
              class="corridor-card"
              :class="`status-${statusRelatorio(item).key}`"
              :style="estiloStatus(item)"
              @click="abrirOverlay(item, 'corredor')"
              @keydown.enter.prevent="abrirOverlay(item, 'corredor')"
              @keydown.space.prevent="abrirOverlay(item, 'corredor')"
              role="button"
              tabindex="0"
            >
              <div class="corridor-head">
                <div class="corridor-mark">
                  <fa icon="chart-bar" />
                </div>

                <div class="corridor-copy">
                  <div class="corridor-name">{{ item.nome }}</div>
                  <div class="corridor-rate">
                    {{ formatarPercentual(item.taxaConformidade, 2) }}
                  </div>
                </div>
              </div>

              <div class="corridor-progress">
                <span
                  :style="{
                    width:
                      Math.min(100, Math.max(0, item.taxaConformidade || 0)) +
                      '%',
                  }"
                ></span>
              </div>

              <div class="corridor-people">
                <div class="corridor-avatars">
                  <ColaboradorAvatar
                    v-for="(col, indice) in colaboradoresLimitados(item, 4)"
                    :key="`${item.nome}-${col.codigoExterno}-${col.nome}`"
                    class="corridor-avatar"
                    :style="{ zIndex: 10 - indice }"
                    :nome="col.nome"
                    :avatar-url="col.avatarUrl"
                    :size="32"
                    :font-size="12"
                    :title="col.nome"
                  />
                  <span
                    v-if="restantesColaboradores(item, 4) > 0"
                    class="corridor-avatar corridor-avatar-more"
                    :title="`Mais ${restantesColaboradores(item, 4)} colaboradores`"
                  >
                    +{{ restantesColaboradores(item, 4) }}
                  </span>
                </div>

                <span class="corridor-count">
                  <strong>{{ formatarInteiro(item.totalLidos) }}</strong>
                  /{{ formatarInteiro(item.totalItens) }}
                </span>
              </div>

              <div class="corridor-toggle muted">
                <fa icon="up-right-and-down-left-from-center" />
                Ver detalhes
              </div>
            </article>
          </div>
        </section>

        <section class="report-panorama-grid">
          <div class="card report-panel">
            <div class="report-panel-head">
              <div>
                <h3 class="mt-0 mb-0">Distribuição por situação</h3>
                <p class="muted report-panel-copy">
                  Resumo do volume de ocorrências por tipo dentro do período
                  filtrado.
                </p>
              </div>
              <span class="badge dim">{{ tipoAtivoLabel }}</span>
            </div>
            <AppChart
              type="bar"
              :data="chartSituacoes"
              :options="chartSituacoesOptions"
              :height="320"
            />
          </div>

          <div class="card report-panel">
            <div class="report-panel-head">
              <div>
                <h3 class="mt-0 mb-0">Classes com maior leitura</h3>
                <p class="muted report-panel-copy">
                  Panorama das classes mais movimentadas, comparando itens lidos
                  com desvios encontrados.
                </p>
              </div>
              <span class="badge dim">{{ periodoAtivoLabel }}</span>
            </div>
            <AppChart
              type="bar"
              :data="chartClasses"
              :options="chartClassesOptions"
              :height="320"
            />
          </div>
        </section>

        <section class="card report-panel">
          <div class="report-panel-head">
            <div>
              <h3 class="mt-0 mb-0">Relatório por classe</h3>
              <p class="muted report-panel-copy">
                Visão operacional completa das classes, priorizando os pontos
                com maior necessidade de ação.
              </p>
            </div>
            <span class="badge dim"
              >{{ formatarInteiro(classesOrdenadas.length) }} classes</span
            >
            <button
              class="btn ghost"
              :disabled="exportandoClasse"
              :aria-busy="exportandoClasse"
              title="Compartilhar relatório de classes"
              @click="compartilharClasse"
            >
              <fa
                :icon="exportandoClasse ? 'spinner' : 'share-nodes'"
                :spin="exportandoClasse"
              />
              Compartilhar
            </button>
          </div>

          <div ref="classeTableRef" class="table-wrap report-table-wrap">
            <table class="table report-table">
              <thead>
                <tr>
                  <th>Classe</th>
                  <th>Desempenho</th>
                  <th>Total itens</th>
                  <th>Itens lidos</th>
                  <th>Não conformes</th>
                  <th>Custo ruptura</th>
                  <th>Status</th>
                  <th>Colaboradores</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="item in classesOrdenadas" :key="item.nome">
                  <tr :style="estiloStatus(item)">
                    <td>
                      <div class="class-cell">
                        <strong>{{ item.nome }}</strong>
                        <span class="muted">{{ descricaoTipos(item) }}</span>
                      </div>
                    </td>
                    <td>
                      <div class="class-progress-wrap">
                        <div class="class-progress-bar">
                          <span
                            :style="{
                              width:
                                Math.min(
                                  100,
                                  Math.max(0, item.taxaConformidade || 0),
                                ) + '%',
                            }"
                          ></span>
                        </div>
                        <strong>{{
                          formatarPercentual(item.taxaConformidade, 1)
                        }}</strong>
                      </div>
                    </td>
                    <td>{{ formatarInteiro(item.totalItens) }}</td>
                    <td>{{ formatarInteiro(item.totalLidos) }}</td>
                    <td>{{ formatarInteiro(item.naoConformes) }}</td>
                    <td>{{ formatarMoeda(item.custoRuptura) }}</td>
                    <td>
                      <span
                        class="report-status-pill"
                        :class="`status-${statusRelatorio(item).key}`"
                      >
                        {{ statusRelatorio(item).label }}
                      </span>
                    </td>
                    <td>
                      <button
                        class="btn ghost class-collab-toggle"
                        @click="abrirOverlay(item, 'classe')"
                      >
                        <fa icon="up-right-and-down-left-from-center" />
                        Ver mais
                      </button>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </div>

    <Teleport to="body">
      <Transition name="detail-overlay" appear>
        <div
          v-if="detalheOverlay"
          class="global-overlay-backdrop"
          @click="fecharOverlay"
        >
          <div
            class="global-overlay-panel card glow"
            :style="estiloStatus(detalheOverlay)"
            @click.stop
          >
            <div class="global-overlay-hero">
              <div class="overlay-hero-mark">
                <fa icon="chart-bar" />
              </div>

              <div class="overlay-hero-copy">
                <div class="overlay-hero-tags">
                  <span class="overlay-kicker">
                    Relatório por
                    {{ tituloDimensao(detalheOverlay.dimensao) }}
                  </span>
                  <span
                    class="report-status-pill"
                    :class="`status-${statusRelatorio(detalheOverlay).key}`"
                  >
                    {{ statusRelatorio(detalheOverlay).label }}
                  </span>
                </div>
                <h3 class="mt-0 mb-0">{{ detalheOverlay.nome }}</h3>
                <p class="overlay-copy">
                  {{ descricaoTipos(detalheOverlay) }} · {{ periodoAtivoLabel }}
                </p>
              </div>

              <div class="overlay-hero-side">
                <button
                  class="overlay-close-btn"
                  type="button"
                  aria-label="Fechar detalhes"
                  @click="fecharOverlay"
                >
                  <fa icon="xmark" />
                </button>
                <strong class="overlay-hero-rate">{{
                  formatarPercentual(detalheOverlay.taxaConformidade, 2)
                }}</strong>
                <span class="overlay-hero-rate-label">{{ indicadorDetalhe }}</span>
              </div>

              <div class="overlay-hero-progress">
                <div class="overlay-hero-bar">
                  <span
                    :style="{
                      width: progressoLeitura(detalheOverlay) + '%',
                    }"
                  ></span>
                </div>
                <div class="overlay-hero-legend">
                  <span>
                    <strong>{{
                      formatarInteiro(detalheOverlay.totalLidos)
                    }}</strong>
                    {{ detalheOverlay.dimensao === "corredor" ? "lidos de" : "de" }}
                    {{ formatarInteiro(detalheOverlay.totalItens) }}
                    {{ detalheOverlay.dimensao === "corredor" ? "itens válidos" : "itens auditados" }}
                  </span>
                  <span>
                    {{ formatarPercentual(progressoLeitura(detalheOverlay), 1) }}
                    de cobertura
                  </span>
                </div>
              </div>
            </div>

            <div
              class="overlay-metrics-grid"
              :class="{ 'overlay-metrics-grid--corredor': detalheOverlay.dimensao === 'corredor' }"
            >
              <div class="overlay-metric-card tone-neutral">
                <span class="overlay-metric-label">
                  <fa icon="boxes-stacked" />
                  {{
                    detalheOverlay.dimensao === "corredor"
                      ? "Itens nesse corredor"
                      : "Total de itens"
                  }}
                </span>
                <strong class="overlay-metric-value">{{
                  formatarInteiro(detalheOverlay.totalItens)
                }}</strong>
              </div>

              <div class="overlay-metric-card tone-accent">
                <span class="overlay-metric-label">
                  <fa icon="clipboard-check" />
                  {{
                    detalheOverlay.dimensao === "corredor"
                      ? "Itens lidos"
                      : "Itens auditados"
                  }}
                </span>
                <strong class="overlay-metric-value">{{
                  formatarInteiro(detalheOverlay.totalLidos)
                }}</strong>
              </div>

              <div v-if="detalheOverlay.dimensao !== 'corredor'" class="overlay-metric-card tone-ok">
                <span class="overlay-metric-label">
                  <fa icon="check" />
                  Itens corretos
                </span>
                <strong class="overlay-metric-value">{{
                  formatarInteiro(detalheOverlay.conformes)
                }}</strong>
              </div>

              <div class="overlay-metric-card tone-warn">
                <span class="overlay-metric-label">
                  <fa icon="eye-slash" />
                  {{ detalheOverlay.dimensao === "corredor" ? "Itens não lidos" : "Pendentes de leitura" }}
                </span>
                <strong class="overlay-metric-value">{{
                  formatarInteiro(detalheOverlay.semLeitura)
                }}</strong>
              </div>

              <div class="overlay-metric-card tone-bad">
                <span class="overlay-metric-label">
                  <fa icon="arrow-trend-down" />
                  Custo de ruptura
                </span>
                <strong class="overlay-metric-value">{{
                  formatarMoeda(detalheOverlay.custoRuptura)
                }}</strong>
              </div>
            </div>

            <div class="overlay-factline">
              <span>
                <fa icon="calendar-check" />
                Última auditoria
                <strong>{{
                  formatarData(detalheOverlay.ultimaAuditoriaEm)
                }}</strong>
              </span>
              <span>
                <fa icon="users" />
                Colaboradores ativos
                <strong>{{
                  formatarInteiro(
                    detalheOverlay.totalColaboradores ||
                      detalheOverlay.colaboradores?.length ||
                      0,
                  )
                }}</strong>
              </span>
              <span>
                <fa icon="calendar" />
                Período
                <strong>{{ periodoAtivoLabel }}</strong>
              </span>
            </div>

            <div class="overlay-section overlay-collab-section">
              <div class="overlay-section-head overlay-section-head-between">
                <strong>
                  <fa icon="users" />
                  Colaboradores que leram neste
                  {{ tituloDimensao(detalheOverlay.dimensao) }}
                </strong>
                <span class="overlay-section-count">
                  {{
                    formatarInteiro(
                      detalheOverlay.totalColaboradores ||
                        detalheOverlay.colaboradores?.length ||
                        0,
                    )
                  }}
                </span>
              </div>

              <div
                v-if="!(detalheOverlay.colaboradores || []).length"
                class="overlay-empty"
              >
                Sem colaboradores com leitura registrada neste período.
              </div>

              <div v-else class="overlay-collab-grid">
                <article
                  v-for="(col, indice) in colaboradoresLimitados(
                    detalheOverlay,
                    12,
                  )"
                  :key="`${detalheOverlay.nome}-${col.codigoExterno}-${col.nome}`"
                  class="overlay-collab-card"
                  :class="`status-${statusColaborador(col).key}`"
                >
                  <div class="overlay-collab-head">
                    <div class="overlay-collab-portrait">
                      <ColaboradorAvatar
                        class="overlay-collab-avatar"
                        :nome="col.nome"
                        :avatar-url="col.avatarUrl"
                        :size="46"
                        :font-size="16"
                      />
                      <span v-if="indice < 3" class="overlay-collab-rank">
                        {{ indice + 1 }}
                      </span>
                    </div>

                    <div class="overlay-collab-copy">
                      <strong :title="col.nome">{{ col.nome }}</strong>
                      <span class="overlay-collab-code"
                        >#{{ col.codigoExterno || "-" }}</span
                      >
                    </div>

                    <span class="overlay-collab-rate">
                      {{ formatarPercentual(taxaColaborador(col), 1) }}
                      <small v-if="detalheOverlay.dimensao === 'corredor'">de cobertura</small>
                    </span>
                  </div>

                  <div class="overlay-collab-bar">
                    <span
                      :style="{ width: taxaColaborador(col) + '%' }"
                    ></span>
                  </div>

                  <div class="overlay-collab-stats">
                    <span class="overlay-stat-pill tone-accent">
                      <strong>{{ formatarInteiro(col.totalLidos) }}</strong>
                      lidos
                      <template v-if="detalheOverlay.dimensao === 'corredor'">
                        de {{ formatarInteiro(detalheOverlay.totalItens) }} válidos
                      </template>
                    </span>
                    <span v-if="detalheOverlay.dimensao !== 'corredor'" class="overlay-stat-pill tone-ok">
                      <strong>{{ formatarInteiro(col.conformes) }}</strong>
                      corretos
                    </span>
                  </div>
                </article>

                <span
                  v-if="restantesColaboradores(detalheOverlay, 12) > 0"
                  class="overlay-collab-card overlay-collab-more"
                >
                  +{{
                    formatarInteiro(restantesColaboradores(detalheOverlay, 12))
                  }}
                  colaboradores
                </span>
              </div>
            </div>

            <div
              v-if="detalheOverlay.dimensao === 'corredor'"
              class="overlay-section"
            >
              <div class="overlay-section-head overlay-section-head-between">
                <strong
                  ><fa icon="boxes-stacked" /> Produtos do corredor</strong
                >
                <span
                  v-if="detalheOverlay.semEstoqueIgnorados"
                  class="badge dim"
                >
                  {{ formatarInteiro(detalheOverlay.semEstoqueIgnorados) }} sem
                  estoque ignorados
                </span>
              </div>

              <div
                v-if="carregandoDetalheCorredor"
                class="muted reports-loading-pill"
              >
                <span class="reports-loading-dot"></span>
                Carregando produtos deste corredor...
              </div>

              <div v-else-if="erroDetalheCorredor" class="badge bad">
                {{ erroDetalheCorredor }}
              </div>

              <div v-else class="overlay-products-stack">
                <div
                  class="overlay-products-filters"
                  role="tablist"
                  aria-label="Filtro de leitura dos produtos do corredor"
                >
                  <button
                    class="overlay-products-filter"
                    :class="{ ativo: filtroProdutosCorredor === 'lidos' }"
                    type="button"
                    @click="filtroProdutosCorredor = 'lidos'"
                  >
                    {{ rotuloFiltroProdutosCorredor("lidos") }}
                    <span>{{
                      formatarInteiro(contagemProdutosCorredor.lidos)
                    }}</span>
                  </button>
                  <button
                    class="overlay-products-filter"
                    :class="{ ativo: filtroProdutosCorredor === 'nao-lidos' }"
                    type="button"
                    @click="filtroProdutosCorredor = 'nao-lidos'"
                  >
                    {{ rotuloFiltroProdutosCorredor("nao-lidos") }}
                    <span>{{
                      formatarInteiro(contagemProdutosCorredor.naoLidos)
                    }}</span>
                  </button>
                </div>

                <div class="overlay-products-head">
                  <h4 class="mt-0 mb-0">
                    {{ tituloProdutosCorredorAtivos() }}
                  </h4>
                  <span
                    class="report-status-pill"
                    :class="filtroProdutosCorredor === 'nao-lidos' ? 'status-warn' : 'status-good'"
                  >
                    {{ formatarInteiro(produtosCorredorFiltrados.length) }}
                  </span>
                </div>

                <div
                  v-if="!produtosCorredorFiltrados.length"
                  class="overlay-empty overlay-products-empty"
                >
                  {{ mensagemVaziaProdutosCorredor() }}
                </div>

                <div v-else class="overlay-products-list">
                  <article
                    v-for="produto in produtosCorredorFiltrados"
                    :key="`${filtroProdutosCorredor}-${produto._id}`"
                    class="overlay-product-card"
                    :class="classeCardProdutoRelatorio(produto)"
                  >
                    <div class="overlay-product-main">
                      <div class="overlay-product-title">
                        <span class="overlay-product-code">{{
                          produto.codigo
                        }}</span>
                        <strong>{{ produto.produto }}</strong>
                      </div>

                      <div class="overlay-product-meta">
                        <span class="overlay-product-stock">
                          <template v-if="Number.isFinite(produto.estoqueAtual)">
                            Estoque: <strong>{{ formatoQuantidadeEstoque.format(produto.estoqueAtual) }}</strong>
                          </template>
                          <template v-else>Estoque não informado</template>
                        </span>
                        <span class="overlay-product-person">
                          <ColaboradorAvatar
                            class="overlay-product-avatar"
                            :nome="produto.colaboradorNome"
                            :avatar-url="avatarDoProduto(produto)"
                            :size="22"
                            :font-size="9"
                          />
                          {{ produto.colaboradorNome }}
                        </span>
                        <span>{{ textoDiasSemVendaProduto(produto) }}</span>
                        <span v-if="produto.ultimaVendaEm"
                          >Última venda
                          {{ formatarData(produto.ultimaVendaEm) }}</span
                        >
                        <span v-if="produto.classeRaiz">{{
                          produto.classeRaiz
                        }}</span>
                        <span v-if="produto.setor">{{ produto.setor }}</span>
                      </div>
                    </div>
                    <div class="overlay-product-side">
                      <span
                        class="badge"
                        :class="classeBadgeProdutoRelatorio(produto)"
                      >
                        {{ textoLeituraProdutoRelatorio(produto) }}
                      </span>
                      <span
                        class="badge"
                        :class="classeBadgeProdutoRelatorio(produto)"
                      >
                        {{ produto.situacao }}
                      </span>
                      <small v-if="produto.auditadoEm" class="muted">
                        {{ formatarData(produto.auditadoEm) }}
                      </small>
                    </div>
                  </article>
                </div>
              </div>
            </div>

          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.reports-toolbar {
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}
.reports-performance-button { margin-left: auto; }

.reports-content {
  display: grid;
  gap: 16px;
  transition:
    opacity 0.2s ease,
    filter 0.2s ease;
}

.reports-refreshing {
  opacity: 0.58;
  filter: blur(1.4px);
  pointer-events: none;
}

.reports-loading-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.reports-loading-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: var(--primary);
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 45%, transparent);
  animation: reportsPulse 0.95s ease-out infinite;
}

@keyframes reportsPulse {
  0% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 42%, transparent);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 10px color-mix(in srgb, var(--primary) 0%, transparent);
  }
  100% {
    transform: scale(0.92);
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 0%, transparent);
  }
}

.report-summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
}

.report-summary-card {
  position: relative;
  overflow: hidden;
  display: grid;
  gap: 8px;
  min-height: 132px;
  background: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.06),
    rgba(255, 255, 255, 0.02)
  );
}

.report-summary-card::after {
  content: "";
  position: absolute;
  inset: auto -28px -44px auto;
  width: 120px;
  height: 120px;
  border-radius: 999px;
  background: var(--summary-glow, rgba(124, 92, 255, 0.16));
  filter: blur(6px);
}

.report-summary-card.tone-primary {
  --summary-glow: rgba(124, 92, 255, 0.18);
}
.report-summary-card.tone-accent {
  --summary-glow: rgba(34, 211, 238, 0.18);
}
.report-summary-card.tone-success {
  --summary-glow: rgba(34, 197, 94, 0.18);
}
.report-summary-card.tone-info {
  --summary-glow: rgba(91, 140, 255, 0.18);
}
.report-summary-card.tone-warning {
  --summary-glow: rgba(245, 158, 11, 0.2);
}

.report-summary-label,
.report-summary-value,
.report-summary-detail {
  position: relative;
  z-index: 1;
}

.report-summary-label {
  color: var(--text-dim);
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 700;
}

.report-summary-value {
  font-size: clamp(24px, 3vw, 32px);
  line-height: 1;
}

.report-summary-detail {
  color: var(--text-dim);
  font-size: 13px;
}

.report-panorama-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.report-panel {
  display: grid;
  gap: 18px;
}

.report-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.report-panel-copy {
  margin: 6px 0 0;
  font-size: 13px;
}

.corridor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
}

.corridor-card {
  --report-accent: var(--primary);
  --report-accent-soft: rgba(124, 92, 255, 0.14);
  position: relative;
  overflow: hidden;
  display: grid;
  gap: 10px;
  padding: 14px;
  border-radius: 20px;
  border: 1px solid color-mix(in srgb, var(--report-accent) 28%, var(--border));
  background: linear-gradient(
    180deg,
    var(--report-accent-soft),
    rgba(255, 255, 255, 0.02)
  );
  box-shadow: var(--shadow-sm);
  cursor: pointer;
}

.corridor-card:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--report-accent) 70%, white);
  outline-offset: 2px;
}

.corridor-card::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: var(--report-accent);
}

.corridor-head {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.corridor-mark {
  width: 54px;
  height: 54px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.62);
  color: var(--report-accent);
  font-size: 22px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
}

.corridor-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.corridor-name {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.corridor-rate {
  color: var(--report-accent);
  font-size: clamp(20px, 2.4vw, 32px);
  line-height: 1;
  font-weight: 800;
}

.corridor-progress,
.class-progress-bar {
  height: 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.24);
  overflow: hidden;
}

.corridor-progress span,
.class-progress-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--report-accent);
}

.corridor-people {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.corridor-avatars {
  display: flex;
  align-items: center;
  min-width: 0;
}

.corridor-avatars :deep(.corridor-avatar) {
  border: 2px solid color-mix(in srgb, var(--report-accent) 12%, var(--bg-1));
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.18);
  flex: none;
}

.corridor-avatars :deep(.corridor-avatar + .corridor-avatar) {
  margin-left: -11px;
}

.corridor-avatar-more {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  font-size: 11px;
  font-weight: 800;
  color: var(--report-accent);
  background: color-mix(in srgb, var(--report-accent) 18%, var(--bg-1));
}

.corridor-count {
  font-size: 15px;
  color: var(--text-dim);
  white-space: nowrap;
}

.corridor-count strong {
  color: var(--report-accent);
  font-size: 19px;
  font-weight: 800;
}

.corridor-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  width: fit-content;
}

.class-collab-toggle {
  padding: 6px 10px;
  font-size: 12px;
}

.global-overlay-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: grid;
  place-items: center;
  padding: 20px;
  background:
    radial-gradient(
      1100px 680px at 50% -10%,
      color-mix(in srgb, var(--report-accent) 18%, transparent),
      transparent 60%
    ),
    rgba(4, 8, 22, 0.74);
  backdrop-filter: blur(10px);
}

.global-overlay-panel {
  --overlay-surface: rgba(255, 255, 255, 0.05);
  --overlay-surface-strong: rgba(255, 255, 255, 0.09);
  --overlay-line: rgba(255, 255, 255, 0.12);
  position: relative;
  overflow: hidden;
  width: min(1020px, 96vw);
  max-height: min(86vh, 860px);
  overflow: auto;
  display: grid;
  gap: 18px;
  padding: 22px;
  border-radius: 26px;
  border: 1px solid color-mix(in srgb, var(--report-accent) 32%, var(--border));
  background:
    linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.06),
      rgba(255, 255, 255, 0.02)
    ),
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--bg-2) 92%, var(--report-accent-soft)),
      var(--bg-1)
    );
  box-shadow: var(--shadow-lg);
}

.global-overlay-panel::before {
  content: "";
  position: absolute;
  inset: -30% auto auto -10%;
  width: 300px;
  height: 300px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--report-accent) 16%, transparent);
  filter: blur(26px);
  pointer-events: none;
}

.global-overlay-panel::after {
  content: "";
  position: absolute;
  inset: auto -10% -34% auto;
  width: 260px;
  height: 260px;
  border-radius: 999px;
  background: rgba(34, 211, 238, 0.08);
  filter: blur(30px);
  pointer-events: none;
}

.global-overlay-hero,
.overlay-metrics-grid,
.overlay-factline,
.overlay-section {
  position: relative;
  z-index: 1;
}

.global-overlay-hero {
  display: grid;
  grid-template-columns: 74px minmax(0, 1fr) auto;
  gap: 16px 18px;
  align-items: start;
}

.overlay-hero-mark {
  width: 74px;
  height: 74px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  color: white;
  font-size: 28px;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--report-accent) 72%, white),
    var(--report-accent)
  );
  box-shadow: 0 16px 34px
    color-mix(in srgb, var(--report-accent) 28%, transparent);
}

.overlay-hero-copy {
  display: grid;
  gap: 8px;
  align-content: start;
}

.overlay-hero-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.overlay-kicker {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.overlay-hero-copy h3 {
  font-size: clamp(26px, 3.6vw, 36px);
  line-height: 1.04;
  letter-spacing: -0.03em;
}

.overlay-hero-side {
  display: grid;
  gap: 2px;
  justify-items: end;
  align-content: start;
}

.overlay-hero-rate {
  font-size: clamp(30px, 4vw, 44px);
  line-height: 1;
  color: var(--report-accent);
  letter-spacing: -0.02em;
}

.overlay-hero-rate-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.overlay-close-btn {
  width: 34px;
  height: 34px;
  margin-bottom: 8px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  border: 1px solid var(--overlay-line);
  background: var(--overlay-surface);
  color: var(--text-dim);
  font-size: 15px;
  cursor: pointer;
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease;
}

.overlay-close-btn:hover {
  color: var(--text);
  border-color: color-mix(in srgb, var(--danger) 45%, var(--overlay-line));
  background: rgba(239, 68, 68, 0.14);
}

.overlay-hero-progress {
  grid-column: 1 / -1;
  display: grid;
  gap: 8px;
}

.overlay-hero-bar {
  height: 10px;
  border-radius: 999px;
  background: var(--overlay-surface-strong);
  overflow: hidden;
}

.overlay-hero-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--report-accent) 62%, white),
    var(--report-accent)
  );
  transition: width 0.3s ease;
}

.overlay-hero-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--text-dim);
}

.overlay-hero-legend strong {
  color: var(--text);
}

.overlay-metrics-grid {
  display: grid;
  grid-template-columns: repeat(var(--metric-columns, 5), minmax(0, 1fr));
  gap: 10px;
}

.overlay-metrics-grid--corredor {
  --metric-columns: 4;
}

.overlay-metric-card,
.overlay-section {
  background: var(--overlay-surface);
  border: 1px solid var(--overlay-line);
  border-radius: 18px;
  padding: 14px;
}

.overlay-metric-card {
  display: grid;
  gap: 8px;
  align-content: start;
  border-top: 3px solid var(--metric-tone, var(--report-accent));
}

.overlay-metric-card.tone-neutral {
  --metric-tone: var(--text-mute);
}

.overlay-metric-card.tone-accent {
  --metric-tone: var(--report-accent);
}

.overlay-metric-card.tone-ok {
  --metric-tone: var(--success);
}

.overlay-metric-card.tone-warn {
  --metric-tone: var(--warning);
}

.overlay-metric-card.tone-bad {
  --metric-tone: var(--danger);
}

.overlay-metric-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-dim);
  font-weight: 700;
  line-height: 1.25;
}

.overlay-metric-label svg {
  color: var(--metric-tone, var(--report-accent));
  font-size: 12px;
  flex: none;
}

.overlay-metric-value {
  font-size: 20px;
  line-height: 1.1;
}

.overlay-factline {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  padding: 0 4px;
  font-size: 13px;
  color: var(--text-dim);
}

.overlay-factline span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.overlay-factline svg {
  color: var(--report-accent);
}

.overlay-factline strong {
  color: var(--text);
}

.overlay-section {
  display: grid;
  gap: 12px;
}

.overlay-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.overlay-section-head svg {
  color: var(--report-accent);
}

.overlay-section-head-between {
  justify-content: space-between;
  flex-wrap: wrap;
}

.overlay-section-count {
  min-width: 30px;
  padding: 3px 10px;
  border-radius: 999px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--report-accent);
  background: color-mix(in srgb, var(--report-accent) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--report-accent) 30%, transparent);
}

.overlay-empty {
  padding: 6px 0;
  font-size: 13px;
  color: var(--text-dim);
}

.overlay-products-stack {
  display: grid;
  gap: 14px;
}

.overlay-products-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.overlay-products-filter {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--border) 84%, transparent);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-dim);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease;
}

.overlay-products-filter:hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--report-accent) 28%, var(--border));
}

.overlay-products-filter.ativo {
  color: var(--text);
  border-color: color-mix(in srgb, var(--report-accent) 34%, var(--border));
  background: color-mix(in srgb, var(--report-accent-soft) 64%, transparent);
}

.overlay-products-filter span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: var(--text);
}

.overlay-products-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.overlay-products-list {
  display: grid;
  gap: 10px;
  max-height: 340px;
  overflow: auto;
  padding-right: 4px;
}

.overlay-products-empty {
  padding: 8px 0;
  font-size: 13px;
}

.overlay-product-card {
  --product-tone: var(--text-mute);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid var(--overlay-line);
  border-left: 3px solid var(--product-tone);
  background: var(--overlay-surface-strong);
}

.overlay-product-card.lido {
  --product-tone: var(--success);
}

.overlay-product-card.nao-lido {
  --product-tone: var(--warning);
}

.overlay-product-main {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.overlay-product-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.overlay-product-title strong {
  overflow-wrap: anywhere;
}

.overlay-product-code {
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--text-dim);
  background: var(--overlay-surface);
  border: 1px solid var(--overlay-line);
}

.overlay-product-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 12px;
  color: var(--text-dim);
}

.overlay-product-stock strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.overlay-product-person {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--text);
}

.overlay-product-person :deep(.overlay-product-avatar) {
  border: 1px solid var(--overlay-line);
}

.overlay-product-side .badge {
  border: none;
  background: #64748b;
  color: #ffffff;
}

.overlay-product-side .badge.ok {
  background: #15803d;
  color: #ffffff;
}

.overlay-product-side .badge.warn {
  background: #f59e0b;
  color: #26200a;
}

.overlay-product-side .badge.bad {
  background: #b91c1c;
  color: #ffffff;
}

.overlay-product-side {
  display: grid;
  justify-items: end;
  align-content: start;
  gap: 6px;
}

.overlay-collab-section {
  background: color-mix(in srgb, var(--report-accent) 7%, var(--overlay-surface));
  border-color: color-mix(in srgb, var(--report-accent) 22%, var(--overlay-line));
}

.overlay-collab-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(268px, 1fr));
  gap: 10px;
}

.overlay-collab-card {
  --collab-tone: var(--report-accent);
  display: grid;
  gap: 10px;
  align-content: start;
  padding: 12px;
  border-radius: 16px;
  background: var(--overlay-surface-strong);
  border: 1px solid var(--overlay-line);
  border-left: 3px solid var(--collab-tone);
  min-width: 0;
}

.overlay-collab-card.status-excellent {
  --collab-tone: var(--success);
}

.overlay-collab-card.status-good {
  --collab-tone: var(--primary-2);
}

.overlay-collab-card.status-warn {
  --collab-tone: var(--warning);
}

.overlay-collab-card.status-critical {
  --collab-tone: var(--danger);
}

.overlay-collab-head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.overlay-collab-portrait {
  position: relative;
  flex: none;
  line-height: 0;
}

.overlay-collab-portrait :deep(.overlay-collab-avatar) {
  border: 2px solid color-mix(in srgb, var(--collab-tone) 55%, transparent);
}

.overlay-collab-rank {
  position: absolute;
  right: -4px;
  bottom: -4px;
  min-width: 19px;
  height: 19px;
  padding: 0 4px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 800;
  line-height: 1;
  color: white;
  background: var(--collab-tone);
  border: 2px solid var(--bg-2);
}

.overlay-collab-copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.overlay-collab-copy strong {
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overlay-collab-code {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-mute);
}

.overlay-collab-rate {
  font-size: 16px;
  font-weight: 800;
  color: var(--collab-tone);
  white-space: nowrap;
}

.overlay-collab-rate small {
  display: block;
  color: var(--text-dim);
  font-size: 10px;
  font-weight: 600;
  text-align: right;
}

.overlay-collab-bar {
  height: 6px;
  border-radius: 999px;
  background: var(--overlay-surface);
  overflow: hidden;
}

.overlay-collab-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--collab-tone);
}

.overlay-collab-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.overlay-stat-pill {
  --pill-tone: var(--text-dim);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-dim);
  background: color-mix(in srgb, var(--pill-tone) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--pill-tone) 26%, transparent);
}

.overlay-stat-pill strong {
  color: var(--pill-tone);
  font-size: 12px;
  font-weight: 800;
}

.overlay-stat-pill.tone-accent {
  --pill-tone: var(--report-accent);
}

.overlay-stat-pill.tone-ok {
  --pill-tone: var(--success);
}

.overlay-collab-more {
  place-content: center;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-dim);
  border-left-color: var(--overlay-line);
}

.overlay-copy {
  margin: 0;
  font-size: 13px;
  color: var(--text-dim);
}

.report-status-pill {
  width: fit-content;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  border: 1px solid currentColor;
}

.report-status-pill.status-excellent {
  background: rgba(34, 197, 94, 0.14);
  color: #22c55e;
}

.report-status-pill.status-good {
  background: rgba(79, 156, 240, 0.16);
  color: #4f9cf0;
}

.report-status-pill.status-warn {
  background: rgba(245, 158, 11, 0.16);
  color: #f59e0b;
}

.report-status-pill.status-critical {
  background: rgba(239, 68, 68, 0.14);
  color: #ef4444;
}

.report-table-wrap {
  overflow-x: auto;
}

.report-table tbody tr {
  transition: background-color 0.18s ease;
}

.report-table tbody tr:hover {
  background: color-mix(in srgb, var(--report-accent-soft) 70%, transparent);
}

.class-cell {
  display: grid;
  gap: 4px;
}

.class-progress-wrap {
  display: grid;
  gap: 8px;
  min-width: 160px;
}

.class-progress-wrap strong {
  font-size: 13px;
}

[data-theme="light"] .report-summary-card {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.94),
    rgba(255, 255, 255, 0.82)
  );
}

[data-theme="light"] .corridor-card {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.95),
    color-mix(in srgb, var(--report-accent-soft) 52%, white)
  );
}

[data-theme="light"] .global-overlay-backdrop {
  background: rgba(28, 36, 61, 0.36);
}

[data-theme="light"] .global-overlay-panel {
  background: linear-gradient(
    180deg,
    color-mix(in srgb, white 91%, var(--report-accent-soft)),
    white
  );
}

[data-theme="light"] .global-overlay-panel {
  --overlay-surface: rgba(255, 255, 255, 0.82);
  --overlay-surface-strong: rgba(240, 245, 255, 0.92);
  --overlay-line: rgba(62, 84, 146, 0.16);
}

[data-theme="light"] .report-status-pill.status-excellent {
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
}

[data-theme="light"] .report-status-pill.status-good {
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
}

[data-theme="light"] .report-status-pill.status-warn {
  background: rgba(217, 119, 6, 0.14);
  color: #b45309;
}

[data-theme="light"] .report-status-pill.status-critical {
  background: rgba(220, 38, 38, 0.12);
  color: #b91c1c;
}

[data-theme="light"] .overlay-products-filter {
  background: rgba(255, 255, 255, 0.78);
}

.detail-overlay-enter-active,
.detail-overlay-leave-active {
  transition: opacity 0.28s ease;
}

.detail-overlay-enter-active .global-overlay-panel,
.detail-overlay-leave-active .global-overlay-panel {
  transition:
    transform 0.34s cubic-bezier(0.21, 1, 0.32, 1),
    opacity 0.34s ease,
    filter 0.34s ease;
}

.detail-overlay-enter-from,
.detail-overlay-leave-to {
  opacity: 0;
}

.detail-overlay-enter-from .global-overlay-panel,
.detail-overlay-leave-to .global-overlay-panel {
  opacity: 0;
  transform: translateY(18px) scale(0.96);
  filter: blur(10px);
}

[data-theme="light"] .corridor-mark {
  background: rgba(231, 237, 255, 0.88);
}

@media (max-width: 1080px) {
  .report-panorama-grid {
    grid-template-columns: 1fr;
  }

  .overlay-metrics-grid {
    grid-template-columns: repeat(var(--metric-columns-medium, 3), minmax(0, 1fr));
  }

  .overlay-metrics-grid--corredor {
    --metric-columns-medium: 2;
  }
}

@media (max-width: 720px) {
  .global-overlay-backdrop {
    padding: 10px;
  }

  .global-overlay-panel {
    width: 100%;
    max-height: 92vh;
    padding: 12px;
  }

  .global-overlay-hero {
    grid-template-columns: 1fr;
  }

  .overlay-hero-side {
    justify-items: start;
  }

  .overlay-metrics-grid {
    grid-template-columns: 1fr 1fr;
  }

  .overlay-hero-legend {
    flex-direction: column;
    gap: 2px;
  }

  .overlay-products-filters {
    flex-direction: column;
  }

  .overlay-product-card {
    grid-template-columns: 1fr;
  }

  .overlay-product-side {
    justify-items: start;
  }
}
</style>
