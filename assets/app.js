// Tela do BasisCheck. Regras de segurança seguidas aqui:
//  - nada que o usuário digita sai do navegador (sem envio para servidor);
//  - texto vai para a página só por textContent, nunca por innerHTML;
//  - só carregamos arquivos do próprio site, por nome de uma lista fixa.

import { parity, historicalParity, percentile, verdict, parseNumber, unitsPerSack } from "./calc.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = (d) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d });
const $ = (id) => document.getElementById(id);

let commodities = {};
const cache = new Map();

async function loadJson(path) {
  const resp = await fetch(path, { credentials: "omit", cache: "no-cache" });
  if (!resp.ok) throw new Error(`não foi possível carregar ${path}`);
  return resp.json();
}

function isValidSeries(data) {
  return (
    data &&
    Array.isArray(data.rows) &&
    data.rows.length > 0 &&
    data.rows.every(
      (r) =>
        Array.isArray(r) &&
        r.length === 4 &&
        typeof r[0] === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(r[0]) &&
        r.slice(1).every((x) => typeof x === "number" && Number.isFinite(x) && x > 0),
    )
  );
}

async function getSeries(key) {
  if (!Object.hasOwn(commodities, key)) throw new Error("produto desconhecido");
  if (!cache.has(key)) {
    const data = await loadJson(`data/${encodeURIComponent(key)}.json`);
    if (!isValidSeries(data)) throw new Error("os dados deste produto estão com problema");
    cache.set(key, data);
  }
  return cache.get(key);
}

function showError(msg) {
  const el = $("error");
  el.textContent = msg;
  el.hidden = !msg;
}

function onCommodityChange() {
  const cfg = commodities[$("commodity").value];
  if (!cfg) return;
  $("premium").value = num(0).format(cfg.defaultPremium);
  $("premium-unit").textContent = `(${cfg.exchangeUnit})`;
}

const NOW_TEXT = {
  above: ["Acima do preço justo", "good"],
  fair: ["No preço justo", "mid"],
  below: ["Abaixo do preço justo", "bad"],
};
const HIST_TEXT = {
  high: ["Momento bom", "good"],
  middle: ["Momento na média", "mid"],
  low: ["Momento fraco", "bad"],
};

function setVerdict(cardId, titleId, textId, [title, tone], text) {
  const card = $(cardId);
  card.classList.remove("good", "mid", "bad");
  card.classList.add(tone);
  $(titleId).textContent = title;
  $(textId).textContent = text;
}

function renderCalc(rows) {
  const dl = $("calc");
  dl.replaceChildren();
  for (const [label, value, total] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    if (total) dd.className = "total";
    dl.append(dt, dd);
  }
}

function svg(tag, attrs, text) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

function renderChart(history, offer) {
  const W = 880, H = 300, L = 56, R = 16, T = 14, B = 30;
  const values = history.map((p) => p.value);
  let min = Math.min(...values, offer);
  let max = Math.max(...values, offer);
  const pad = (max - min) * 0.06 || 1;
  min -= pad;
  max += pad;
  const x = (i) => L + (i / (history.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);

  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Gráfico da paridade nos últimos 5 anos com a sua oferta" });

  for (let k = 0; k <= 4; k++) {
    const v = min + ((max - min) * k) / 4;
    root.append(svg("line", { class: "axis", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
    root.append(svg("text", { class: "tick", x: L - 8, y: y(v) + 4, "text-anchor": "end" }, num(0).format(v)));
  }
  let lastYear = "";
  history.forEach((p, i) => {
    const year = p.date.slice(0, 4);
    if (year !== lastYear && i > 0) {
      root.append(svg("text", { class: "tick", x: x(i), y: H - 8, "text-anchor": "middle" }, year));
    }
    lastYear = year;
  });

  const d = history.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  root.append(svg("path", { class: "series", d }));
  root.append(svg("line", { class: "offer", x1: L, x2: W - R, y1: y(offer), y2: y(offer) }));
  root.append(svg("text", { class: "offer-label", x: L + 6, y: y(offer) - 6 }, `Sua oferta: ${brl.format(offer)}`));

  $("chart").replaceChildren(root);
}

async function onSubmit(event) {
  event.preventDefault();
  showError("");
  const key = $("commodity").value;
  const cfg = commodities[key];
  const offer = parseNumber($("offer").value, { min: 1, max: 100000 });
  const premium = parseNumber($("premium").value || "0", { min: -1000, max: 1000 });
  const freight = parseNumber($("freight").value || "0", { min: 0, max: 10000 });

  if (!cfg) return showError("Escolha um produto.");
  if (Number.isNaN(offer)) return showError("Digite o preço oferecido em reais por saca, por exemplo 128,50.");
  if (Number.isNaN(premium)) return showError("O prêmio precisa ser um número, por exemplo 60 ou -15.");
  if (Number.isNaN(freight)) return showError("O frete precisa ser um número igual ou maior que zero.");

  let data;
  try {
    data = await getSeries(key);
  } catch (err) {
    return showError(`Não deu para carregar os dados agora: ${err.message}.`);
  }

  const [date, exchangePrice, usdbrl] = data.rows[data.rows.length - 1];
  const portPrice = parity({ exchangePrice, premium, usdbrl, freight: 0, cfg });
  const today = portPrice - freight;
  if (!(today > 0)) return showError("Com esse frete a paridade fica negativa. Confira os valores.");

  const history = historicalParity(data.rows, { premium, freight, cfg, years: 5 });
  const pct = percentile(history.map((p) => p.value), offer);
  const v = verdict(offer, today, pct);

  const diffWord = v.diffPct >= 0 ? "acima" : "abaixo";
  setVerdict("v-now", "now-title", "now-text", NOW_TEXT[v.now],
    `Sua oferta de ${brl.format(offer)} está ${num(1).format(Math.abs(v.diffPct))}% ${diffWord} da paridade de hoje (${brl.format(today)}).`);
  setVerdict("v-hist", "hist-title", "hist-text", HIST_TEXT[v.history],
    `${brl.format(offer)} é maior que ${num(0).format(pct)}% dos preços de paridade dos últimos 5 anos, já corrigidos pela inflação.`);

  const fmtDate = date.split("-").reverse().join("/");
  renderCalc([
    [`${cfg.exchange} em ${fmtDate}`, `${num(2).format(exchangePrice)} ${cfg.exchangeUnit}`],
    ["Prêmio no porto", `${num(2).format(premium)} ${cfg.exchangeUnit}`],
    ["Unidades por saca", `${num(4).format(unitsPerSack(cfg))} (saca de ${cfg.sackKg} kg)`],
    ["Dólar (PTAX)", `R$ ${num(4).format(usdbrl)}`],
    ["Preço no porto", brl.format(portPrice)],
    ["Frete e despesas", `− ${brl.format(freight)}`],
    ["Paridade de hoje", brl.format(today), true],
  ]);
  renderChart(history, offer);
  $("result").hidden = false;
}

async function init() {
  try {
    commodities = await loadJson("data/commodities.json");
  } catch {
    return showError("Não deu para carregar a lista de produtos. Tente recarregar a página.");
  }
  const select = $("commodity");
  for (const [key, cfg] of Object.entries(commodities)) {
    select.append(new Option(cfg.name, key));
  }
  select.addEventListener("change", onCommodityChange);
  onCommodityChange();
  $("form").addEventListener("submit", onSubmit);

  getSeries(select.value)
    .then((d) => {
      const when = new Date(d.updated);
      if (!Number.isNaN(when.getTime())) {
        $("updated").textContent = `Dados atualizados em ${when.toLocaleDateString("pt-BR")}.`;
      }
    })
    .catch(() => {});
}

init();
