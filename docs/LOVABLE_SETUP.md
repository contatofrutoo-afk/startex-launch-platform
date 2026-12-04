# Lovable / Supabase setup (itens gerenciados fora do repo)

Este projeto está conectado ao Lovable: **não edite `supabase/migrations/` nem `drizzle/` manualmente** e não coloque segredos no repo. Peça ao Lovable (ou use o editor/MCP) para aplicar o que segue.

## 1) Conta administradora

- **E-mail do dono:** `phoyouagencia@gmail.com`. Criar a conta com esse e-mail **não concede admin automaticamente**: o trigger padrão cria a role `member`.
- A role `admin` vem da aplicação de `docs/sql/grant_admin.sql` no SQL Editor do Lovable Cloud (ou via Lovable). Depois de criar a conta, aplique o SQL e confirme `user_roles`.
- (Opcional) liberar acesso manual em `subscriptions` (`acesso_manual=true`, `status='active'`).

## 2) Banco de dados — ordem dos SQLs

Aplique no SQL Editor do Lovable Cloud (ou peça ao Lovable; não edite `supabase/migrations/` nem `drizzle/` manualmente) nesta ordem:

1. migrations parte 1 — `drizzle/migrations/0000_startex_parte1_membros_trilhas.sql`
2. parte 2/3 — `docs/sql/lovable_cloud_parte2_3.sql` (referência: `drizzle/migrations/0001_startex_parte2_3.sql`)
3. `docs/sql/security_fix.sql`
4. `docs/sql/community.sql`
5. `docs/sql/marketplace.sql`
6. `docs/sql/payment_settings.sql`
7. `docs/sql/mercadopago_price_sync.sql`
8. `docs/sql/grant_admin.sql`
9. `drizzle/migrations/0002_restrict_capas_reads.sql`
10. `docs/sql/events.sql` (tabela de eventos + RLS + capas de eventos; idempotente)
11. `docs/sql/banners.sql` (tabela de banners da aba Trilhas + RLS + leitura das capas; idempotente)

**SQL pronto para colar da parte 2/3:** `docs/sql/lovable_cloud_parte2_3.sql`. Cria tabelas/RLS/políticas abaixo, buckets e políticas de storage:

### `sessions` (lives/hot seats)

- `id uuid pk default gen_random_uuid()`, `title text`, `type text check in ('hot_seat','tira_duvidas','aula_especial')`, `starts_at timestamptz`, `description text`, `join_url text`, `replay_url text`, `created_at timestamptz default now()`
- RLS: SELECT para assinantes ativos/admin (`has_active_access(auth.uid())`); INSERT/UPDATE/DELETE só admin. Conteúdo/links de acesso só para assinantes ativos ou admins.

### `products`

- `id uuid pk default gen_random_uuid()`, `slug text unique`, `name text`, `description text`, `price_cents int`, `member_price_cents int null`, `type text check in ('ebook_pdf','planilha_excel','apresentacao_ppt','ferramenta_html')`, `file_path text`, `cover_url text`, `active bool default true`, `created_at timestamptz default now()`
- RLS: SELECT para authenticated quando `active=true` (loja para cadastrados); escrita só admin.

### `orders`

- `id uuid pk default gen_random_uuid()`, `user_id uuid`, `product_id uuid ref products`, `status text check in ('pending','paid','canceled','refunded')`, `provider text`, `provider_session_id text`, `provider_payment_intent_id text`, `amount_cents int`, `created_at timestamptz default now()`, `updated_at timestamptz default now()`
- RLS: SELECT do próprio usuário (`user_id=auth.uid()`) ou admin; INSERT pelo próprio usuário (pending) permitido; UPDATE de status via service_role/webhook.

### `events` (eventos / ingressos)

- `id uuid pk default gen_random_uuid()`, `title text`, `description text`, `location text`, `starts_at timestamptz`, `price_cents int`, `cover_url text`, `active bool default true`, `created_at`/`updated_at timestamptz`.
- RLS: SELECT para membros autenticados quando `active=true` (admin vê tudo); INSERT/UPDATE/DELETE só admin.
- Capa em `capas` (bucket privado, 2 MB, JPEG/PNG/GIF): leitura via URL assinada para eventos publicados.
- Compra usa o fluxo Mercado Pago existente (`kind: "event"`), com `price_cents` como valor do ingresso.

### `banners` (divulgação no topo de Trilhas)

- `id uuid pk default gen_random_uuid()`, `title text default ''`, `description text default ''`, `image_url text`, `link_url text null`, `active bool default true`, `sort_order int default 0`, `created_at`/`updated_at timestamptz`.
- RLS: SELECT para membros autenticados quando `active=true` (admin vê tudo); INSERT/UPDATE/DELETE só admin.
- Imagem em `capas` (bucket privado, 2 MB): JPG ou PNG, dimensão recomendada **600 × 400**; leitura via URL assinada para banners publicados.
- A aba **Trilhas** exibe os banners ativos ao lado da saudação; com mais de um, alterna automaticamente. Cadastro em **Admin → Banners**.

### Ajustes recomendados

- `profiles`/`subscriptions`: admins podem SELECT todos e gerenciar assinaturas (painel de alunos/vendas).

## 3) Storage buckets

- `capas` **público** (thumbnails/capas).
- `videos` **privado** (aulas) — signed URL para quem tem acesso.
- `produtos` **privado** (PDF/XLSX/PPTX/HTML) — signed URL para compradores com pedido `paid` ou admins.

## 4) Autenticação (Lovable Cloud)

- **Obrigatório:** desativar confirmação de e-mail no cadastro (Supabase Auth no Lovable Cloud) ou ajustar o fluxo de cadastro para a etapa de confirmação; sem isso, o aluno não vai direto às trilhas (`/trilhas`) após criar a conta.
- O app redireciona para `/trilhas` quando a sessão é criada no cadastro; se o Auth ainda exigir confirmação, a sessão não será criada e o acesso direto não ocorrerá até desativar essa verificação ou tratar a confirmação no fluxo.

## 5) Pagamentos (Mercado Pago — provedor ativo)

- `src/lib/payments/index.ts` retorna `mercadopagoAdapter` em produção e `demoAdapter` em `npm run dev:demo`/`build:demo` (checkout, portal e sincronização simulados); Stripe **não está no fluxo ativo** (adaptador legado permanece no código, mas não é usado).
- Configurar no admin (`payment_settings`, linha `provider='mercadopago'`) com `enabled=true`, `public_key`, `access_token`, `webhook_secret`, `user_id`, `subscription_plan_id`, `subscription_price_cents` (R$297/mês por padrão) e `notification_url` apontando para `https://<domínio>/api/public/mercadopago-webhook`.
- O segredo do webhook (`payment_settings.webhook_secret`) valida a assinatura HMAC recebida em `/api/public/mercadopago-webhook`; sem ele, a verificação não pode ser confiável. Nunca exponha esse valor no front.
- O servidor precisa de `SUPABASE_SERVICE_ROLE_KEY` nos segredos do Lovable/ambiente server-side: o checkout e o webhook usam `supabaseAdmin` para ler settings e gravar `subscriptions`/`orders`. Nunca exponha essa chave no browser.
- O webhook consulta a API do Mercado Pago e atualiza `subscriptions`/`orders`; alterações e cancelamento de assinatura ainda são tratadas pela equipe Startex (não há portal ativo do Mercado Pago).

## 6) Edge Functions Stripe (stubs não usados)

`supabase/functions/create-checkout`, `supabase/functions/customer-portal` e `supabase/functions/stripe-webhook` são stubs que retornam `501 not_configured` e **não são usados** pelo fluxo atual. Não configure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` nem `STRIPE_PRICE_SUBSCRIPTION_297` para operar o checkout hoje. O webhook ativo é a rota `/api/public/mercadopago-webhook`; o checkout é criado via `src/lib/mercadopago.server.ts`.

> Sem os SQLs na ordem acima, sem `SUPABASE_SERVICE_ROLE_KEY` e sem as configurações/segredo do Mercado Pago, as telas de pagamento exibem mensagens claras de indisponibilidade; Parte 1 segue funcional.
