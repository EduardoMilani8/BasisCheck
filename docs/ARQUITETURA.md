# Como o BasisCheck funciona

O BasisCheck tem duas partes que não se falam diretamente:

1. **O robô (GitHub Actions)**, que todo dia útil busca os dados nas fontes, confere e salva no repositório.
2. **O site (GitHub Pages)**, que só lê esses arquivos salvos e faz a conta no navegador de quem usa.

Não existe servidor próprio nem banco de dados. Os "dados" são arquivos `.json` dentro do repositório.

## Visão geral

```mermaid
flowchart TB
    subgraph Fontes["Fontes externas"]
        YF["Yahoo Finance<br/>Chicago (CBOT) e Nova York (ICE)<br/>histórico + vencimentos futuros"]
        BCB1["Banco Central<br/>Dólar PTAX"]
        BCB2["Banco Central<br/>Inflação IPCA"]
        FRETE["SIFRECA/ESALQ e Conab<br/>fretes (atualização manual)"]
    end

    subgraph Robo["Robô: GitHub Actions"]
        CRON(["Todo dia útil<br/>19h de Brasília"])
        SCRIPT["update_data.py<br/>baixa os dados"]
        CHECK{"Dados fazem<br/>sentido?"}
        STOP["Para e mantém<br/>os dados antigos"]
        SAVE["Salva os .json<br/>e faz commit"]
    end

    subgraph Repo["Repositório no GitHub"]
        DATA[("data/<br/>soja.json, milho.json,<br/>trigo.json, cafe.json,<br/>curve.json")]
        CFG[("data/<br/>commodities.json<br/>regions.json")]
        SITE["index.html<br/>assets/app.js<br/>assets/calc.js"]
    end

    subgraph Publica["Publicação: GitHub Actions"]
        TEST["Roda os testes<br/>da conta"]
        DEPLOY["Publica no<br/>GitHub Pages"]
    end

    USER["Navegador do vendedor<br/>a conta roda aqui"]
    WA["WhatsApp<br/>link com o resultado"]

    CRON --> SCRIPT
    YF --> SCRIPT
    BCB1 --> SCRIPT
    BCB2 --> SCRIPT
    SCRIPT --> CHECK
    CHECK -- não --> STOP
    CHECK -- sim --> SAVE
    SAVE --> DATA
    FRETE -. "pessoa atualiza à mão" .-> CFG
    DATA --> TEST
    CFG --> TEST
    SITE --> TEST
    TEST --> DEPLOY
    DEPLOY --> USER
    USER -- "Compartilhar" --> WA
    WA -- "outra pessoa abre o link" --> USER
```

**Linha cheia** = acontece sozinho. **Linha pontilhada** = alguém precisa fazer à mão.

## O dia a dia do robô

```mermaid
sequenceDiagram
    autonumber
    participant R as Robô (Atualizar dados)
    participant Y as Yahoo Finance
    participant B as Banco Central
    participant G as Repositório
    participant P as Publicação (Publicar site)
    participant S as Site no ar

    Note over R: Dia útil, 19h de Brasília
    R->>B: Dólar PTAX (10 anos)
    R->>B: IPCA mensal (10 anos)
    loop Soja, milho, trigo, café
        R->>Y: Fechamento diário (10 anos)
        R->>Y: Preço de cada vencimento futuro
        R->>R: Confere faixa de preço, tamanho e data
    end
    alt Tudo certo
        R->>G: Commit "Atualiza dados de mercado"
        G->>P: Robô terminou com sucesso
        P->>P: Roda os testes
        P->>S: Publica a nova versão
    else Algo estranho
        R-->>G: Não salva nada (dados antigos continuam)
    end
```

## O que acontece quando o vendedor usa o site

```mermaid
sequenceDiagram
    autonumber
    actor V as Vendedor
    participant N as Navegador
    participant S as Site (GitHub Pages)

    V->>N: Abre o site
    N->>S: Pede a página e os arquivos .json
    S-->>N: Página + dados do último fechamento
    V->>N: Escolhe produto, entrega, região e digita a oferta
    N->>N: Valida os números
    N->>N: Calcula paridade, percentil e gráfico
    N-->>V: Mostra o resultado
    opt Compartilhar
        V->>N: Enviar no WhatsApp
        N-->>V: Abre o WhatsApp com a mensagem e o link
    end
    Note over N,S: O que o vendedor digita nunca é enviado ao site
```

## Onde fica cada coisa

| Parte | Arquivo | Muda sozinho? |
|---|---|---|
| Robô que busca os dados | [`.github/workflows/update-data.yml`](../.github/workflows/update-data.yml) + [`scripts/update_data.py`](../scripts/update_data.py) | — |
| Publicação do site | [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) | — |
| Histórico de preços | `data/soja.json`, `milho.json`, `trigo.json`, `cafe.json` | ✅ todo dia útil |
| Vencimentos futuros | `data/curve.json` | ✅ todo dia útil |
| Produtos (fichas) | [`data/commodities.json`](../data/commodities.json) | ❌ manual |
| Fretes por região | [`data/regions.json`](../data/regions.json) | ❌ manual |
| Página | [`index.html`](../index.html), [`assets/style.css`](../assets/style.css) | ❌ |
| Tela e interação | [`assets/app.js`](../assets/app.js) | ❌ |
| Conta (com testes) | [`assets/calc.js`](../assets/calc.js), [`tests/calc.test.js`](../tests/calc.test.js) | ❌ |

## Como forçar uma atualização

No GitHub: aba **Actions** → **Atualizar dados** → **Run workflow**. Em ~1 minuto os dados são baixados e o site é republicado.

Veja também: [FUNCIONALIDADES.md](FUNCIONALIDADES.md) e [PREVISAO.md](PREVISAO.md).
