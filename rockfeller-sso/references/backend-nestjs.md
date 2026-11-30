# Backend NestJS

Base: o `src/auth.ts` gerado pelo `rock new` (`createAuth`, Better Auth em `basePath: '/v1/auth'`) e o módulo `@thallesp/nestjs-better-auth`, que protege todas as rotas por padrão (`@AllowAnonymous()` nas públicas). Complete o que faltar. Referências reais: `messaging/apps/api/src/auth.ts` e `growth/apps/api/src/modules/auth/auth.ts`.

## Config do Better Auth

```ts
import { PROVIDER_ID, rockfeller } from 'franchising/sso';

/*
 * Login só pela Conta Rockfeller. Perfil e e-mail vêm do SSO a cada login, e
 * o fim de sessão chega pelo webhook `session.ended` (com retry): o
 * back-channel, tentativa única, fica fechado.
 */
const LOCAL_ACCOUNT_PATHS = [
	'/sign-in/email',
	'/sign-up/email',
	'/request-password-reset',
	'/reset-password',
	'/change-password',
	'/set-password',
	'/update-user',
	'/change-email',
	'/delete-user',
	'/rockfeller/backchannel-logout',
];

/** A volta do SSO é o único caminho pelo qual um usuário pode nascer. */
function isSsoCallback(context: { path?: string } | null | undefined) {
	return context?.path?.startsWith('/callback/') ?? false;
}

export function createAuth(/* dependências do scaffold */) {
	return betterAuth({
		// ...database, secret, baseURL, basePath: '/v1/auth' do scaffold
		trustedOrigins: [env.CLIENT_ORIGIN],
		emailAndPassword: { enabled: false },
		disabledPaths: LOCAL_ACCOUNT_PATHS,
		account: {
			accountLinking: {
				trustedProviders: [PROVIDER_ID],
				// O Accounts só emite token para e-mail verificado.
				requireLocalEmailVerified: false,
			},
		},
		databaseHooks: {
			user: {
				create: {
					// `false` na volta do SSO vira `?error=unable_to_create_user`.
					before: async (user, context) =>
						isSsoCallback(context)
							? { data: { ...user, emailVerified: true } }
							: false,
				},
			},
		},
		advanced: {
			cookiePrefix: '<slug-do-projeto>',
			...(env.COOKIE_DOMAIN
				? {
						crossSubDomainCookies: {
							enabled: true,
							domain: env.COOKIE_DOMAIN,
						},
					}
				: {}),
		},
		plugins: [
			rockfeller({
				clientId: env.ROCKFELLER_CLIENT_ID,
				clientSecret: env.ROCKFELLER_CLIENT_SECRET,
				postLogoutRedirect: env.CLIENT_ORIGIN,
				permissionsCacheSeconds: 60,
				...(env.ROCKFELLER_WEBHOOK_SECRET
					? {
							webhooks: {
								secret: env.ROCKFELLER_WEBHOOK_SECRET,
								hooks: ssoWebhookHooks(databaseService),
							},
						}
					: {}),
			}),
		],
	});
}
```

- `cookiePrefix` é o slug do projeto (o mesmo do `package.json`), sem pontos.
- Não remova os plugins que o scaffold já adicionou (`admin`, `organization`, `apiKey`); só acrescente.
- O `issuer` fica no padrão. Só passe `issuer: env.ROCKFELLER_ISSUER` se o projeto já tiver essa env.
- `ssoWebhookHooks` está em [webhooks](webhooks.md).

## Cookies

| Ambiente | `COOKIE_DOMAIN`                                                          | Resultado                                                                                         |
| -------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Produção | `meu-app.rockfeller.com.br`                                              | Cookie `__Secure-<slug>.session_token` vale para o website e para `api.meu-app.rockfeller.com.br` |
| Staging  | `staging.meu-app.rockfeller.com.br` (ou o domínio de staging do projeto) | Mesmo comportamento, isolado da produção                                                          |

O Better Auth já usa `HttpOnly`, `Secure` em https e `SameSite=Lax`. Não sobrescreva `defaultCookieAttributes`: com website e API no mesmo site (subdomínios), `Lax` funciona e protege contra CSRF.

## CORS

```ts
app.enableCors({
	origin: env.CLIENT_ORIGIN,
	credentials: true,
	// Explícito: o padrão do adapter Fastify bloqueia PATCH e DELETE.
	methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
	allowedHeaders: ['Content-Type', 'Authorization'],
	maxAge: 600,
});
```

## Migração `rockfellerSid`

O plugin grava o `sid` do Accounts na sessão (campo `rockfellerSid`), que o webhook `session.ended` usa para derrubar a sessão certa. Gere a migração com o ORM do projeto: no Drizzle, adicione a coluna `rockfeller_sid text` (nullable) à tabela `session` e rode o `db:generate` do projeto; sem Drizzle, use `npx @better-auth/cli generate`. Sem a coluna, o login quebra.

## Permissões

O app é `restricted`: o Accounts já barra no login quem não tem `<appKey>:app.access`. Na API, cheque as permissões de escola nas rotas que leem ou escrevem dados de escola:

```ts
import { fromNodeHeaders } from 'better-auth/node';

await auth.api.requirePermission({
	headers: fromNodeHeaders(request.headers),
	body: { school: schoolId, permission: '<appKey>:<recurso>.<acao>' },
});
```

- `requirePermission` lança `403 FORBIDDEN`/`NOT_CONNECTED` ou `401 IMPERSONATION_EXPIRED`; decida pelo `code`, nunca pela mensagem. Para só mostrar ou esconder algo, use `hasPermission`, que devolve `boolean`.
- O resultado fica em cache por `permissionsCacheSeconds` (60 s) e é limpo pelos webhooks `membership.*`.
- As permissões do app são cadastradas no Admin do Accounts (formato `<appKey>:<recurso>.<ação>`). Não crie tabela local de papéis.
- Para listar as escolas da pessoa: `auth.api.listSchools({ headers })`.
