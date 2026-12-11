import { onBeforeUnmount, onMounted } from "vue";

export const fundosAnime = new Set(["fundo-vagalumes", "fundo-mare-bioluminescente", "fundo-trem-lua"]);

export const mascotesAnime = {
  "mascote-pingo": "Pingo, o Axolote",
  "mascote-nimbo": "Nimbo, a Nuvem",
};

export function usarMovimentoDecorativo(elemento, preparar) {
  let animacoes;
  let observador;
  let preferencia;
  let emVista = false;
  let desmontado = false;
  let carregando = false;

  async function atualizar() {
    const deveAnimar = () => emVista && !document.hidden && !preferencia.matches;
    if (animacoes && preferencia.matches) {
      for (const animacao of animacoes) animacao.revert();
      animacoes = undefined;
    }
    if (animacoes) {
      for (const animacao of animacoes) {
        if (deveAnimar()) animacao.resume();
        else animacao.pause();
      }
      return;
    }
    if (carregando || !deveAnimar()) return;
    carregando = true;
    try {
      const { animate, stagger } = await import("@/vendor/anime.esm.min.js");
      if (desmontado || !deveAnimar()) return;
      function animar(seletor, opcoes) {
        const alvos = elemento.value.querySelectorAll(seletor);
        return animate(alvos, { loop: true, autoplay: false, ...opcoes });
      }
      animacoes = preparar(animar, stagger);
      for (const animacao of animacoes) animacao.resume();
    } finally {
      carregando = false;
    }
  }

  onMounted(() => {
    preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    preferencia.addEventListener("change", atualizar);
    document.addEventListener("visibilitychange", atualizar);
    observador = new IntersectionObserver(([entrada]) => {
      emVista = entrada.isIntersecting;
      atualizar();
    });
    observador.observe(elemento.value);
  });

  onBeforeUnmount(() => {
    desmontado = true;
    observador?.disconnect();
    preferencia?.removeEventListener("change", atualizar);
    document.removeEventListener("visibilitychange", atualizar);
    for (const animacao of animacoes || []) animacao.revert();
  });
}
