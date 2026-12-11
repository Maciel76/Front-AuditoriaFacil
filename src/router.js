import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const AUDITORIA_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const routes = [
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/Login.vue"),
    meta: { publica: true },
  },
  {
    path: "/portal/colegas/:colegaId",
    name: "portal-colega-perfil",
    component: () => import("@/views/ColaboradorPortal.vue"),
    meta: { publica: true },
  },
  {
    path: "/coletores",
    name: "coletores-publicos",
    component: () => import("@/views/PortalColetores.vue"),
    meta: { publica: true },
  },
  {
    path: "/portal",
    name: "portal",
    component: () => import("@/views/ColaboradorPortal.vue"),
    meta: { publica: true },
  },
  {
    path: "/",
    component: () => import("@/layouts/AppLayout.vue"),
    meta: { auth: true },
    children: [
      { path: "", redirect: "/dashboard" },
      {
        path: "dashboard",
        name: "dashboard",
        component: () => import("@/views/Dashboard.vue"),
      },
      {
        path: "lojas",
        name: "lojas",
        component: () => import("@/views/Lojas.vue"),
      },
      {
        path: "dispositivos",
        name: "dispositivos",
        component: () => import("@/views/Dispositivos.vue"),
      },
      {
        path: "residuais",
        name: "residuais",
        component: () => import("@/views/Residuais.vue"),
      },
      {
        path: "lojas/:id",
        name: "loja-perfil",
        component: () => import("@/views/LojaPerfil.vue"),
      },
      {
        path: "auditorias",
        name: "auditorias",
        component: () => import("@/views/Auditorias.vue"),
      },
      {
        path: "auditorias/calendario",
        name: "auditorias-calendario",
        component: () => import("@/views/AuditoriasCalendario.vue"),
      },
      {
        path: "auditorias/:id([0-9a-fA-F]{24})",
        name: "auditoria-detalhe",
        component: () => import("@/views/AuditoriaDetalhe.vue"),
      },
      {
        path: "rankings",
        redirect: "/rankings/colaboradores",
      },
      {
        path: "rankings/colaboradores",
        name: "ranking-colaboradores",
        component: () => import("@/views/RankingColaboradores.vue"),
        meta: { roles: ["SUPER_ADMIN", "STORE_ADMIN"] },
      },
      {
        path: "rankings/lojas",
        name: "ranking-lojas",
        component: () => import("@/views/RankingLojas.vue"),
        meta: { roles: ["SUPER_ADMIN", "STORE_ADMIN"] },
      },
      {
        path: "colaboradores",
        name: "colaboradores",
        component: () => import("@/views/Colaboradores.vue"),
      },
      {
        path: "colaboradores/:id",
        name: "colaborador-perfil",
        component: () => import("@/views/ColaboradorPerfil.vue"),
      },
      {
        path: "relatorios/desempenho/:colaboradorId?",
        name: "desempenho-colaboradores",
        component: () => import("@/views/DesempenhoColaboradores.vue"),
      },
      {
        path: "relatorios",
        name: "relatorios",
        component: () => import("@/views/Relatorios.vue"),
      },
      {
        path: "configuracoes",
        name: "configuracoes",
        component: () => import("@/views/Configuracoes.vue"),
      },
      {
        path: "automacao",
        name: "automacao",
        component: () => import("@/views/Automacao.vue"),
        meta: { roles: ["SUPER_ADMIN", "STORE_ADMIN"] },
      },
      {
        path: "whatsapp",
        name: "whatsapp",
        component: () => import("@/views/WhatsappConexao.vue"),
        meta: { roles: ["SUPER_ADMIN", "STORE_ADMIN"] },
      },
      {
        path: "admin/lojas",
        name: "admin-lojas",
        component: () => import("@/views/AdminLojas.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "admin/conquistas",
        name: "admin-conquistas",
        component: () => import("@/views/AdminConquistas.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "admin/loja-portal",
        name: "admin-loja-portal",
        component: () => import("@/views/AdminLojaPortal.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
    ],
  },
  { path: "/:pathMatch(.*)*", redirect: "/dashboard" },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (to.path !== from.path && [to.name, from.name].includes("desempenho-colaboradores")) {
      return savedPosition || { top: 0 };
    }
  },
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta?.auth && !auth.autenticado)
    return { name: "login", query: { redirect: to.fullPath } };
  if (to.meta?.publica && auth.autenticado && to.name === "login")
    return { name: "dashboard" };
  if (to.meta?.roles && !to.meta.roles.includes(auth.usuario?.role))
    return { name: "dashboard" };

  if (to.name === "auditoria-detalhe") {
    const auditoriaId = String(to.params.id || "").trim();

    if (auditoriaId === "calendario") {
      return { name: "auditorias-calendario", query: to.query };
    }

    if (!AUDITORIA_ID_REGEX.test(auditoriaId)) {
      return { name: "auditorias", query: to.query };
    }
  }

  return true;
});
