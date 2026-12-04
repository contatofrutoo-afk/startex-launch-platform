# Startex — roadmap

## Parte 1 — Página de vendas, cadastro, login e trilhas

- [x] Página de vendas (/), cadastro (/cadastro), login (/entrar), recuperação de senha
- [x] Trilhas estilo Netflix (/trilhas) e página da aula (/aula/:id)
- [x] Minha conta, Termos e Privacidade
- [x] Conta administradora: `phoyouagencia@gmail.com` recebe role `admin` somente após aplicar `docs/sql/grant_admin.sql`; criar a conta com esse e-mail não concede admin automaticamente (trigger padrão cria `member`)
- [x] Fluxo de cadastro sem verificação no app (redireciona às trilhas quando há sessão; desativar confirmação de e-mail no Auth do Lovable Cloud ou ajustar o fluxo para a confirmação)

## Parte 2 — Lives, Hot Seats e Loja

- [x] Agenda /lives (próximas/anteriores, tipos, entrar/replay, gate de acesso)
- [x] Loja /loja, página do produto /loja/:slug, Meus produtos (download/ferramenta em sandbox)

## Parte 3 — Admin, pagamentos e segurança

- [x] Painel /admin (aulas/trilhas, lives, loja, alunos/CSV/liberar-revogar, vendas)
- [x] Pagamentos: Mercado Pago é o provedor ativo (`getPaymentAdapter()` retorna `mercadopago` em produção e um adaptador simulado no modo demo); checkout e webhook em `/api/public/mercadopago-webhook`. Stripe segue apenas como adaptador legado e stubs das Edge Functions (`create-checkout`, `customer-portal`, `stripe-webhook`) que retornam 501 `not_configured`.
- [x] Definições de storage/segurança no código e docs (buckets capas público, vídeos/produtos privados)

**Lovable Cloud (feito em 17/11/2026):** schema/RLS de `sessions`, `products`, `orders` aplicado; buckets `capas` (privado — público é bloqueado na plataforma), `videos` e `produtos` criados; login por e-mail ativado e confirmação de e-mail desativada; cadastro testado de ponta a ponta (conta → trilhas → aula). Para pagamentos, o ambiente servidor precisa de `SUPABASE_SERVICE_ROLE_KEY`; o segredo do webhook fica em `payment_settings.webhook_secret`.

**Ordem dos SQLs no Lovable Cloud:** migrations parte 1 (`drizzle/migrations/0000_startex_parte1_membros_trilhas.sql`) → parte 2/3 (`docs/sql/lovable_cloud_parte2_3.sql`) → `docs/sql/security_fix.sql` → `docs/sql/community.sql` → `docs/sql/marketplace.sql` → `docs/sql/payment_settings.sql` → `docs/sql/mercadopago_price_sync.sql` → `docs/sql/grant_admin.sql` → `drizzle/migrations/0002_restrict_capas_reads.sql`.

**Ainda pendente/validação:** aplicar os SQLs na ordem acima; atribuir role `admin` a `phoyouagencia@gmail.com` com `grant_admin.sql` depois que o dono criar a conta; configurar `SUPABASE_SERVICE_ROLE_KEY`, `payment_settings` e o segredo do webhook do Mercado Pago; capas usam URL assinada (bucket privado).
