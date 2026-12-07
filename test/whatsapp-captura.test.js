import test from "node:test";
import assert from "node:assert/strict";
import { capturarPaineisWhatsapp } from "../src/utils/whatsappCaptura.js";

const imagem = () => new Blob(["imagem de teste"], { type: "image/png" });
function ambiente(telas, extras = {}) {
  let atual;
  const montadas = [], desmontadas = [], estados = [];
  return {
    montadas, desmontadas, estados,
    executar: (chaves) => capturarPaineisWhatsapp({
      chaves,
      montar: async (nome) => { montadas.push(nome); atual = nome; return true; },
      desmontar: async () => { desmontadas.push(atual); },
      obterTela: () => telas[atual],
      estado: (valor) => estados.push(valor),
      ...extras,
    }),
  };
}

test("uma imagem que lança erro não impede ranking e relatórios", async () => {
  const a = ambiente({
    dashboard: { gerarImagemCompartilhamento: async () => { throw new Error("Falha ao capturar dashboard"); } },
    ranking: { gerarImagemCompartilhamento: async () => imagem() },
    relatorios: { gerarImagemCorredor: async () => imagem(), gerarImagemClasse: async () => imagem() },
  });
  const r = await a.executar(["dashboard", "ranking", "relatorio-corredor", "relatorio-classe", "residuais"]);
  assert.deepEqual(r.capturas.map((c) => c.chave), ["ranking", "relatorio-corredor", "relatorio-classe"]);
  assert.deepEqual(r.falhas, [{ painel: "dashboard", erro: "Falha ao capturar dashboard" }]);
  assert.deepEqual(a.montadas, ["dashboard", "ranking", "relatorios"]);
  assert.deepEqual(a.desmontadas, a.montadas);
  assert.equal(a.estados.at(-1).prontas, 3);
});

test("falha no corredor não bloqueia a classe da mesma montagem", async () => {
  const a = ambiente({ relatorios: {
    gerarImagemCorredor: async () => { throw new Error("Corredor indisponível"); },
    gerarImagemClasse: async () => imagem(),
  } });
  const r = await a.executar(["relatorio-corredor", "relatorio-classe"]);
  assert.deepEqual(r.capturas.map((c) => c.chave), ["relatorio-classe"]);
  assert.equal(r.falhas[0].painel, "relatorio-corredor");
  assert.equal(a.montadas.length, 1);
});

test("timeout ou erro de consulta são reportados por painel e liberam o palco", async () => {
  for (const motivo of ["timeout", "api"]) {
    const a = ambiente({ ranking: { gerarImagemCompartilhamento: async () => imagem() } }, {
      montar: async (nome) => {
        if (nome === "relatorios") {
          if (motivo === "api") throw { response: { data: { error: "Consulta falhou" } } };
          return false;
        }
        return true;
      },
    });
    const r = await a.executar(["relatorio-corredor", "relatorio-classe"]);
    assert.equal(r.capturas.length, 0);
    assert.equal(r.falhas.length, 2);
    assert.match(r.falhas[0].erro, motivo === "api" ? /Consulta falhou/ : /Tempo esgotado/);
    assert.equal(a.desmontadas.length, 1);
  }
});

test("dados vazios e imagens nulas não contam como capturas enviadas", async () => {
  const a = ambiente({
    dashboard: { semDados: true, gerarImagemCompartilhamento: async () => imagem() },
    ranking: { gerarImagemCompartilhamento: async () => null },
    relatorios: { gerarImagemClasse: async () => new Blob([]) },
  });
  const r = await a.executar(["dashboard", "ranking", "relatorio-classe"]);
  assert.equal(r.capturas.length, 0);
  assert.equal(r.falhas.length, 3);
  assert.match(r.falhas[0].erro, /Não há dados/);
});

test("erro exposto pela tela evita capturar dados incompletos", async () => {
  const a = ambiente({ dashboard: {
    erroCaptura: "Falha na consulta do dashboard",
    gerarImagemCompartilhamento: async () => { throw new Error("Não deve ser executado"); },
  } });
  const r = await a.executar(["dashboard"]);
  assert.deepEqual(r.falhas, [{ painel: "dashboard", erro: "Falha na consulta do dashboard" }]);
});

test("configuração somente PDF não monta telas de imagens", async () => {
  const a = ambiente({});
  const r = await a.executar(["residuais"]);
  assert.deepEqual(a.montadas, []);
  assert.deepEqual(r, { capturas: [], falhas: [] });
});
