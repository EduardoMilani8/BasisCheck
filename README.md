# BasisCheck

O preço que te ofereceram pela saca está bom?

O BasisCheck compara uma oferta (em R$ por saca) com:

1. **A paridade de hoje**: quanto a saca vale agora, pela bolsa internacional, pelo prêmio no porto e pelo dólar.
2. **O histórico dos últimos 5 anos**, corrigido pela inflação (IPCA), mostrando em que faixa a oferta fica.

Produtos no protótipo: soja, milho, trigo (CBOT, Chicago) e café arábica (ICE, Nova York).

## A conta

```
Paridade (R$/saca) = (Bolsa + Prêmio) ÷ 100 × Unidades por saca × Dólar − Frete
```

- **Bolsa** e **Prêmio** em centavos de dólar por unidade da bolsa (bushel ou libra-peso).
- **Unidades por saca** = 60 kg ÷ peso da unidade (soja: 60 ÷ 27,2155 = 2,2046 bushels).
- **Dólar**: PTAX de venda do Banco Central.
- **Frete**: custo de levar do armazém até o porto, informado pelo usuário.

Cada produto é uma "ficha" em [`data/commodities.json`](data/commodities.json). Para incluir outro produto cotado em bolsa, basta acrescentar uma ficha. A fórmula é a mesma.

## Fontes de dados

| Dado | Fonte | Observação |
|---|---|---|
| Bolsa | Yahoo Finance (contrato contínuo mais próximo) | Fonte não oficial, boa para protótipo. Em produção, trocar por uma fonte licenciada. |
| Dólar | [Banco Central, SGS série 1](https://dadosabertos.bcb.gov.br/) | PTAX venda |
| Inflação | Banco Central, SGS série 433 | IPCA mensal |

O prêmio no porto não tem fonte gratuita confiável, então o usuário informa. Os valores que vêm preenchidos são só um ponto de partida.

Os dados são atualizados todo dia útil por um GitHub Action ([`update-data.yml`](.github/workflows/update-data.yml)).

## Segurança

- **Site 100% estático**: não tem servidor, banco de dados nem login. Nada do que o usuário digita sai do navegador.
- **Content Security Policy** rígida: só roda código do próprio site, sem scripts de terceiros nem CDN.
- Texto vai para a página só por `textContent`, nunca por `innerHTML`, o que evita injeção de código.
- Dados baixados são **validados** (faixas de preço, tamanho do histórico, data recente) antes de serem gravados, e conferidos de novo no navegador.
- GitHub Actions com **permissões mínimas** e versões **fixadas por hash**; Dependabot avisa sobre atualizações.
- Sem dependências de terceiros: o script de dados usa só a biblioteca padrão do Python, e o site usa só JavaScript puro.

Veja [SECURITY.md](SECURITY.md) para relatar uma vulnerabilidade.

## Rodar localmente

```bash
python3 -I scripts/update_data.py   # baixa os dados
python3 -m http.server 8000         # abre em http://localhost:8000
npm test                            # testes da conta (Node 20+)
```

## Aviso

Ferramenta de consulta. Mostra contexto, não é recomendação de compra ou venda.

## Licença

[MIT](LICENSE)
