<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import StoreAvatar from "@/components/StoreAvatar.vue";

const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const exibirAtalhosRanking = computed(() =>
  auth.podeGerenciar && ["ranking-lojas", "ranking-colaboradores"].includes(route.name),
);
let resizeHandler;

const sidebarCompacta = ref(localStorage.getItem("na_sidebar_compacta") === "true");
const sidebarEmPrevia = ref(false);
const sidebarRecolhida = computed(() => sidebarCompacta.value && !sidebarEmPrevia.value);

function alternarSidebarDesktop() {
  sidebarCompacta.value = !sidebarCompacta.value;
  sidebarEmPrevia.value = false;
  localStorage.setItem("na_sidebar_compacta", String(sidebarCompacta.value));
}

function preverSidebar(evento) {
  if (evento.pointerType === "mouse" && sidebarCompacta.value) {
    sidebarEmPrevia.value = true;
  }
}

const navegacao = computed(() => {
  const base = [
    { to: "/dashboard", label: "Dashboard", ico: "gauge" },
    { to: "/lojas", label: "Lojas", ico: "store" },
    { to: "/dispositivos", label: "Dispositivos", ico: "mobile-screen-button" },
    { to: "/auditorias", label: "Auditorias", ico: "clipboard-check" },
    { to: "/residuais", label: "Residuais", ico: "boxes-stacked" },
    {
      to: "/auditorias/calendario",
      label: "Calendário auditorias",
      ico: "calendar",
    },
    { to: "/colaboradores", label: "Colaboradores", ico: "users" },
    { to: "/relatorios", label: "Relatórios", ico: "file-lines" },
    { to: "/configuracoes", label: "Configurações", ico: "gear" },
  ];
  if (auth.podeGerenciar) {
    base.splice(base.length - 1, 0, { to: "/automacao", label: "Automação", ico: "bolt" });
    base.splice(base.length - 1, 0, {
      to: "/whatsapp",
      label: "WhatsApp",
      ico: ["fab", "whatsapp"],
    });
  }
  if (auth.podeGerenciar) {
    base.splice(4, 0, {
      to: "/rankings/colaboradores",
      label: "Ranking colaboradores",
      ico: "users",
    });
    base.splice(5, 0, {
      to: "/rankings/lojas",
      label: "Ranking lojas",
      ico: "ranking-star",
    });
  }
  if (auth.isSuperAdmin) {
    base.push({
      to: "/admin/lojas",
      label: "Admin lojas",
      ico: "gear",
      sup: true,
    });
    base.push({
      to: "/admin/conquistas",
      label: "Conquistas",
      ico: "trophy",
      sup: true,
    });
    base.push({
      to: "/admin/loja-portal",
      label: "Loja do portal",
      ico: "store",
      sup: true,
    });
  }
  return base;
});

const titulo = computed(() => {
  const m = {
    dashboard: "Visão geral",
    lojas: "Lojas",
    dispositivos: "Dispositivos",
    residuais: "Residuais",
    "loja-perfil": "Perfil da loja",
    auditorias: "Auditorias",
    "auditorias-calendario": "Calendário de auditorias",
    "auditoria-detalhe": "Detalhe da auditoria",
    "ranking-colaboradores": "Ranking de colaboradores",
    "ranking-lojas": "Ranking de lojas",
    colaboradores: "Colaboradores",
    "colaborador-perfil": "Perfil do colaborador",
    relatorios: "Relatórios",
    "desempenho-colaboradores": "Desempenho",
    configuracoes: "Configurações",
    whatsapp: "WhatsApp e compartilhamento",
    automacao: "Automação e agente local",
    "admin-lojas": "Administração de lojas",
    "admin-conquistas": "Conquistas e gamificação",
    "admin-loja-portal": "Loja do portal",
  };
  return m[route.name] || "Flashrub";
});

const iniciais = computed(() => {
  const n = auth.usuario?.nome || "?";
  return n
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
});

function sair() {
  auth.logout();
  router.push("/login");
}

const diaSemana = new Date().getDay();

function aplicarTema(t) {
  document.documentElement.setAttribute("data-theme", t);
  localStorage.setItem("na_tema", t);
}
function toggleTema() {
  const atual = document.documentElement.getAttribute("data-theme") || "dark";
  aplicarTema(atual === "dark" ? "light" : "dark");
}
const isDark = computed(
  () =>
    (document.documentElement.getAttribute("data-theme") || "dark") === "dark",
);

function sincronizarSidebarMobile() {
  const mobile = window.innerWidth <= 900;
  document.body.classList.toggle("sidebar-open", mobile && ui.sidebarAberta);
  if (mobile) sidebarEmPrevia.value = false;
  else ui.fecharSidebar();
}

watch(
  () => route.fullPath,
  () => ui.fecharSidebar(),
);
watch(
  () => ui.sidebarAberta,
  () => sincronizarSidebarMobile(),
);

onMounted(() => {
  const salvo = localStorage.getItem("na_tema") || "dark";
  aplicarTema(salvo);

  resizeHandler = () => sincronizarSidebarMobile();
  window.addEventListener("resize", resizeHandler);
  sincronizarSidebarMobile();
});

onBeforeUnmount(() => {
  document.body.classList.remove("sidebar-open");
  if (resizeHandler) window.removeEventListener("resize", resizeHandler);
});
</script>

<template>
  <div class="app-shell" :class="{ 'sidebar-compact': sidebarCompacta }">
    <aside
      id="menu-lateral"
      class="sidebar"
      :class="{ open: ui.sidebarAberta, 'sidebar-collapsed': sidebarRecolhida }"
      @pointerenter="preverSidebar"
      @pointerleave="sidebarEmPrevia = false"
      @click.self="ui.fecharSidebar()"
    >
      <div class="brand">
        <div class="brand-identity">
          <StoreAvatar
            v-if="auth.loja"
            :nome="auth.loja.nome"
            :avatar-url="auth.loja.avatarUrl"
            :size="36"
            :font-size="13"
          />
          <div v-else class="brand-mark"><fa icon="bolt" /></div>
          <div class="brand-name">
            Flashrub
            <small>{{
              auth.loja?.nome ||
              (auth.isSuperAdmin ? "Administração" : "Sem loja")
            }}</small>
          </div>
        </div>
        <button
          type="button"
          class="btn ghost sidebar-toggle"
          aria-controls="menu-lateral"
          :aria-expanded="!sidebarRecolhida"
          :aria-label="sidebarCompacta ? 'Expandir menu lateral' : 'Recolher menu lateral'"
          :title="sidebarCompacta ? 'Expandir menu lateral' : 'Recolher menu lateral'"
          @click="alternarSidebarDesktop"
        >
          <fa icon="bars" />
        </button>
      </div>

      <nav class="sidebar-body" aria-label="Navegação principal">
        <RouterLink
          v-for="n in navegacao"
          :key="n.to"
          :to="n.to"
          class="nav-item"
          :class="{ active: n.to === '/relatorios' && route.name === 'desempenho-colaboradores' }"
          active-class="active"
          :aria-label="n.label"
          @click="ui.fecharSidebar()"
        >
          <fa class="ico" :icon="n.ico" />
          <span class="sidebar-label">{{ n.label }}</span>
          <span
            v-if="n.sup"
            class="badge info sidebar-label"
            style="margin-left: auto; font-size: 10px"
            >admin</span
          >
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <div class="row sidebar-profile">
          <div
            class="avatar"
            :style="
              auth.usuario?.avatarUrl
                ? `background-image:url(${auth.usuario.avatarUrl}); background-size:cover;`
                : ''
            "
          >
            <span v-if="!auth.usuario?.avatarUrl">{{ iniciais }}</span>
          </div>
          <div class="sidebar-profile-name">
            <div
              style="
                font-size: 13px;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
              "
            >
              {{ auth.usuario?.nome }}
            </div>
            <div class="muted" style="font-size: 11px">
              {{ auth.usuario?.role }}
            </div>
          </div>
          <button
            class="btn ghost"
            title="Alternar tema"
            style="padding: 6px 10px"
            @click.stop="toggleTema"
          >
            <fa :icon="isDark ? 'sun' : 'moon'" />
          </button>
          <button
            class="btn ghost"
            title="Sair"
            style="padding: 6px 10px"
            @click.stop="sair"
          >
            <fa icon="right-from-bracket" />
          </button>
        </div>
      </div>
    </aside>

    <button
      v-if="ui.sidebarAberta"
      class="sidebar-backdrop"
      @click="ui.fecharSidebar()"
      aria-label="Fechar menu lateral"
    ></button>

    <div class="main" :class="{ 'devices-layout': route.name === 'dispositivos' }">
      <header class="topbar">
        <div class="row">
          <button
            class="btn ghost menu-mobile"
            @click="ui.toggleSidebar()"
            aria-controls="menu-lateral"
            :aria-expanded="ui.sidebarAberta"
            aria-label="Abrir menu lateral"
          >
            <fa icon="bars" />
          </button>
          <div>
            <h1>{{ titulo }}</h1>
            <div class="sub muted">
              {{
                new Date().toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })
              }}
            </div>
          </div>
        </div>
        <nav v-if="exibirAtalhosRanking" class="topbar-rankings" aria-label="Rankings">
          <RouterLink to="/rankings/lojas" active-class="active">
            <fa icon="ranking-star" /> Ranking de lojas
          </RouterLink>
          <RouterLink to="/rankings/colaboradores" active-class="active">
            <fa icon="users" /> Ranking de colaboradores
          </RouterLink>
        </nav>
        <div class="row gap-2 topbar-actions">
          <span
            class="badge tipo-ETIQUETA"
            v-if="diaSemana === 1 || diaSemana === 4"
          >
            <fa icon="calendar" /> Hoje: Etiqueta
          </span>
          <span class="badge tipo-PRESENCA" v-else-if="diaSemana === 2">
            <fa icon="calendar" /> Hoje: Presença
          </span>
          <span class="badge tipo-RUPTURA" v-else-if="diaSemana === 3">
            <fa icon="calendar" /> Hoje: Ruptura
          </span>
          <RouterLink
            to="/portal"
            class="btn ghost"
            style="white-space: nowrap; font-size: 14px"
          >
            <fa icon="id-badge" /> Portal colaboradores
          </RouterLink>
          <RouterLink
            v-if="auth.podeGerenciar"
            to="/auditorias"
            class="btn primary topbar-upload-btn"
            style="white-space: nowrap; font-size: 14px"
          >
            <fa icon="cloud-arrow-up" /> Enviar planilha
          </RouterLink>
        </div>
      </header>

      <main class="content">
        <RouterView v-slot="{ Component, route: r }">
          <component :is="Component" :key="r.name === 'desempenho-colaboradores' ? r.name : r.fullPath" />
        </RouterView>
      </main>
    </div>
  </div>
</template>
