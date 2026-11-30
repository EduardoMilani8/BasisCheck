# Política de segurança

## Como relatar uma vulnerabilidade

Não abra uma issue pública. Use o botão **"Report a vulnerability"** na aba **Security** deste repositório (relato privado do GitHub).

Inclua o que encontrou, como reproduzir e o impacto que você imagina. Respondemos assim que possível.

## Escopo

O BasisCheck é um site estático: não tem servidor, banco de dados, login nem coleta de dados do usuário. Interessam especialmente:

- execução de código na página (XSS) ou falha na Content Security Policy;
- formas de adulterar os dados publicados (fluxo de atualização, GitHub Actions);
- dependências ou Actions comprometidas.
