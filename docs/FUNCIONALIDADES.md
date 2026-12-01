# Funcionalidades do BasisCheck

Controle do que o site faz, para que serve cada campo e como cada função funciona por dentro.
**Ao criar ou mudar uma funcionalidade, atualize este arquivo.**

## Resumo

| # | Funcionalidade | Status | Desde |
|---|---|---|---|
| 1 | [Comparar oferta com a paridade de hoje](#1-comparar-oferta-com-a-paridade-de-hoje) | ✅ Feito | 30/11/2026 |
| 2 | [Posição no histórico de 5 anos](#2-posição-no-histórico-de-5-anos) | ✅ Feito | 30/11/2026 |
| 3 | [Gráfico interativo](#3-gráfico-interativo) | ✅ Feito | 30/11/2026 |
| 4 | [Detalhe do cálculo](#4-detalhe-do-cálculo) | ✅ Feito | 30/11/2026 |
| 5 | [Frete por região](#5-frete-por-região) | ✅ Feito | 30/11/2026 |
| 6 | [Venda para safra futura](#6-venda-para-safra-futura) | ✅ Feito | 30/11/2026 |
| 7 | [Compartilhar no WhatsApp e link](#7-compartilhar-no-whatsapp-e-link) | ✅ Feito | 30/11/2026 |
| 8 | [Atualização automática dos dados](#8-atualização-automática-dos-dados) | ✅ Feito | 30/11/2026 |
| 9 | [Vários produtos](#9-vários-produtos) | ✅ Feito | 30/11/2026 |
| 10 | [Segurança](#10-segurança) | ✅ Feito | 30/11/2026 |
| — | Prêmio automático, preço por cidade, mais produtos, dólar futuro | 🔜 Fase 2 | [README](../README.md#roadmap) |
| — | Previsão de preço (tendência) | 🔜 Fase 3 | [PREVISAO.md](PREVISAO.md) |

---

## Campos do formulário

| Campo | Para que serve | Unidade | Valor inicial | Aceita |
|---|---|---|---|---|
| **Produto** | Escolhe o produto e a bolsa de referência | — | Soja | Soja, Milho, Trigo, Café arábica |
| **Entrega** | Quando a mercadoria será entregue. Define qual contrato da bolsa entra na conta | Mês | Disponível (agora) | "Disponível" ou um mês futuro com contrato negociado |
| **Oferta** | O preço que ofereceram ao vendedor | R$ por saca de 60 kg | vazio (obrigatório) | De 1 a 100.000. Aceita `128,50`, `1.234,56` ou `R$ 128,50` |
| **Prêmio** | Quanto o porto paga a mais (ou a menos) que a bolsa | centavos de US$ por unidade da bolsa (¢US$/bu ou ¢US$/lb) | Soja 60, Milho 50, Trigo 0, Café 0 | De −1.000 a 1.000. Os valores iniciais são só ponto de partida; o certo é usar o do dia |
| **Região** | Preenche o frete até o porto | — | Digitar frete | Regiões do produto escolhido, agrupadas por estado |
| **Frete** | Custo de levar a saca até o porto | R$ por saca | 0 (= comparar com o preço no porto) | De 0 a 10.000. Se digitar, a região volta para "Digitar frete" |

---

## 1. Comparar oferta com a paridade de hoje

**Para que serve:** dizer se a oferta está acima, no preço justo ou abaixo do que a saca vale agora.

**Como funciona:**

```
Paridade (R$/saca) = (Bolsa + Prêmio) ÷ 100 × Unidades por saca × Dólar − Frete
```

- **Bolsa**: último fechamento de Chicago (CBOT) ou Nova York (ICE).
- **Unidades por saca**: 60 kg ÷ peso da unidade. Soja e trigo: 2,2046 bushels. Milho: 2,3621 bushels. Café: 132,28 libras-peso.
- **Dólar**: PTAX venda do Banco Central.

**Resultado na tela** (bloco "vs. paridade"):

| Diferença da oferta | Cor | Texto |
|---|---|---|
| +1% ou mais | Verde | Acima do justo |
| entre −1% e +1% | Amarelo | No preço justo |
| −1% ou menos | Vermelho | Abaixo do justo |

O bloco "Paridade" mostra o valor em R$ e a data, ou o mês de entrega quando é venda futura.

**Onde está no código:** `parity()` e `verdict()` em [`assets/calc.js`](../assets/calc.js).

## 2. Posição no histórico de 5 anos

**Para que serve:** dizer se o momento é bom comparado com o passado.

**Como funciona:**
- Calcula a paridade de **cada dia dos últimos 5 anos** com o mesmo prêmio e frete digitados.
- Corrige cada dia pela inflação (**IPCA**), para comparar em reais de hoje.
- O **percentil** é a porcentagem de dias em que a paridade ficou **abaixo ou igual** à oferta.

| Percentil | Cor | Texto |
|---|---|---|
| 80% ou mais | Verde | Entre os melhores momentos |
| entre 20% e 80% | Amarelo | Na média |
| 20% ou menos | Vermelho | Entre os piores momentos |

**Onde está no código:** `historicalParity()` e `percentile()` em [`assets/calc.js`](../assets/calc.js).

## 3. Gráfico interativo

**Para que serve:** ver a paridade dos últimos 5 anos com a oferta como linha de referência.

**Como funciona:**
- Linha verde: paridade de cada dia, corrigida pelo IPCA. Linha tracejada amarela: a oferta.
- **Passando o mouse** (ou o dedo, no celular) aparece: valor da paridade, data e quanto a oferta fica acima ou abaixo daquele dia.
- Feito em SVG puro, sem biblioteca de gráficos.

**Onde está no código:** `renderChart()` e `attachHover()` em [`assets/app.js`](../assets/app.js).

## 4. Detalhe do cálculo

**Para que serve:** mostrar a conta passo a passo, para quem quiser conferir.

**Como funciona:** fica fechado em "Cálculo", abaixo do gráfico. Mostra o contrato da bolsa e a data, o prêmio, as unidades por saca, o dólar, o preço no porto, o frete (com a região) e a paridade final.

## 5. Frete por região

**Para que serve:** o vendedor escolhe a região e o frete até o porto vem preenchido.

**Como funciona:**
- A tabela fica em [`data/regions.json`](../data/regions.json). Foco no **Sul**, com o Rio Grande do Sul primeiro:

| Estado | Regiões | Porto |
|---|---|---|
| Rio Grande do Sul | Carazinho, Cruz Alta, Ijuí, Palmeira das Missões, Passo Fundo, Santa Rosa, Santo Ângelo, São Luiz Gonzaga, Tupanciretã | Rio Grande |
| Paraná | Cascavel, Campo Mourão, Londrina, Toledo, Ponta Grossa | Paranaguá |
| Paraná | Marilândia do Sul | São Francisco do Sul |
| Santa Catarina | Chapecó, Xanxerê, Campos Novos, Canoinhas | São Francisco do Sul |
| Minas Gerais (só café) | Varginha, Guaxupé, São Sebastião do Paraíso | Santos |

- Há dois tipos de valor:
  - **Medido**: tirado de um levantamento oficial (SIFRECA/ESALQ ou Conab), com o mês.
  - **Estimado**: quando não há levantamento público da rota. Conta: **distância pela estrada** (OpenStreetMap/OSRM) **× custo por tonelada·km** de uma rota medida próxima. RS usa Palmeira das Missões → Rio Grande (R$ 0,2735/t·km, SIFRECA ago/2026). SC usa Marilândia do Sul → São Francisco do Sul (R$ 0,3458/t·km, SIFRECA out/2026). Conferência: a distância calculada de Palmeira das Missões ficou 2% da distância da rota medida.
- Na lista, as estimativas aparecem com "(estimado)". Abaixo do formulário aparece a origem do número e o lembrete de usar o prêmio daquele porto.
- Grãos vêm em R$/t e viram R$/saca (× 60 ÷ 1000). Café já vem em R$/saca.
- **Não inclui despesas portuárias.**
- **Atualização: manual.** Os boletins da Conab e o SIFRECA não têm formato aberto para leitura automática.

**Onde está no código:** `regionFreight()` em [`assets/calc.js`](../assets/calc.js); `fillRegions()` e `onRegionChange()` em [`assets/app.js`](../assets/app.js).

## 6. Venda para safra futura

**Para que serve:** avaliar uma oferta de entrega futura (ex.: "entrego em março") pelo preço da bolsa daquele vencimento, e não pelo de hoje.

**Como funciona:**
- O campo **Entrega** lista os meses do próximo até o último vencimento negociado (na soja, até ~14 meses).
- Cada mês usa o **primeiro contrato da bolsa no mês da entrega ou depois**, a mesma regra usada para cotar prêmio nos portos:

| Produto | Meses com contrato |
|---|---|
| Soja | jan, mar, mai, jul, ago, set, nov |
| Milho, trigo, café | mar, mai, jul, set, dez |

  Exemplo na soja: entrega em março usa o contrato de março (ZSH27); em abril usa o de maio (ZSK27).
- **Dólar**: usa a PTAX de hoje (dólar futuro está no roadmap).
- A comparação com o histórico continua usando o histórico do contrato mais próximo.

**Onde está no código:** `contractFor()` em [`assets/calc.js`](../assets/calc.js); `fetch_curve()` em [`scripts/update_data.py`](../scripts/update_data.py); dados em `data/curve.json`.

## 7. Compartilhar no WhatsApp e link

**Para que serve:** mandar o resultado para outra pessoa (comprador, sócio, cooperativa).

**Como funciona:**
- Depois de conferir aparecem dois botões:
  - **Enviar no WhatsApp**: abre o WhatsApp com a mensagem pronta (produto, entrega, oferta, paridade e percentil) e o link.
  - **Copiar link**: copia o endereço com o resultado.
- Os dados vão depois do `#` no endereço (ex.: `#p=soja&e=2027-03&o=150.00&pr=60.00&f=11.70&r=cascavel-pr`). Essa parte **não é enviada ao servidor**.
- Quem abre o link vê o mesmo resultado já calculado, com os dados do dia em que abrir.
- Cada valor do link é conferido antes de usar. Link alterado ou malicioso é ignorado.

| Parâmetro | Campo |
|---|---|
| `p` | Produto |
| `e` | Entrega (`now` ou `AAAA-MM`) |
| `o` | Oferta |
| `pr` | Prêmio |
| `f` | Frete |
| `r` | Região (opcional) |

**Onde está no código:** `saveState()`, `restoreState()`, `shareWhatsApp()` e `copyLink()` em [`assets/app.js`](../assets/app.js).

## 8. Atualização automática dos dados

**Para que serve:** manter os preços em dia sem ninguém precisar mexer.

**Como funciona:**
- Todo **dia útil às 19h (Brasília)** o GitHub roda [`scripts/update_data.py`](../scripts/update_data.py), que baixa:
  - 10 anos de fechamento da bolsa (Yahoo Finance);
  - os vencimentos futuros (Yahoo Finance);
  - o dólar PTAX e o IPCA (Banco Central).
- **Validação antes de salvar**: preço dentro da faixa esperada, histórico sem encolher, dado recente. Se algo vier errado, o robô para e **mantém os dados bons anteriores**.
- Depois de salvar, o site é republicado sozinho.
- Também dá pra rodar à mão pela aba **Actions** do GitHub ("Atualizar dados" → "Run workflow").

## 9. Vários produtos

**Para que serve:** usar a mesma ferramenta para qualquer produto cotado em bolsa.

**Como funciona:** cada produto é uma "ficha" em [`data/commodities.json`](../data/commodities.json), com o código na bolsa, o peso da unidade, o prêmio inicial, a faixa de preço válida e os meses dos contratos. A fórmula é a mesma para todos.

**Para incluir um produto novo:** acrescentar a ficha e rodar o script de dados.

## 10. Segurança

- Site **estático**: sem servidor, banco de dados nem login. Nada do que o usuário digita sai do navegador.
- **Content Security Policy**: só roda código do próprio site.
- Texto vai para a página só como texto puro (`textContent`), nunca como HTML.
- Todo número digitado ou vindo de link passa por validação.
- Dados conferidos no robô e de novo no navegador.
- GitHub: branch `main` protegida, detecção de senhas vazadas, alertas de vulnerabilidade, Actions com permissões mínimas e versões fixadas.
- Para relatar falhas: [SECURITY.md](../SECURITY.md).
