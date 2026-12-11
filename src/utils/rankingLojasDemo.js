import dayjs from "dayjs";

const lojas = [
  ["Loja 347 - Araguaína", "Araguaína", "TO"],
  ["Anápolis", "Anápolis", "GO"],
  ["Aparecida", "Aparecida de Goiânia", "GO"],
  ["Buritis", "Goiânia", "GO"],
  ["Caldas Novas", "Caldas Novas", "GO"],
  ["Goiânia T9", "Goiânia", "GO"],
  ["Independência", "Goiânia", "GO"],
  ["Palmas Cesamar", "Palmas", "TO"],
  ["Palmas Teotônio", "Palmas", "TO"],
  ["Perimetral", "Goiânia", "GO"],
  ["Rio Verde", "Rio Verde", "GO"],
  ["Portugal", "Goiânia", "GO"],
];

const tipos = ["ETIQUETA", "PRESENCA", "RUPTURA"];
const diasDesdeHoje = [0, 2, 4, 6, 9, 12, 16, 20, 24, 28, 36, 44, 53, 61, 72, 85];

function normalizarNome(nome) {
  return nome.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

export function simularRankingLojas({ periodo, tipo, dataInicio, dataFim, meta, lojasCadastradas }) {
  const lojasPorNome = new Map(lojasCadastradas.map((loja) => [normalizarNome(loja.nome), loja]));
  const hoje = dayjs().startOf("day");
  const periodoPersonalizado = periodo === "custom" && dataInicio && dataFim;
  const inicio = {
    "1d": hoje,
    semana: hoje.subtract(6, "day"),
    mes: hoje.startOf("month"),
    ano: hoje.startOf("year"),
    custom: periodoPersonalizado ? dayjs(dataInicio).startOf("day") : hoje.startOf("month"),
  }[periodo];
  const fim = periodoPersonalizado ? dayjs(dataFim).endOf("day") : hoje.endOf("day");

  return lojas.flatMap(([nome, cidade, estado], loja) => {
    const cadastro = lojasPorNome.get(normalizarNome(nome));
    const item = {
      _id: `demo-${loja}`,
      nome,
      cidade,
      estado,
      avatarUrl: cadastro?.avatarUrl || "",
      pontuacao: 0,
      totalLidos: 0,
      totalAuditorias: 0,
      auditoriasCanceladas: 0,
      custoRupturaEvitado: 0,
      auditoriasPorTipo: { ETIQUETA: 0, PRESENCA: 0, RUPTURA: 0 },
      metas: { batidas: 0, avaliadas: 0 },
    };
    let conformes = 0;
    let auditaveis = 0;

    diasDesdeHoje.forEach((dias, indice) => {
      const data = hoje.subtract(dias, "day");
      const tipoAuditoria = tipos[indice % tipos.length];
      if ((inicio && data.isBefore(inicio)) || data.isAfter(fim)) return;
      if (tipo && tipo !== tipoAuditoria) return;

      const variacao = loja * 19 + indice * 11;
      if (indice > 0 && variacao % 7 === 0) return;
      if (indice > 0 && variacao % 13 === 0) {
        item.auditoriasCanceladas++;
        return;
      }

      const lidos = 1900 + (variacao * 183) % 6800;
      const lidosConformes = Math.round(lidos * (0.78 + (variacao % 21) / 100));
      const total = Math.ceil(lidos / (1 - (variacao % 11) / 100));
      item.totalLidos += lidos;
      item.pontuacao += 2 * lidosConformes - lidos;
      item.totalAuditorias++;
      item.auditoriasPorTipo[tipoAuditoria]++;
      item.metas.avaliadas++;
      if ((1 - lidos / total) * 100 <= meta) item.metas.batidas++;
      if (tipoAuditoria === "RUPTURA") item.custoRupturaEvitado += lidos * (variacao % 25 + 4);
      conformes += lidosConformes;
      auditaveis += total;
    });

    if (!item.totalAuditorias && !item.auditoriasCanceladas) return [];
    const percentualConclusao = auditaveis ? (item.totalLidos / auditaveis) * 100 : null;
    return [{
      ...item,
      nivel: 1 + Math.floor(item.pontuacao / 500),
      taxaConformidade: item.totalLidos ? (conformes / item.totalLidos) * 100 : 0,
      percentualConclusao,
      percentualRestante: percentualConclusao == null ? null : 100 - percentualConclusao,
    }];
  });
}
