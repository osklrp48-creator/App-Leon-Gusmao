# Léon Gusmão Fisioterapia

App (PWA) de agenda, pacientes, prontuário e financeiro do Léon Gusmão,
fisioterapeuta domiciliar em Salvador. Instala no iPhone pela Tela de Início,
funciona também no computador, e os dados ficam sincronizados na nuvem
(Supabase) em tempo real.

## O que o app faz

- **Agenda:** visão por semana e por dia, atendimentos que se repetem toda
  semana, duração, status (agendado, realizado, faltou, cancelado), botão de
  confirmação pelo WhatsApp com a mensagem pronta e rota pelo Apple Mapas,
  Waze ou Google Maps. Lembretes 1 h e 30 min antes.
- **Pacientes:** ficha com perfil (idoso, atleta...), contato, endereço e
  referência de acesso, responsável/familiar, CPF para recibo e registro do
  consentimento LGPD.
- **Prontuário:** avaliação fisioterapêutica (queixa, história, exame físico,
  diagnóstico cinético-funcional, objetivos, plano) e evoluções por sessão,
  com escala de dor (EVA 0–10). Exporta o prontuário completo em PDF.
- **Financeiro:** sessão avulsa (gera cobrança ao marcar "realizado"), pacote
  de sessões (desconta a cada sessão realizada) e mensalidade (lança a
  cobrança de cada mês). Contas a receber, recebidos por forma de pagamento,
  despesas por categoria, **recibo em PDF numerado** e relatório mensal em PDF.
- **Visual:** modo escuro no verde da marca, com Painel mostrando a meta mensal
  em anel de progresso e Agenda com calendário do mês.
- **Segurança:** login por e-mail e senha, PIN no aparelho com bloqueio
  automático em segundo plano, isolamento total por conta no banco (RLS),
  backup completo em arquivo.

## 1. Criar o banco de dados (Supabase)

1. Em [supabase.com](https://supabase.com), crie um projeto novo. Em
   **Region**, escolha **South America (São Paulo)** para os dados ficarem no
   Brasil.
2. Abra **SQL Editor > New query**, cole todo o conteúdo de
   [`supabase/schema.sql`](./supabase/schema.sql) e clique em **Run**.
   Ele cria as tabelas, as regras de segurança e a sincronização em tempo real.
3. Em **Authentication > Sign In / Providers > Email**, desative
   **Confirm email** (evita o passo de confirmar o e-mail na criação da conta).
4. Em **Project Settings > Data API**, copie a **Project URL**. Em
   **Project Settings > API Keys**, copie a chave **anon / publishable**.

5. Em **Authentication > URL Configuration**, coloque o endereço do app
   publicado em **Site URL** e adicione `https://SEU-APP.vercel.app/**` em
   **Redirect URLs**. É para onde o link de "Esqueci minha senha" leva.
6. O e-mail padrão do Supabase só entrega para e-mails da equipe do projeto.
   Para o "Esqueci minha senha" chegar ao Léon, convide o e-mail dele em
   **Organization > Team** ou configure um SMTP próprio em
   **Authentication > Emails > SMTP Settings**.

## 2. Publicar (Vercel)

1. Em [vercel.com](https://vercel.com), **Add New > Project** e importe este
   repositório. O Vercel detecta o Vite sozinho.
2. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_ANON_KEY` com os valores do passo anterior e faça o deploy.

## 3. Primeiro acesso e instalação no iPhone

1. No Safari do iPhone, abra o endereço do Vercel, toque em **Criar conta** e
   use o e-mail e a senha do Léon. Depois crie o PIN de 4 dígitos.
2. **Importante:** depois de criar a conta, volte ao Supabase em
   **Authentication > Sign In / Providers** e desligue **Allow new users to
   sign up**. Assim ninguém mais consegue criar conta no app.
3. No Safari, toque em **Compartilhar > Adicionar à Tela de Início**. Abra o
   app pelo ícone e, em **Mais > Configurações**, ative os lembretes.
4. Em **Mais > Meus dados profissionais**, preencha CPF, Crefito e telefone
   (aparecem nos recibos). Em **Mais > Serviços e valores**, ajuste os preços.

## Rodando localmente

```bash
cp .env.example .env   # e preencha as duas variáveis
npm install
npm run dev
npm run build          # build de produção em dist/
```

## Limitações conhecidas

- No iPhone, os lembretes só chegam com o app instalado na Tela de Início
  (iOS 16.4+) e enquanto ele está aberto ou foi usado há pouco. Não há
  servidor de push.
- O app não emite nota fiscal; o recibo serve para reembolso de plano de
  saúde e declaração de imposto de renda do paciente.

## Estrutura

```
supabase/schema.sql   Tabelas, RLS e realtime (rodar uma vez no SQL Editor)
src/
  db/                 Tipos e cache local mínimo (PIN e lembretes)
  lib/
    cloudRepo.ts      CRUD genérico por tabela (Supabase)
    logic.ts          Regras: série semanal, conclusão, pacotes, mensalidades, valor por extenso
    pdf.ts            Recibo, relatório mensal e prontuário em PDF
  screens/
    agenda/           Agenda semanal, formulário e cartão de atendimento
    patients/         Lista, ficha, prontuário e planos
    finance/          Financeiro, receitas, despesas e recibos
  sw.ts               Service worker (cache offline e lembretes)
```
