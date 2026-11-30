# App no Accounts

O app (cliente OIDC) e os webhooks são criados só pelo Admin do Accounts, em `https://accounts.rockfeller.com.br/admin/apps/new`. Criar exige a role `admin_franqueadora`, login recente e 2FA. Não existe API self-service para o time do projeto.

Crie **um app por ambiente**: produção (`environment: production`) e staging (`environment: staging`). Os dois usam o mesmo issuer.

## URLs

`BETTER_AUTH_URL` é a origem da API (ex.: `https://api.meu-app.rockfeller.com.br`). `CLIENT_ORIGIN` é a origem do website.

| Campo                    | Valor                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Redirect URI             | `<BETTER_AUTH_URL>/v1/auth/callback/rockfeller`                                                                       |
| Post-logout redirect URI | `<CLIENT_ORIGIN>` (o scaffold configura `postLogoutRedirect`; o logout do produto é local, mas a URI fica cadastrada) |
| Back-channel logout URI  | vazio (fechado; o fim de sessão chega por webhook)                                                                    |
| Webhook URL              | `<BETTER_AUTH_URL>/v1/auth/webhooks/sso`                                                                              |

A callback **não** tem `/oauth2/`. A doc gerada pelo `rock new` mostra `/v1/auth/oauth2/callback/rockfeller`, que está errada.

## Campos do app

| Campo                                                      | Valor                                                                                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `name`                                                     | Nome do produto como a pessoa vê na tela de consentimento                                                        |
| `appKey`                                                   | Slug minúsculo do projeto; vira o namespace `<appKey>:<recurso>.<ação>`. `accounts` e `mcp-agent` são reservados |
| `accessPolicy`                                             | `restricted`: só entra quem tem `<appKey>:app.access` em alguma organização                                      |
| `environment`                                              | `production` ou `staging`                                                                                        |
| `platform`                                                 | `web`                                                                                                            |
| `type`                                                     | `confidential`                                                                                                   |
| `official`                                                 | Só para apps oficiais da Rockfeller (pula a tela de consentimento); confirme com o usuário                       |
| `resources`                                                | vazio, a menos que o app consuma uma API protegida (ex.: preferências)                                           |
| Flags (`allowImpersonation`, `allowMemberManagement` etc.) | desligadas por padrão                                                                                            |

O client secret aparece **uma vez**. Na rotação, o secret antigo segue válido por 1 h, 24 h ou 7 dias.

## Webhook

Em Admin → Aplicativos → (app) → Webhooks:

- URL: a da tabela acima.
- Eventos: os 9 — `user.updated`, `user.disabled`, `user.enabled`, `user.deactivated`, `user.deleted`, `membership.granted`, `membership.revoked`, `app.access_revoked`, `session.ended`.
- Guarde o segredo `whsec_…`, mostrado uma vez.
- Depois do deploy, use "Enviar teste" (`webhook.test`); a resposta esperada é 200.

## Mensagem para o time do Accounts

Use quando o usuário não for `admin_franqueadora`. Preencha os `<>` e não inclua segredos:

```text
Oi, time do Accounts! Preciso de um app no Accounts para o <nome do produto>.

- Nome: <nome>
- appKey: <appKey>
- Ambientes: production e staging (um app por ambiente)
- Política de acesso: restricted
- Plataforma: web, confidential
- Redirect URI (prod): https://<api-prod>/v1/auth/callback/rockfeller
- Redirect URI (staging): https://<api-staging>/v1/auth/callback/rockfeller
- Post-logout redirect URI: https://<web-prod> e https://<web-staging>
- Back-channel: sem
- Webhook (prod): https://<api-prod>/v1/auth/webhooks/sso
- Webhook (staging): https://<api-staging>/v1/auth/webhooks/sso
- Eventos: todos os 9 (user.*, membership.*, app.access_revoked, session.ended)

Podem me mandar client ID, client secret e o segredo whsec_ do webhook por um canal seguro?
```

## Envs

| Env                         | Onde    | Valor                                                         |
| --------------------------- | ------- | ------------------------------------------------------------- |
| `ROCKFELLER_CLIENT_ID`      | API     | Client ID do app do ambiente                                  |
| `ROCKFELLER_CLIENT_SECRET`  | API     | Client secret (sensível)                                      |
| `ROCKFELLER_WEBHOOK_SECRET` | API     | `whsec_…` (sensível); sem ele a rota de webhook não é montada |
| `BETTER_AUTH_SECRET`        | API     | Segredo do Better Auth (sensível), já gerado pelo scaffold    |
| `BETTER_AUTH_URL`           | API     | Origem pública da API                                         |
| `CLIENT_ORIGIN`             | API     | Origem do website                                             |
| `COOKIE_DOMAIN`             | API     | Domínio do projeto, ex.: `meu-app.rockfeller.com.br`          |
| `NEXT_PUBLIC_AUTH_URL`      | website | Origem da API (onde está o Better Auth)                       |
| `NEXT_PUBLIC_API_URL`       | website | Origem da API                                                 |

- Se o projeto tiver `ROCKFELLER_ISSUER`, mantenha o padrão `https://accounts.rockfeller.com.br`.
- A doc de webhooks do Accounts chama o segredo de `ACCOUNTS_WEBHOOK_SECRET`. Nesta skill e no scaffold o nome é `ROCKFELLER_WEBHOOK_SECRET`.
- No Vercel e no Railway, marque secret e `whsec_` como sensíveis. Passe valores por stdin ou pelo MCP, nunca no argumento de um comando.
