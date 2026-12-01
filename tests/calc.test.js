import { test } from "node:test";
import assert from "node:assert/strict";
import {
  unitsPerSack,
  parity,
  historicalParity,
  percentile,
  verdict,
  parseNumber,
  regionFreight,
  contractFor,
} from "../assets/calc.js";

const soja = { sackKg: 60, kgPerUnit: 27.2155 };

test("saca de 60 kg tem 2,2046 bushels de soja", () => {
  assert.ok(Math.abs(unitsPerSack(soja) - 2.2046) < 0.0001);
});

test("exemplo da Agrolink: US$ 10,50 + 0,80 com dólar a 5,40 dá ~R$ 134,50", () => {
  const p = parity({ exchangePrice: 1050, premium: 80, usdbrl: 5.4, freight: 0, cfg: soja });
  assert.ok(Math.abs(p - 134.53) < 0.05, `veio ${p}`);
});

test("frete é descontado da paridade", () => {
  const p = parity({ exchangePrice: 1050, premium: 80, usdbrl: 5.4, freight: 10, cfg: soja });
  assert.ok(Math.abs(p - 124.53) < 0.05);
});

test("histórico usa só os últimos anos e corrige pela inflação", () => {
  const rows = [
    ["2015-01-02", 1000, 3, 2.0],
    ["2022-01-03", 1000, 5, 1.5],
    ["2026-11-30", 1000, 5, 1.0],
  ];
  const h = historicalParity(rows, { premium: 0, freight: 0, cfg: soja, years: 5 });
  assert.equal(h.length, 2);
  assert.ok(Math.abs(h[0].value - 10 * unitsPerSack(soja) * 5 * 1.5) < 1e-9);
});

test("percentil", () => {
  assert.equal(percentile([1, 2, 3, 4], 3), 75);
  assert.equal(percentile([1, 2, 3, 4], 0), 0);
  assert.ok(Number.isNaN(percentile([], 1)));
});

test("veredito", () => {
  assert.equal(verdict(102, 100, 90).now, "above");
  assert.equal(verdict(100.5, 100, 50).now, "fair");
  assert.equal(verdict(95, 100, 10).now, "below");
  assert.equal(verdict(100, 100, 90).history, "high");
  assert.equal(verdict(100, 100, 10).history, "low");
});

test("lê números no formato brasileiro e rejeita lixo", () => {
  const r = { min: 0, max: 100000 };
  assert.equal(parseNumber("128,50", r), 128.5);
  assert.equal(parseNumber("R$ 1.234,56", r), 1234.56);
  assert.equal(parseNumber("128.5", r), 128.5);
  assert.ok(Number.isNaN(parseNumber("1.2.3", r)));
  assert.ok(Number.isNaN(parseNumber("<script>", r)));
  assert.ok(Number.isNaN(parseNumber("", r)));
  assert.ok(Number.isNaN(parseNumber("-5", r)));
  assert.ok(Number.isNaN(parseNumber("999999", r)));
});

test("frete da região: R$/t vira R$/saca, café já vem por saca", () => {
  assert.equal(regionFreight({ perTon: 510 }, 60), 30.6);
  assert.equal(regionFreight({ perSack: 22.2 }, 60), 22.2);
});

test("entrega futura usa o vencimento do mês ou o próximo", () => {
  const curve = [
    { code: "ZSK27", month: "2027-05" },
    { code: "ZSF27", month: "2027-01" },
    { code: "ZSH27", month: "2027-03" },
  ];
  assert.equal(contractFor(curve, "2027-03").code, "ZSH27");
  assert.equal(contractFor(curve, "2027-04").code, "ZSK27");
  assert.equal(contractFor(curve, "2026-12").code, "ZSF27");
  assert.equal(contractFor(curve, "2027-06"), undefined);
});
