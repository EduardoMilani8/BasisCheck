"""Baixa o histórico de preços e grava data/<produto>.json.

Fontes:
  - Bolsa (CBOT/ICE): Yahoo Finance, contrato contínuo do primeiro vencimento.
  - Dólar: PTAX venda, Banco Central (SGS série 1).
  - Inflação: IPCA mensal, Banco Central (SGS série 433).

Só usa a biblioteca padrão do Python, pra não depender de pacotes de terceiros.
Antes de gravar, confere se os números fazem sentido. Se algo parecer errado,
o script para sem sobrescrever os dados bons que já existem.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
YEARS = 10
TIMEOUT = 30
MAX_BYTES = 20 * 1024 * 1024
USER_AGENT = "Mozilla/5.0 (compatible; BasisCheck data updater)"

# Só aceitamos baixar destes servidores.
ALLOWED_HOSTS = {"query1.finance.yahoo.com", "api.bcb.gov.br"}


class DataError(Exception):
    pass


def fetch_json(url: str):
    host = urllib.parse.urlparse(url).hostname
    if urllib.parse.urlparse(url).scheme != "https" or host not in ALLOWED_HOSTS:
        raise DataError(f"servidor não permitido: {host}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        body = resp.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise DataError(f"resposta grande demais: {url}")
    return json.loads(body)


def fetch_exchange(symbol: str, start: dt.date) -> dict[str, float]:
    """Fechamento diário da bolsa, em centavos de US$ por unidade."""
    period1 = int(dt.datetime.combine(start, dt.time(), dt.timezone.utc).timestamp())
    period2 = int(dt.datetime.now(dt.timezone.utc).timestamp())
    url = (
        "https://query1.finance.yahoo.com/v8/finance/chart/"
        + urllib.parse.quote(symbol, safe="")
        + f"?period1={period1}&period2={period2}&interval=1d"
    )
    result = fetch_json(url)["chart"]["result"][0]
    tz_offset = int(result["meta"].get("gmtoffset", 0))
    closes = result["indicators"]["quote"][0]["close"]
    out: dict[str, float] = {}
    for ts, close in zip(result["timestamp"], closes):
        if close is None:
            continue
        day = dt.datetime.fromtimestamp(ts + tz_offset, dt.timezone.utc).date()
        out[day.isoformat()] = float(close)
    return out


MONTH_CODES = "FGHJKMNQUVXZ"  # janeiro (F) a dezembro (Z), padrão das bolsas americanas
CURVE_MONTHS_AHEAD = 15


def fetch_curve(cfg: dict) -> list[dict]:
    """Último preço de cada vencimento futuro nos próximos meses (para venda de safra futura)."""
    fut = cfg["futures"]
    today = dt.date.today()
    out = []
    for ahead in range(CURVE_MONTHS_AHEAD):
        year = today.year + (today.month - 1 + ahead) // 12
        month = (today.month - 1 + ahead) % 12 + 1
        letter = MONTH_CODES[month - 1]
        if letter not in fut["months"]:
            continue
        code = f"{fut['root']}{letter}{year % 100:02d}"
        url = (
            "https://query1.finance.yahoo.com/v8/finance/chart/"
            + urllib.parse.quote(code + fut["suffix"], safe="")
            + "?range=5d&interval=1d"
        )
        try:
            meta = fetch_json(url)["chart"]["result"][0]["meta"]
        except (urllib.error.URLError, KeyError, IndexError, TypeError, ValueError):
            continue  # vencimento sem negociação ainda
        price = meta.get("regularMarketPrice")
        when = meta.get("regularMarketTime")
        if not isinstance(price, (int, float)) or not isinstance(when, int):
            continue
        day = dt.datetime.fromtimestamp(when, dt.timezone.utc).date()
        if (today - day).days > 14:
            continue
        out.append({"code": code, "month": f"{year}-{month:02d}", "price": round(float(price), 4), "date": day.isoformat()})
    return out


def validate_curve(name: str, cfg: dict, curve: list[dict]) -> None:
    if len(curve) < 3:
        raise DataError(f"{name}: poucos vencimentos futuros ({len(curve)})")
    for c in curve:
        if not (cfg["minPrice"] <= c["price"] <= cfg["maxPrice"]):
            raise DataError(f"{name}: preço futuro fora do esperado em {c['code']}: {c['price']}")


def fetch_sgs(series: int, start: dt.date) -> list[tuple[dt.date, float]]:
    """Série do Banco Central. A API limita consultas a 10 anos por vez."""
    url = (
        f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{series}/dados"
        f"?formato=json&dataInicial={start:%d/%m/%Y}&dataFinal={dt.date.today():%d/%m/%Y}"
    )
    rows = fetch_json(url)
    return [(dt.datetime.strptime(r["data"], "%d/%m/%Y").date(), float(r["valor"])) for r in rows]


def inflation_factors(ipca: list[tuple[dt.date, float]]) -> dict[str, float]:
    """Fator que leva um valor de cada mês para reais do último mês com IPCA publicado."""
    index = 1.0
    levels: dict[str, float] = {}
    for month, pct in sorted(ipca):
        index *= 1 + pct / 100
        levels[month.strftime("%Y-%m")] = index
    latest = index
    # O valor de um mês já inclui a inflação daquele mês, então corrigimos a partir do fim dele.
    return {m: latest / lvl for m, lvl in levels.items()}


def validate(name: str, cfg: dict, rows: list[list], previous_len: int) -> None:
    if len(rows) < 250 * (YEARS - 2):
        raise DataError(f"{name}: poucos dias de dados ({len(rows)})")
    if previous_len and len(rows) < previous_len * 0.9:
        raise DataError(f"{name}: histórico encolheu de {previous_len} para {len(rows)} dias")
    for date, price, usd, infl in rows:
        if not (cfg["minPrice"] <= price <= cfg["maxPrice"]):
            raise DataError(f"{name}: preço fora do esperado em {date}: {price}")
        if not (1.0 <= usd <= 15.0):
            raise DataError(f"{name}: dólar fora do esperado em {date}: {usd}")
        if not (1.0 <= infl <= 5.0):
            raise DataError(f"{name}: fator de inflação fora do esperado em {date}: {infl}")
    last = dt.date.fromisoformat(rows[-1][0])
    if (dt.date.today() - last).days > 14:
        raise DataError(f"{name}: último dado é antigo ({last})")


def main() -> int:
    commodities = json.loads((DATA / "commodities.json").read_text(encoding="utf-8"))
    start = dt.date.today().replace(year=dt.date.today().year - YEARS) + dt.timedelta(days=1)

    ptax = dict((d.isoformat(), v) for d, v in fetch_sgs(1, start))
    infl = inflation_factors(fetch_sgs(433, start.replace(day=1)))
    latest_ipca_month = max(infl)
    curves: dict[str, list[dict]] = {}

    for key, cfg in commodities.items():
        prices = fetch_exchange(cfg["symbol"], start)
        rows: list[list] = []
        last_usd = None
        all_days = sorted(set(prices) | set(ptax))
        for day in all_days:
            if day in ptax:
                last_usd = ptax[day]
            if day not in prices or last_usd is None:
                continue
            month = day[:7]
            factor = infl.get(month, 1.0) if month <= latest_ipca_month else 1.0
            rows.append([day, round(prices[day], 4), round(last_usd, 4), round(factor, 5)])

        out_path = DATA / f"{key}.json"
        previous_len = 0
        if out_path.exists():
            previous_len = len(json.loads(out_path.read_text(encoding="utf-8")).get("rows", []))
        validate(key, cfg, rows, previous_len)

        payload = {
            "updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "inflationBase": latest_ipca_month,
            "columns": ["date", "exchangePrice", "usdbrl", "inflationFactor"],
            "rows": rows,
        }
        tmp = out_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
        tmp.replace(out_path)
        print(f"{key}: {len(rows)} dias, último {rows[-1]}")

        curve = fetch_curve(cfg)
        validate_curve(key, cfg, curve)
        curves[key] = curve
        print(f"{key}: vencimentos {[c['code'] for c in curve]}")

    curve_path = DATA / "curve.json"
    tmp = curve_path.with_suffix(".json.tmp")
    tmp.write_text(
        json.dumps({"updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "curves": curves},
                   separators=(",", ":")),
        encoding="utf-8",
    )
    tmp.replace(curve_path)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (DataError, KeyError, IndexError, ValueError) as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        sys.exit(1)
