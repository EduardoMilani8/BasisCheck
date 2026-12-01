// Tela do BasisCheck. Regras de segurança seguidas aqui:
//  - nada que o usuário digita sai do navegador (sem envio para servidor);
//  - texto vai para a página só por textContent, nunca por innerHTML;
//  - só carregamos arquivos do próprio site, por nome de uma lista fixa.

import { parity, historicalParity, percentile, verdict, parseNumber, unitsPerSack, regionFreight, contractFor } from "./calc.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = (d) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d });
const $ = (id) => document.getElementById(id);

let commodities = {};
let regions = [];
let curves = {};
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}/${ym.slice(0, 4)}`;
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
  $("premium-unit").textContent = cfg.unitShort;
  fillRegions($("commodity").value);
  fillDeliveries($("commodity").value);
}

function isValidCurves(data) {
  return (
    data && data.curves && typeof data.curves === "object" &&
    Object.values(data.curves).every((list) =>
      Array.isArray(list) &&
      list.every((c) =>
        typeof c.code === "string" && /^[A-Z]{2}[FGHJKMNQUVXZ]\d{2}$/.test(c.code) &&
        typeof c.month === "string" && /^\d{4}-\d{2}$/.test(c.month) &&
        typeof c.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.date) &&
        typeof c.price === "number" && Number.isFinite(c.price) && c.price > 0))
  );
}

// Meses de entrega: do próximo mês até o último vencimento negociado.
function fillDeliveries(key) {
  const select = $("delivery");
  const previous = select.value;
  select.replaceChildren(new Option("Disponível (agora)", "now"));
  const curve = Object.hasOwn(curves, key) ? curves[key] : [];
  if (curve.length > 0) {
    const last = curve.map((c) => c.month).sort().at(-1);
    const d = new Date();
    for (let i = 1; i <= 24; i++) {
      const y = d.getFullYear() + Math.floor((d.getMonth() + i) / 12);
      const m = ((d.getMonth() + i) % 12) + 1;
      const ym = `${y}-${String(m).padStart(2, "0")}`;
      if (ym > last) break;
      const c = contractFor(curve, ym);
      select.append(new Option(`${monthLabel(ym)} · ${c.code}`, ym));
    }
  }
  select.value = [...select.options].some((o) => o.value === previous) ? previous : "now";
}

function isValidRegions(data) {
  return (
    data && Array.isArray(data.regions) &&
    data.regions.every((r) =>
      typeof r.id === "string" && /^[a-z0-9-]{1,40}$/.test(r.id) &&
      typeof r.name === "string" && typeof r.port === "string" && typeof r.ref === "string" &&
      typeof r.state === "string" && (r.kind === "medido" || r.kind === "estimado") &&
      (r.kind === "medido" || (typeof r.km === "number" && typeof r.rate === "number")) &&
      Array.isArray(r.products) &&
      ((typeof r.perTon === "number" && r.perTon > 0 && r.perTon < 2000) ||
        (typeof r.perSack === "number" && r.perSack > 0 && r.perSack < 200)))
  );
}

const STATE_NAMES = { RS: "Rio Grande do Sul", PR: "Paraná", SC: "Santa Catarina", MG: "Minas Gerais" };

function fillRegions(key) {
  const select = $("region");
  const previous = select.value;
  select.replaceChildren(new Option("Digitar frete", ""));
  const groups = new Map();
  for (const r of regions) {
    if (!r.products.includes(key)) continue;
    if (!groups.has(r.state)) {
      const g = document.createElement("optgroup");
      g.label = STATE_NAMES[r.state] || r.state;
      groups.set(r.state, g);
      select.append(g);
    }
    const mark = r.kind === "estimado" ? " (estimado)" : "";
    groups.get(r.state).append(new Option(`${r.name} → ${r.port}${mark}`, r.id));
  }
  const kept = [...select.options].some((o) => o.value === previous);
  select.value = kept ? previous : "";
  if (previous && !kept) $("freight").value = "0";
  onRegionChange();
}

function onRegionChange() {
  const cfg = commodities[$("commodity").value];
  const region = regions.find((r) => r.id === $("region").value);
  const note = $("region-note");
  if (!region || !cfg) {
    note.hidden = true;
    return;
  }
  $("freight").value = num(2).format(regionFreight(region, cfg.sackKg));
  const how =
    region.kind === "estimado"
      ? `estimativa de ${num(0).format(region.km)} km × R$ ${num(4).format(region.rate)}/t·km (${region.ref}). Confirme com sua transportadora`
      : region.ref;
  note.textContent = `Frete ${region.name} → ${region.port}: ${how}. Sem despesas portuárias. Use o prêmio de ${region.port}.`;
  note.hidden = false;
}

const TONE = { above: "good", fair: "mid", below: "bad", high: "good", middle: "mid", low: "bad" };
const NOW_SUB = { above: "Acima do justo", fair: "No preço justo", below: "Abaixo do justo" };
const HIST_SUB = { high: "Entre os melhores momentos", middle: "Na média", low: "Entre os piores momentos" };

function setStat(id, tone) {
  const el = $(id);
  el.classList.remove("good", "mid", "bad");
  if (tone) el.classList.add(tone);
}

function renderCalc(rows) {
  const body = $("calc");
  body.replaceChildren();
  for (const [label, value, total] of rows) {
    const tr = document.createElement("tr");
    if (total) tr.className = "total";
    const a = document.createElement("td");
    a.textContent = label;
    const b = document.createElement("td");
    b.textContent = value;
    tr.append(a, b);
    body.append(tr);
  }
}

function svg(tag, attrs, text) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

const W = 900, H = 280, L = 48, R = 10, T = 10, B = 26;

function renderChart(history, offer) {
  const values = history.map((p) => p.value);
  let min = Math.min(...values, offer);
  let max = Math.max(...values, offer);
  const pad = (max - min) * 0.06 || 1;
  min -= pad;
  max += pad;
  const x = (i) => L + (i / (history.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);

  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Paridade diária nos últimos 5 anos e a oferta" });
  for (let k = 0; k <= 4; k++) {
    const v = min + ((max - min) * k) / 4;
    root.append(svg("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
    root.append(svg("text", { class: "tick", x: L - 6, y: y(v) + 4, "text-anchor": "end" }, num(0).format(v)));
  }
  let lastYear = "";
  history.forEach((p, i) => {
    const year = p.date.slice(0, 4);
    if (year !== lastYear && i > 0) {
      root.append(svg("text", { class: "tick", x: x(i), y: H - 6, "text-anchor": "middle" }, year));
    }
    lastYear = year;
  });
  const d = history.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  root.append(svg("path", { class: "series", d }));
  root.append(svg("line", { class: "offer", x1: L, x2: W - R, y1: y(offer), y2: y(offer) }));

  $("tip").hidden = true;
  $("chart").replaceChildren(root, $("tip"));
  return { root, x, y };
}

// Ao passar o mouse (ou o dedo) sobre o gráfico, mostra a data, a paridade e a diferença da oferta.
function attachHover({ root, x, y }, history, offer) {
  const tip = $("tip");
  const cross = svg("line", { class: "cross", y1: T, y2: H - B, visibility: "hidden" });
  const dot = svg("circle", { class: "dot", r: 4, visibility: "hidden" });
  root.append(cross, dot);

  const hide = () => {
    tip.hidden = true;
    cross.setAttribute("visibility", "hidden");
    dot.setAttribute("visibility", "hidden");
  };

  root.addEventListener("pointermove", (ev) => {
    const rect = root.getBoundingClientRect();
    if (rect.width === 0) return;
    const sx = ((ev.clientX - rect.left) / rect.width) * W;
    const ratio = (sx - L) / (W - L - R);
    const i = Math.round(Math.min(1, Math.max(0, ratio)) * (history.length - 1));
    const p = history[i];
    const px = x(i);
    const py = y(p.value);

    cross.setAttribute("x1", px);
    cross.setAttribute("x2", px);
    dot.setAttribute("cx", px);
    dot.setAttribute("cy", py);
    cross.setAttribute("visibility", "visible");
    dot.setAttribute("visibility", "visible");

    const diff = ((offer - p.value) / p.value) * 100;
    const title = document.createElement("b");
    title.textContent = brl.format(p.value);
    const when = document.createElement("span");
    when.textContent = `${p.date.split("-").reverse().join("/")} · oferta ${diff >= 0 ? "+" : "−"}${num(1).format(Math.abs(diff))}%`;
    tip.replaceChildren(title, when);
    tip.hidden = false;

    const scale = rect.width / W;
    const half = tip.offsetWidth / 2;
    const left = Math.min(rect.width - half, Math.max(half, px * scale));
    tip.style.left = `${left}px`;
    const above = py * scale - tip.offsetHeight - 12;
    tip.style.top = `${above >= 0 ? above : py * scale + 12}px`;
  });
  root.addEventListener("pointerleave", hide);
}

function regionLabel() {
  const region = regions.find((r) => r.id === $("region").value);
  if (!region) return "Frete";
  return `Frete ${region.name} → ${region.port} (${region.kind === "estimado" ? "estimado" : region.ref})`;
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
  if (Number.isNaN(offer)) return showError("Oferta inválida. Ex.: 128,50");
  if (Number.isNaN(premium)) return showError("Prêmio inválido. Ex.: 60 ou -15");
  if (Number.isNaN(freight)) return showError("Frete inválido. Use 0 ou mais.");

  let data;
  try {
    data = await getSeries(key);
  } catch (err) {
    return showError(`Erro ao carregar dados: ${err.message}.`);
  }

  const [spotDate, spotPrice, usdbrl] = data.rows[data.rows.length - 1];
  const delivery = $("delivery").value;
  let exchangePrice = spotPrice;
  let date = spotDate;
  let contractLabel = cfg.exchange;
  if (delivery !== "now") {
    const c = contractFor(Object.hasOwn(curves, key) ? curves[key] : [], delivery);
    if (!c) return showError("Sem contrato na bolsa para esse mês de entrega.");
    exchangePrice = c.price;
    date = c.date;
    contractLabel = `${cfg.exchange}, contrato ${c.code}`;
  }
  const portPrice = parity({ exchangePrice, premium, usdbrl, freight: 0, cfg });
  const today = portPrice - freight;
  if (!(today > 0)) return showError("Frete maior que o preço no porto. Confira os valores.");

  const history = historicalParity(data.rows, { premium, freight, cfg, years: 5 });
  const pct = percentile(history.map((p) => p.value), offer);
  const v = verdict(offer, today, pct);
  const fmtDate = date.split("-").reverse().join("/");

  $("now-value").textContent = `${v.diffPct >= 0 ? "+" : "−"}${num(1).format(Math.abs(v.diffPct))}%`;
  $("now-sub").textContent = NOW_SUB[v.now];
  setStat("s-now", TONE[v.now]);

  $("hist-value").textContent = `${num(0).format(pct)}%`;
  $("hist-sub").textContent = HIST_SUB[v.history];
  setStat("s-hist", TONE[v.history]);

  $("parity-value").textContent = brl.format(today);
  $("parity-sub").textContent =
    delivery === "now" ? `${cfg.name}, disponível, ${fmtDate}` : `${cfg.name}, entrega ${monthLabel(delivery)}`;

  renderCalc([
    [`${contractLabel} (${fmtDate})`, `${num(2).format(exchangePrice)} ${cfg.unitShort}`],
    ["Prêmio", `${num(2).format(premium)} ${cfg.unitShort}`],
    ["Unidades por saca", num(4).format(unitsPerSack(cfg))],
    [`Dólar PTAX (${spotDate.split("-").reverse().join("/")})`, `R$ ${num(4).format(usdbrl)}`],
    ["Preço no porto", brl.format(portPrice)],
    [regionLabel(), `− ${brl.format(freight)}`],
    ["Paridade", brl.format(today), true],
  ]);
  $("result").hidden = false;
  saveState({ key, delivery, offer, premium, freight });
  shareText = [
    `BasisCheck · ${cfg.name}${delivery === "now" ? "" : `, entrega ${monthLabel(delivery)}`}`,
    `Oferta: ${brl.format(offer)}/saca`,
    `Paridade: ${brl.format(today)} (${$("now-value").textContent})`,
    `Percentil em 5 anos: ${num(0).format(pct)}%`,
  ].join("\n");
  attachHover(renderChart(history, offer), history, offer);
}

// ---- Compartilhar -------------------------------------------------------
// O resultado vai no "#" do link. Essa parte do endereço nunca é enviada ao
// servidor: fica só no navegador de quem abre o link.
let shareText = "";

function saveState({ key, delivery, offer, premium, freight }) {
  const params = new URLSearchParams({
    p: key,
    e: delivery,
    o: offer.toFixed(2),
    pr: premium.toFixed(2),
    f: freight.toFixed(2),
  });
  const region = $("region").value;
  if (region) params.set("r", region);
  history.replaceState(null, "", `#${params}`);
}

function restoreState() {
  if (location.hash.length < 2 || location.hash.length > 300) return false;
  const params = new URLSearchParams(location.hash.slice(1));
  const key = params.get("p");
  if (!key || !Object.hasOwn(commodities, key)) return false;
  $("commodity").value = key;
  onCommodityChange();

  const delivery = params.get("e");
  if (delivery && [...$("delivery").options].some((o) => o.value === delivery)) $("delivery").value = delivery;
  const region = params.get("r");
  if (region && [...$("region").options].some((o) => o.value === region)) {
    $("region").value = region;
    onRegionChange();
  }
  const fields = [["o", "offer", 1, 100000], ["pr", "premium", -1000, 1000], ["f", "freight", 0, 10000]];
  for (const [param, id, min, max] of fields) {
    const raw = params.get(param);
    if (raw === null) continue;
    const n = parseNumber(raw, { min, max });
    if (!Number.isNaN(n)) $(id).value = num(2).format(n);
  }
  return true;
}

function shareWhatsApp() {
  if (!shareText) return;
  const url = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${location.href}`)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

async function copyLink() {
  const btn = $("share-copy");
  try {
    await navigator.clipboard.writeText(location.href);
    btn.textContent = "Link copiado";
  } catch {
    btn.textContent = "Não deu para copiar";
  }
  setTimeout(() => { btn.textContent = "Copiar link"; }, 2000);
}

async function init() {
  try {
    commodities = await loadJson("data/commodities.json");
  } catch {
    return showError("Não deu para carregar a lista de produtos. Tente recarregar a página.");
  }
  try {
    const data = await loadJson("data/regions.json");
    if (isValidRegions(data)) regions = data.regions;
  } catch {
    // Sem a tabela de fretes o site continua funcionando com frete digitado.
  }
  try {
    const data = await loadJson("data/curve.json");
    if (isValidCurves(data)) curves = data.curves;
  } catch {
    // Sem a curva futura o site continua funcionando só com entrega disponível.
  }
  $("region").addEventListener("change", onRegionChange);
  $("freight").addEventListener("input", () => {
    $("region").value = "";
    $("region-note").hidden = true;
  });

  const select = $("commodity");
  for (const [key, cfg] of Object.entries(commodities)) {
    select.append(new Option(cfg.name, key));
  }
  select.addEventListener("change", onCommodityChange);
  onCommodityChange();
  $("form").addEventListener("submit", onSubmit);
  $("share-wa").addEventListener("click", shareWhatsApp);
  $("share-copy").addEventListener("click", copyLink);
  if (restoreState()) $("form").requestSubmit();

  getSeries(select.value)
    .then((d) => {
      const when = new Date(d.updated);
      if (!Number.isNaN(when.getTime())) {
        const el = $("updated");
        el.textContent = `Atualizado em ${when.toLocaleDateString("pt-BR")}`;
        el.hidden = false;
      }
    })
    .catch(() => {});
}

init();
