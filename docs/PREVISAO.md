# Previsão de preço (fase 3): anotações

> Status: **ideia guardada para a fase 3**. Nada disso foi construído ainda.
> Anotado em 30/11/2026, a partir da conversa sobre "vai subir / vai descer".

## A ideia

Uma janela no site que mostra a tendência do preço: se deve subir, descer ou ficar de lado, com base no histórico e nas notícias.

## Dá pra fazer?

**Dá, mas não do jeito "vai subir / vai descer" com certeza.** Nem os grandes bancos e tradings acertam a direção do preço com folga. Se acertassem sempre, ganhariam todo o dinheiro do mercado.

O que dá pra fazer bem:

1. **Sazonalidade.** O preço costuma cair na colheita do Brasil (fev–abr) e dos EUA (set–out) e subir na entressafra. Isso aparece no histórico que já temos, é fácil de mostrar e é bem útil. Exemplo: "nos últimos 10 anos, de março pra julho a soja subiu em 7 de 10 anos".
2. **Leitura dos fatores que mexem no preço.** Relatórios do USDA (WASDE), safra da Conab, clima nos EUA e na Argentina, posição dos fundos em Chicago (CFTC) e o dólar. Uma IA consegue ler essas notícias todo dia e resumir: "fatores de alta: X, Y; fatores de baixa: Z".
3. **Uma "probabilidade" em vez de certeza.** Exemplo: "60% de chance de estar acima do preço de hoje em 30 dias", com uma faixa provável.

## Cuidados

- **Mostrar o histórico de acertos** da própria previsão, pra ninguém confiar mais do que deve.
- Deixar claro que é **contexto, não recomendação**. Se o vendedor segurar a soja porque o site disse "vai subir" e o preço cair, vocês têm um problema sério de confiança e até jurídico.
- Mostrar sempre a **incerteza** (faixa provável), nunca um número só.

## Ordem sugerida

1. **Sazonalidade**: barata, honesta e útil. Usa só os dados que o site já tem.
2. **Resumo diário de notícias com IA**: fatores de alta e de baixa, com link para as fontes.
3. **Modelo de probabilidade**: só depois de ter histórico suficiente para medir os acertos.

## Fontes a avaliar quando chegar a hora

| Fonte | O que traz | Observação |
|---|---|---|
| USDA WASDE | Oferta e demanda mundial, mensal | Gratuito |
| Conab | Estimativa da safra brasileira, mensal | Gratuito |
| CFTC Commitments of Traders | Posição dos fundos em Chicago, semanal | Gratuito |
| Clima (NOAA, INMET) | Chuva e temperatura nas regiões produtoras | Gratuito |
| Notícias do agro | Contexto do dia | Verificar termos de uso de cada site |
