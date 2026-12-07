const GRUPOS = [
  { tela: "dashboard", chaves: ["dashboard"], progresso: "Gerando imagem do dashboard" },
  { tela: "ranking", chaves: ["ranking"], progresso: "Gerando imagem do ranking" },
  { tela: "relatorios", chaves: ["relatorio-corredor", "relatorio-classe"], progresso: "Gerando imagens dos relatórios" },
];
const METODOS = {
  dashboard: "gerarImagemCompartilhamento",
  ranking: "gerarImagemCompartilhamento",
  "relatorio-corredor": "gerarImagemCorredor",
  "relatorio-classe": "gerarImagemClasse",
};
const mensagemErro = (erro) => erro?.response?.data?.error || erro?.message || "Não foi possível gerar o arquivo";

// Uma falha é registrada por painel; os outros continuam, inclusive na mesma tela.
export async function capturarPaineisWhatsapp({ chaves, montar, desmontar, obterTela, progresso = () => {}, estado = () => {} }) {
  const capturas = [];
  const falhas = [];
  for (const grupo of GRUPOS) {
    const pedidas = grupo.chaves.filter((chave) => chaves.includes(chave));
    if (!pedidas.length) continue;
    progresso(grupo.progresso);
    try {
      if (!await montar(grupo.tela)) throw new Error("Tempo esgotado ao carregar os dados do painel");
      const tela = obterTela();
      if (!tela) throw new Error("A tela do painel não ficou disponível");
      if (tela.erroCaptura) throw new Error(tela.erroCaptura);
      for (const chave of pedidas) {
        try {
          if (tela.semDados) throw new Error("Não há dados para este painel no período selecionado");
          const blob = await tela[METODOS[chave]]();
          if (!blob?.size) throw new Error("O painel não gerou uma imagem válida");
          capturas.push({ chave, blob });
        } catch (erro) {
          falhas.push({ painel: chave, erro: mensagemErro(erro) });
        }
      }
    } catch (erro) {
      falhas.push(...pedidas.map((painel) => ({ painel, erro: mensagemErro(erro) })));
    } finally {
      await desmontar();
      estado({ fase: "gerando", prontas: capturas.length, total: chaves.length });
    }
  }
  return { capturas, falhas };
}
