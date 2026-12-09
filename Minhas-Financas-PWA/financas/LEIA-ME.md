# Minhas Finanças — PWA com SQLite local

App de finanças pessoais feito com **HTML + CSS + Bootstrap 5 + JavaScript**. É um **PWA**, então pode ser instalado no Android, iPhone/iPad, tablet, PC e notebook. O banco de dados é **SQLite**: o sql.js (WebAssembly) roda dentro do navegador e o arquivo `.sqlite` fica gravado no IndexedDB do próprio aparelho.

Tudo funciona offline e nenhum dado sai do aparelho.

## O que o app faz (versão 2.0)

**Dia a dia**
- **Painel**: resultado previsto do mês, saldo em dinheiro, nas contas e nos benefícios, quanto falta pagar em cada cartão, limite disponível, avisos, vencimentos e compromissos dos próximos 12 meses.
- **Lançamentos**: incluir, editar e excluir. Formas de pagamento: débito, Pix, dinheiro, transferência/boleto, cartão benefício (VA/VR, com complemento por outra forma quando falta saldo), Pix parcelado, crédito à vista, crédito parcelado e Pix no crédito. Também registra IOF/taxas, compra internacional (moeda × cotação), “para quem é” e reembolso.
- **Cartões**: faturas pelo dia de fechamento, pagamento total ou parcial (editável), renegociação/parcelamento de fatura, rotativo e “desfazer”.
- **Gastos por categoria**: ranking, percentual, média por mês, comparação com o período anterior, “onde mais gastou”, filtro por pessoa e desconto dos reembolsos.

**Dinheiro**
- **Contas e benefícios**: conta corrente, salário, digital, poupança, carteira (dinheiro) e cartões benefício (Pluxee, VR, Alelo, Ticket, Flash, Caju…), cada um com saldo próprio. Cadastro rápido para Banco do Brasil, Nubank, C6 Bank e Caixa Tem.
- **Salário e fixos**: salário em formato de holerite (bruto, proventos, INSS, IRRF e outros descontos, que dão o líquido), pago em dia fixo ou no Nº dia útil, em conta ou em dinheiro. Horas extras, comissões, 13º (1ª e 2ª parcelas), férias e adiantamentos têm controle anual de bruto, INSS, IRRF e líquido. Também ficam aqui a recarga mensal do VA/VR e os gastos fixos mensais ou anuais (IPVA, IPTU, licenciamento, em X parcelas).
- **A receber**: reembolsos por pessoa (ex.: o Wellhub do seu pai pago no seu cartão). Ao marcar como recebido, a entrada cai na conta escolhida, e dá para desfazer.

**Patrimônio – Veículos e imóveis**
- **Veículos**: cadastro de carros e motos; abastecimentos (litros, combustível, tanque cheio); quilometragem; consumo médio (km/l); custo por km; IPVA, licenciamento, seguro e multas; troca de óleo e revisões com lembretes por km ou por tempo; manutenção preventiva e corretiva; controle de pneus (posição, km e vida útil); custo mensal e anual; serviços e peças detalhados em cada gasto.
- **Imóveis**: casa própria (quitada ou financiada), em construção (orçamento, gasto por etapa e % do orçamento) e aluguel (fim do contrato, reajuste, aluguel recebido). Mostra valorização, custo mensal e anual, receitas, resultado e rentabilidade.

**Notificações** (sino no topo e Painel): fatura fechando, vencendo ou vencida; limite alto; conta negativa; saldo baixo do benefício; cobranças de fixos e impostos anuais; salário caindo; reembolsos atrasados; manutenção e pneus; contrato e reajuste do aluguel; obra acima do orçamento; gastos acima da média; mês no vermelho; backup atrasado. Se o navegador permitir, também aparecem como notificação do sistema.

**Outros**: modo privacidade (esconde os valores), tema claro/escuro/automático, campos que se formatam sozinhos (R$, %, litros, moeda), importação de CSV/OFX, arquivados (reativar ou excluir de vez), backup .sqlite e exportação CSV.

## Como usar

**O mais simples: use o arquivo único `Minhas-Financas.html`.** Basta dar dois cliques (Chrome, Edge ou Firefox no PC/notebook, ou Chrome no Android). Os dados ficam no navegador e vinculados ao local do arquivo: mantenha o arquivo sempre na mesma pasta e abra sempre no mesmo navegador.

Esta pasta é a versão PWA, que pode ser instalada e funciona no iPhone. Ela precisa ser aberta por `http://localhost` ou `https://`:

### 1) Só no PC/notebook (100% local)
Na pasta do app, rode um dos comandos abaixo e abra `http://localhost:8080`:

```
python -m http.server 8080
```
ou, com Node.js:
```
npx serve -l 8080
```
(No VS Code também serve a extensão **Live Server**.)

No Chrome ou Edge, clique no ícone **Instalar** da barra de endereço. A partir daí o app abre pelo atalho, mesmo sem internet.

### 2) Celular e tablet (Android e iPhone)
Para instalar um PWA, o celular precisa abrir o app **uma vez por um endereço HTTPS**. Dá para publicar só os arquivos da pasta (que são estáticos) em um serviço gratuito como **GitHub Pages**, **Netlify Drop** (arraste a pasta) ou **Cloudflare Pages**.
**Os seus dados não vão para esse serviço**: eles continuam no banco SQLite de cada aparelho.

- **Android (Chrome)**: abra o link e toque em ⋮ → **Instalar aplicativo**.
- **iPhone/iPad (Safari)**: abra o link e toque em **Compartilhar** → **Adicionar à Tela de Início**.

### Passar dados entre aparelhos
Cada aparelho tem o seu próprio banco. Para levar os dados de um para outro: em **Ajustes → Baixar backup (.sqlite)** em um aparelho, depois **Restaurar backup** no outro.

## Segurança
- Não guarde o número completo do cartão nem o CVV. O app pede apenas os 4 últimos dígitos.
- Faça backups com frequência. Limpar os dados do navegador apaga o banco daquele aparelho.

## Estrutura
```
index.html              tela principal
manifest.webmanifest    configuração do PWA (nome, ícones, cores)
sw.js                   service worker (funcionamento offline)
css/app.css             estilos próprios
js/db.js                banco SQLite: tabelas, gravação no IndexedDB, backup
js/app.js               telas e regras (faturas, parcelas, renegociação)
vendor/                 Bootstrap 5.3.3, Bootstrap Icons 1.11.3 e sql.js 1.12.0 (locais, sem internet)
icons/                  ícones do app
```

### Tabelas do banco
`contas`, `cartoes`, `categorias`, `formas_pagamento`, `lancamentos` (a compra como foi informada, com moeda/cotação/IOF), `parcelas` (cada valor que cai na conta ou na fatura), `pagamentos_fatura`, `renegociacoes`, `assinaturas` (salário/rendas e gastos fixos), `assinatura_meses` e `importacoes`.

### Atualizar o app
Depois de alterar qualquer arquivo, aumente a constante `VERSAO` no começo do `sw.js` para que os aparelhos instalados baixem a nova versão.
