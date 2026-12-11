<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import axios from "axios";
import { API_BASE } from "@/utils/apiBase";
import DispositivoCard from "@/components/DispositivoCard.vue";
import DispositivoIlustracao from "@/components/DispositivoIlustracao.vue";
import "@/styles/dispositivos.css";

const route = useRoute();
const chave = computed(() => route.hash.slice(1));
const cliente = axios.create({ baseURL: API_BASE, timeout: 15_000 });
const loja = ref("");
const token = ref("");
const nome = ref("");
const matricula = ref("");
const precisaNome = ref(false);
const nomeCadastro = ref("");
const coletores = ref([]);
const busca = ref("");
const erro = ref("");
const mensagem = ref("");
const ocupando = ref(false);
const abrindo = ref(true);
const chaveValida = ref(false);
const dialogo = ref(null);
const selecionado = ref(null);
const matriculaInput = ref(null);
const nomeInput = ref(null);
let ciclo = 0;
let atualizacao = 0;
let timer;

const meuColetor = computed(() => coletores.value.find((item) => item.comigo));
const disponiveis = computed(() => coletores.value.filter((item) => item.status === "LIVRE").length);
const visiveis = computed(() => {
  const termo = busca.value.trim();
  return coletores.value.filter((item) => !termo || numero(item.base).includes(termo) || String(item.base) === termo);
});

function numero(base) { return String(base).padStart(2, "0"); }

function opcoes(chaveAtual = chave.value, sessao = token.value) {
  return {
    headers: {
      "X-Acesso-Coletores": chaveAtual,
      ...(sessao && { Authorization: `Bearer ${sessao}` }),
    },
  };
}

function textoErro(error, reserva) {
  return error.response?.data?.error || reserva;
}

function reiniciarIdentificacao() {
  precisaNome.value = false;
  nomeCadastro.value = "";
  erro.value = "";
  nextTick(() => matriculaInput.value?.focus());
}

function sair() {
  ++atualizacao;
  sessionStorage.removeItem(`na_coletores_${chave.value}`);
  token.value = "";
  coletores.value = [];
  nome.value = "";
  matricula.value = "";
  busca.value = "";
  mensagem.value = "";
  reiniciarIdentificacao();
}

async function carregarPainel({ silencioso = false } = {}) {
  if (!token.value) return;
  const id = ++atualizacao;
  try {
    const { data } = await cliente.get("/coletores", opcoes());
    if (id !== atualizacao) return;
    nome.value = data.nome;
    coletores.value = data.items;
  } catch (error) {
    if (id !== atualizacao) return;
    if (error.response?.status === 401) {
      sair();
      erro.value = "Entre novamente para continuar.";
    } else if (!silencioso || !coletores.value.length) {
      erro.value = textoErro(error, "Não foi possível consultar os coletores agora.");
    }
  }
}

async function abrirPagina(chaveAtual) {
  const id = ++ciclo;
  ++atualizacao;
  token.value = "";
  coletores.value = [];
  nome.value = "";
  loja.value = "";
  matricula.value = "";
  busca.value = "";
  mensagem.value = "";
  ocupando.value = false;
  if (dialogo.value?.open) dialogo.value.close();
  reiniciarIdentificacao();
  abrindo.value = true;
  chaveValida.value = false;
  try {
    if (!chaveAtual) {
      erro.value = "Abra o link dos coletores compartilhado pela sua loja.";
      return;
    }
    const { data } = await cliente.get("/coletores/loja", opcoes(chaveAtual, ""));
    if (id !== ciclo) return;
    chaveValida.value = true;
    loja.value = data.nome;
    token.value = sessionStorage.getItem(`na_coletores_${chaveAtual}`) || "";
    if (token.value) await carregarPainel();
  } catch (error) {
    if (id === ciclo) erro.value = textoErro(error, "Não foi possível abrir a página de coletores.");
  } finally {
    if (id === ciclo) abrindo.value = false;
  }
}

async function entrar() {
  if (ocupando.value || !matricula.value.trim()) return;
  const id = ciclo;
  ocupando.value = true;
  erro.value = "";
  try {
    const { data } = await cliente.post("/coletores/sessao", {
      matricula: matricula.value,
      ...(precisaNome.value && { nome: nomeCadastro.value }),
    }, opcoes());
    if (id !== ciclo) return;
    if (data.precisaNome) {
      precisaNome.value = true;
      await nextTick();
      nomeInput.value?.focus();
      return;
    }
    token.value = data.token;
    sessionStorage.setItem(`na_coletores_${chave.value}`, data.token);
    await carregarPainel();
  } catch (error) {
    if (id === ciclo) erro.value = textoErro(error, "Não foi possível entrar.");
  } finally {
    if (id === ciclo) ocupando.value = false;
  }
}

function confirmar(item) {
  selecionado.value = item;
  dialogo.value?.showModal();
}

async function registrar() {
  const item = selecionado.value;
  if (!item || ocupando.value) return;
  const id = ciclo;
  const acao = item.comigo ? "devolver" : "retirar";
  const sessao = token.value;
  ++atualizacao;
  ocupando.value = true;
  erro.value = "";
  mensagem.value = "";
  dialogo.value?.close();
  try {
    const { data } = await cliente.patch(`/coletores/${item.base}/${acao}`, { revision: item.revision }, opcoes());
    if (id !== ciclo || token.value !== sessao) return;
    coletores.value = coletores.value.map((atual) => atual.base === data.base ? data : atual);
    mensagem.value = `Coletor ${numero(data.base)} ${item.comigo ? "devolvido" : "retirado"}.`;
  } catch (error) {
    if (id !== ciclo || token.value !== sessao) return;
    if (error.response?.status === 401) {
      sair();
      erro.value = "Entre novamente para continuar.";
      return;
    }
    erro.value = textoErro(error, "Não foi possível registrar a movimentação.");
    await carregarPainel({ silencioso: true });
  } finally {
    if (id === ciclo) ocupando.value = false;
  }
}

watch(chave, abrirPagina, { immediate: true });
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden && token.value && !ocupando.value) carregarPainel({ silencioso: true });
  }, 12_000);
});
onBeforeUnmount(() => {
  ++ciclo;
  ++atualizacao;
  clearInterval(timer);
});
</script>

<template>
  <main class="coletor-portal" :class="{ 'coletor-portal--acesso': !token }" data-theme="light">
    <section v-if="!token" class="portal-acesso" aria-labelledby="titulo-portal">
      <header class="portal-acesso-cabecalho">
        <div class="portal-acesso-identidade">
          <div class="portal-acesso-marca"><fa icon="bolt" aria-hidden="true" /> Flashrub</div>
          <h1 id="titulo-portal">Coletores da loja</h1>
          <p v-if="loja"><fa icon="store" aria-hidden="true" /> {{ loja }}</p>
        </div>
        <div class="portal-acesso-arte" aria-hidden="true">
          <DispositivoIlustracao />
        </div>
      </header>

      <div class="portal-login">
        <p v-if="abrindo" class="portal-carregando" role="status">Abrindo página da loja…</p>
        <template v-else-if="chaveValida">
          <h2>{{ precisaNome ? "Informe seu nome" : "Entre com sua matrícula" }}</h2>
          <p v-if="!precisaNome">Acesse as opções de retirada e devolução.</p>
          <p v-else>A matrícula <strong>{{ matricula }}</strong> ainda não tem acesso aos coletores desta loja.</p>
          <p v-if="erro" class="portal-alerta" role="alert">{{ erro }}</p>

          <form v-if="!precisaNome" class="portal-form" @submit.prevent="entrar">
            <label for="coletor-matricula">Matrícula</label>
            <input id="coletor-matricula" ref="matriculaInput" v-model.trim="matricula" autocomplete="username" maxlength="40" required />
            <button class="portal-primario" :disabled="ocupando">
              {{ ocupando ? "Consultando…" : "Continuar" }}
              <fa icon="arrow-right" aria-hidden="true" />
            </button>
          </form>
          <form v-else class="portal-form" @submit.prevent="entrar">
            <label for="coletor-nome">Nome</label>
            <input id="coletor-nome" ref="nomeInput" v-model.trim="nomeCadastro" autocomplete="name" minlength="2" maxlength="100" required />
            <button class="portal-primario" :disabled="ocupando">
              {{ ocupando ? "Entrando…" : "Entrar" }}
              <fa icon="arrow-right" aria-hidden="true" />
            </button>
            <button type="button" class="portal-secundario portal-outra-matricula" :disabled="ocupando" @click="reiniciarIdentificacao">Usar outra matrícula</button>
          </form>
        </template>
        <p v-else-if="erro" class="portal-alerta" role="alert">{{ erro }}</p>
      </div>
    </section>

    <template v-else>
      <header class="portal-cabecalho">
        <span class="portal-marca"><fa icon="mobile-screen-button" aria-hidden="true" /></span>
        <div>
          <h1>Coletores da loja</h1>
          <p v-if="loja">{{ loja }}</p>
        </div>
        <button class="portal-secundario portal-sair" :disabled="ocupando" @click="sair">
          Trocar colaborador
        </button>
      </header>

      <p v-if="erro" class="portal-alerta" role="alert">{{ erro }}</p>
      <p v-if="mensagem" class="portal-sucesso" role="status">{{ mensagem }}</p>
      <section v-if="meuColetor" class="portal-emprestimo">
        <div>
          <p>Com você</p>
          <h2>Coletor {{ numero(meuColetor.base) }}</h2>
        </div>
        <button class="portal-primario" :disabled="ocupando" @click="confirmar(meuColetor)">Devolver coletor</button>
      </section>
      <section class="portal-painel portal-lista" aria-labelledby="titulo-coletores">
        <div class="portal-lista-topo">
          <div>
            <h2 id="titulo-coletores">Escolha o número do coletor</h2>
            <p>{{ nome ? nome + ' · ' : '' }}{{ disponiveis }} {{ disponiveis === 1 ? 'disponível' : 'disponíveis' }}</p>
          </div>
          <button type="button" class="portal-secundario" :disabled="ocupando" @click="carregarPainel()">Atualizar status</button>
        </div>
        <label class="portal-busca" for="coletor-busca">Buscar pelo número
          <input id="coletor-busca" v-model.trim="busca" type="search" inputmode="numeric" placeholder="Ex.: 07" />
        </label>
        <p v-if="!coletores.length">Aguardando os dados da loja.</p>
        <p v-else-if="!visiveis.length">Nenhum coletor encontrado.</p>
        <ul v-else class="portal-grade devices-page">
          <li v-for="item in visiveis" :key="item.base">
            <DispositivoCard :item="item" autoatendimento :salvando="ocupando"
              :retirada-bloqueada="!!meuColetor" @movimentar="confirmar" />
          </li>
        </ul>
      </section>
    </template>

    <dialog ref="dialogo" class="portal-confirmacao" aria-labelledby="coletor-confirmacao-titulo" @close="selecionado = null">
      <form v-if="selecionado" @submit.prevent="registrar">
        <h2 id="coletor-confirmacao-titulo">{{ selecionado.comigo ? 'Devolver' : 'Retirar' }} coletor {{ numero(selecionado.base) }}</h2>
        <p>{{ selecionado.comigo ? 'Coloque o coletor na base antes de confirmar.' : 'Confira se o número na etiqueta do coletor corresponde ao número na tela.' }}</p>
        <div class="portal-dialogo-acoes">
          <button type="button" class="portal-secundario" autofocus @click="dialogo.close()">Cancelar</button>
          <button class="portal-primario">{{ selecionado.comigo ? 'Confirmar devolução' : 'Confirmar retirada' }}</button>
        </div>
      </form>
    </dialog>
  </main>
</template>

<style scoped>
.coletor-portal {
  --portal-ink: #1b273d;
  --portal-muted: #526782;
  --portal-line: #cbd8e8;
  --portal-accent: #4539a8;
  --portal-surface: #fff;
  --portal-wash: #edf3fc;
  min-height: 100svh;
  padding: clamp(18px, 4vw, 44px) max(16px, calc((100% - 1060px) / 2)) 48px;
  background: var(--portal-wash);
  color: var(--portal-ink);
  color-scheme: light;
}
.portal-cabecalho, .portal-lista-topo, .portal-emprestimo, .portal-dialogo-acoes {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.portal-cabecalho { margin-bottom: 24px; }
.portal-cabecalho h1 { margin: 0; font-size: clamp(22px, 4vw, 32px); }
.portal-cabecalho p, .portal-lista-topo p, .portal-emprestimo p { margin: 4px 0 0; }
.portal-marca {
  display: grid;
  place-items: center;
  flex: 0 0 46px;
  height: 46px;
  border-radius: 12px;
  background: #e3e4fa;
  color: var(--portal-accent);
  font-size: 20px;
}
.portal-sair { margin-inline-start: auto; }
.portal-painel, .portal-emprestimo, .portal-confirmacao {
  background: var(--portal-surface);
  border: 1px solid var(--portal-line);
  border-radius: 16px;
  padding: clamp(16px, 3vw, 26px);
}
.coletor-portal--acesso {
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 24px max(16px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
}
.portal-acesso {
  width: min(100%, 480px);
  border: 1px solid var(--portal-line);
  border-radius: 24px;
  overflow: hidden;
  background: var(--portal-surface);
  box-shadow: 0 16px 45px #23376417;
}
.portal-acesso-cabecalho {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(82px, 25vw, 112px);
  align-items: center;
  gap: 8px;
  padding: clamp(20px, 6vw, 30px);
  background: #20294b;
  color: #f8faff;
}
.portal-acesso-cabecalho::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    radial-gradient(circle at 85% 65%, #687bcd66, transparent 47%),
    repeating-linear-gradient(0deg, #dbe8ff13 0 1px, transparent 1px 26px),
    repeating-linear-gradient(90deg, #dbe8ff13 0 1px, transparent 1px 26px);
  mask-image: linear-gradient(90deg, transparent 50%, #000);
}
.portal-acesso-identidade { min-width: 0; overflow-wrap: anywhere; }
.portal-acesso-marca {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 700;
  color: #dbe4ff;
}
.portal-acesso-marca svg { color: #aabaff; }
.portal-acesso-cabecalho h1 {
  max-width: 12ch;
  margin: 11px 0 0;
  font-size: clamp(25px, 7vw, 37px);
  line-height: 1.05;
  letter-spacing: -.045em;
}
.portal-acesso-cabecalho p {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin: 12px 0 0;
  font-size: 13px;
  color: #dbe4ff;
}
.portal-acesso-cabecalho p svg { flex-shrink: 0; }
.portal-acesso-arte {
  display: grid;
  justify-items: center;
  align-items: center;
  min-width: 0;
  min-height: 118px;
  --device-color: #86aaff;
}
.portal-acesso-arte :deep(.device-illustration) {
  margin: 0;
  transform: scale(1);
  filter: drop-shadow(0 8px 9px #09112399);
}
.portal-login { padding: clamp(20px, 6vw, 30px); }
.portal-login h2 {
  margin: 0;
  font-size: clamp(20px, 5.5vw, 24px);
  line-height: 1.25;
  letter-spacing: -.025em;
}
.portal-login > p {
  margin: 7px 0 0;
  color: var(--portal-muted);
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.portal-login > .portal-alerta { margin-top: 14px; color: #802733; }
.portal-login > .portal-carregando { margin: 0; }
.portal-login .portal-form { padding-top: 20px; gap: 8px; }
.portal-login .portal-form input { min-height: 50px; border-color: #9aacc4; border-radius: 10px; }
.portal-login .portal-primario {
  position: relative;
  min-height: 50px;
  margin-top: 5px;
  border-radius: 10px;
  font-size: 15px;
}
.portal-login .portal-primario svg { position: absolute; inset-inline-end: 14px; top: 50%; translate: 0 -50%; }
.portal-outra-matricula { margin-top: 2px; }
.portal-painel h2, .portal-emprestimo h2, .portal-confirmacao h2 { margin: 0; font-size: 21px; }
.portal-painel p, .portal-cabecalho p, .portal-emprestimo p, .portal-confirmacao p {
  color: var(--portal-muted);
  font-size: 14px;
  line-height: 1.5;
}
.portal-form { display: grid; gap: 10px; padding-top: 6px; }
.portal-form label, .portal-busca { font-weight: 650; font-size: 14px; }
.portal-form input, .portal-busca input {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid #849ab4;
  border-radius: 8px;
  color: var(--portal-ink);
  background: var(--portal-surface);
  font-size: 16px;
}
.portal-primario, .portal-secundario {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--portal-line);
  font-size: 14px;
  font-weight: 650;
}
.portal-primario { background: var(--portal-accent); color: #fff; border-color: transparent; }
.portal-secundario { background: #f5f8fd; color: #333486; }
.coletor-portal button:disabled { opacity: .48; cursor: default; }
.coletor-portal :is(button, input):focus-visible { outline: 2px solid #3849ca; outline-offset: 2px; }
.portal-alerta, .portal-sucesso { padding: 10px 14px; border-radius: 8px; }
.portal-alerta { color: #802733; background: #ffe9ec; }
.portal-sucesso { color: #155b46; background: #e0f6ec; }
.portal-emprestimo { margin-bottom: 16px; border-color: #8db7a9; background: #f3fbf7; }
.portal-emprestimo, .portal-lista-topo { justify-content: space-between; }
.portal-busca { display: grid; max-width: 230px; gap: 5px; margin-top: 14px; }
.portal-grade {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 124px), 1fr));
  gap: 8px;
}
.portal-grade li {
  display: grid;
  min-width: 0;
}
.portal-confirmacao { width: min(440px, calc(100% - 28px)); color: var(--portal-ink); }
.portal-confirmacao::backdrop { background: #121a40a0; }
.portal-dialogo-acoes { justify-content: flex-end; }

@media (max-width: 540px) {
  .coletor-portal { padding-bottom: max(32px, env(safe-area-inset-bottom)); }
  .coletor-portal--acesso { align-content: start; padding-top: max(28px, env(safe-area-inset-top)); }
  .portal-cabecalho { margin-bottom: 18px; }
  .portal-painel { padding: 14px; }
  .portal-busca { max-width: none; }
  .portal-busca input { min-height: 44px; }
  .portal-grade { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .portal-grade :deep(.device-portal-action) { min-height: 44px; }
  .portal-emprestimo .portal-primario { flex: 1; min-width: max-content; }
}
</style>
