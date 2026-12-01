// Contas do BasisCheck. Sem acesso à página: só números entram e saem,
// para poderem ser testadas com `node --test`.

/** Quantas unidades da bolsa (bushels, libras-peso...) cabem em uma saca. */
export function unitsPerSack(cfg) {
  return cfg.sackKg / cfg.kgPerUnit;
}

/**
 * Preço de paridade em R$/saca:
 *   (bolsa + prêmio) [centavos de US$/unidade] / 100 × unidades por saca × dólar − frete
 */
export function parity({ exchangePrice, premium, usdbrl, freight, cfg }) {
  return ((exchangePrice + premium) / 100) * unitsPerSack(cfg) * usdbrl - freight;
}

/**
 * Paridade de cada dia dos últimos `years` anos, em reais de hoje (corrigida pelo IPCA).
 * O frete é informado em reais de hoje, então é descontado depois da correção.
 */
export function historicalParity(rows, { premium, freight, cfg, years = 5 }) {
  if (rows.length === 0) return [];
  const last = rows[rows.length - 1][0];
  const cutoff = shiftYears(last, -years);
  const out = [];
  for (const [date, exchangePrice, usdbrl, inflationFactor] of rows) {
    if (date < cutoff) continue;
    const nominalPort = parity({ exchangePrice, premium, usdbrl, freight: 0, cfg });
    out.push({ date, value: nominalPort * inflationFactor - freight });
  }
  return out;
}

/** Fração (0 a 100) dos valores históricos que ficaram abaixo ou iguais a `x`. */
export function percentile(values, x) {
  if (values.length === 0) return NaN;
  let below = 0;
  for (const v of values) if (v <= x) below += 1;
  return (below / values.length) * 100;
}

/**
 * Transforma os números em uma conclusão curta para o vendedor.
 * Limites: ±1% em relação à paridade de hoje; 20% / 80% no histórico.
 */
export function verdict(offer, parityToday, pct) {
  const diffPct = ((offer - parityToday) / parityToday) * 100;
  let now;
  if (diffPct >= 1) now = "above";
  else if (diffPct <= -1) now = "below";
  else now = "fair";

  let history;
  if (pct >= 80) history = "high";
  else if (pct <= 20) history = "low";
  else history = "middle";

  return { diffPct, now, history };
}

/**
 * Lê um número digitado em formato brasileiro ("1.234,56") ou simples ("1234.56").
 * Devolve NaN se não for um número válido dentro do intervalo.
 */
export function parseNumber(text, { min, max }) {
  if (typeof text !== "string") return NaN;
  let s = text.trim().replace(/^R\$\s*/i, "");
  if (s.length === 0 || s.length > 20) return NaN;
  if (!/^-?[\d.,]+$/.test(s)) return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1) return NaN;
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) return NaN;
  return n;
}

function shiftYears(isoDate, delta) {
  const y = Number(isoDate.slice(0, 4)) + delta;
  return `${y}${isoDate.slice(4)}`;
}

/** Frete de uma região em R$/saca. A Conab publica grãos em R$/t e café em R$/saca. */
export function regionFreight(region, sackKg) {
  if (typeof region.perSack === "number") return region.perSack;
  return (region.perTon * sackKg) / 1000;
}

/**
 * Contrato da bolsa usado para uma entrega futura: o primeiro vencimento no mês
 * da entrega ou depois dele (é assim que o prêmio dos portos é cotado).
 * `delivery` no formato "AAAA-MM". Devolve undefined se não houver contrato.
 */
export function contractFor(curve, delivery) {
  return [...curve].sort((a, b) => (a.month < b.month ? -1 : 1)).find((c) => c.month >= delivery);
}
