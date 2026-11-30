# Webhooks

O plugin monta `POST /v1/auth/webhooks/sso` quando recebe `webhooks.secret` e valida tudo sozinho (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`, HMAC-SHA256, tolerância de 5 min). Assinatura inválida responde 401. `webhook.test` e eventos desconhecidos respondem 200 sem ação.

## Entrega

- Pelo menos uma vez e fora de ordem. 11 tentativas em cerca de 22 h (retry em 408, 429, 5xx e erro de rede), sem DLQ.
- Endpoint falhando por 3 dias seguidos é desativado e os admins recebem e-mail.
- Só chegam eventos de pessoas conectadas ao app; `session.ended` só para apps que tinham token naquela sessão.

## Ações padrão (`defaultActions: true`)

Rodam antes dos hooks. Não desligue.

| Evento                                                                    | Ação padrão                                        |
| ------------------------------------------------------------------------- | -------------------------------------------------- |
| `session.ended`                                                           | Derruba a sessão local com aquele `sid`            |
| `user.disabled`, `user.deactivated`, `user.deleted`, `app.access_revoked` | Derruba todas as sessões da pessoa e limpa o cache |
| `membership.granted`, `membership.revoked`                                | Limpa o cache de permissões                        |
| `user.updated`                                                            | Atualiza nome, e-mail e foto do usuário local      |
| `user.enabled`                                                            | Nenhuma                                            |

## Hooks

Cada hook recebe `{ sub, userId, event }`; `userId` é `null` se a pessoa nunca entrou no app. Se um hook lançar, o plugin responde 500 e o Accounts reenvia o mesmo `event.id`: escreva cada hook para que rodar duas vezes dê o mesmo resultado. Adapte nomes de tabela ao schema do projeto (base: `messaging/apps/api/src/modules/auth/sso-webhook-hooks.ts`).

```ts
import { and, eq } from 'drizzle-orm';
import { PROVIDER_ID, type RockfellerWebhookHooks } from 'franchising/sso';

const DELETED_NAME = 'Conta excluída';

/** O que o app faz além das ações padrão do plugin. Tudo idempotente. */
export function ssoWebhookHooks(
	database: Pick<DatabaseService, 'client'>,
): RockfellerWebhookHooks {
	return {
		/* Desconectou o app em Minha conta: sem tokens do SSO. */
		onAppAccessRevoked: async ({ userId }) => {
			if (!userId) return;
			await database.client
				.update(accounts)
				.set({
					accessToken: null,
					refreshToken: null,
					idToken: null,
					accessTokenExpiresAt: null,
					refreshTokenExpiresAt: null,
				})
				.where(
					and(
						eq(accounts.userId, userId),
						eq(accounts.providerId, PROVIDER_ID),
					),
				);
		},

		/* Conta excluída no Accounts: anonimiza e mantém os registros do app. */
		onUserDeleted: async ({ userId }) => {
			if (!userId) return;
			await database.client.transaction(async (tx) => {
				await tx
					.update(users)
					.set({
						name: DELETED_NAME,
						email: `deleted-${userId}@accounts.invalid`,
						emailVerified: false,
						image: null,
					})
					.where(eq(users.id, userId));
				await tx.delete(sessions).where(eq(sessions.userId, userId));
				await tx.delete(accounts).where(eq(accounts.userId, userId));
			});
		},
	};
}
```

- Os outros eventos ficam só com as ações padrão. Quando o produto precisar reagir (ex.: `membership.revoked` desativar algo da escola), acrescente o hook seguindo as mesmas regras.
- Em `user.updated`, descarte o evento se `event.data.user.updatedAt` for mais antigo que o último aplicado.
- Não guarde dados do `event` em log: há nome e e-mail.

## Testes

Teste os hooks contra o banco de teste do projeto e o endpoint com eventos assinados de verdade. Gerador de assinatura no formato do Accounts:

```ts
import { createHmac, randomBytes } from 'node:crypto';

export const TEST_WEBHOOK_SECRET = `whsec_${randomBytes(32).toString('base64')}`;

export function signedWebhook(
	type: string,
	data: unknown,
	id = `evt_${randomBytes(8).toString('hex')}`,
) {
	const body = JSON.stringify({
		id,
		type,
		createdAt: new Date().toISOString(),
		data,
	});
	const timestamp = Math.floor(Date.now() / 1000).toString();
	const key = Buffer.from(
		TEST_WEBHOOK_SECRET.replace(/^whsec_/, ''),
		'base64',
	);
	const signature = createHmac('sha256', key)
		.update(`${id}.${timestamp}.${body}`)
		.digest('base64');
	return {
		body,
		headers: {
			'content-type': 'application/json',
			'webhook-id': id,
			'webhook-timestamp': timestamp,
			'webhook-signature': `v1,${signature}`,
		},
	};
}
```

Monte o `auth` de teste com `webhooks.secret: TEST_WEBHOOK_SECRET` e chame `auth.handler(new Request('<BETTER_AUTH_URL>/v1/auth/webhooks/sso', { method: 'POST', ...signedWebhook(...) }))`.

Casos mínimos:

| Caso                                           | Esperado                                                    |
| ---------------------------------------------- | ----------------------------------------------------------- |
| Assinatura inválida (troque um caractere)      | 401, nada muda no banco                                     |
| `webhook.test`                                 | 200, nada muda                                              |
| `user.deleted` de usuário existente            | 200; nome e e-mail anonimizados, sessões e account apagados |
| O mesmo `user.deleted` (mesmo `id`) duas vezes | 200 nas duas; estado igual ao da primeira                   |
| `user.deleted` de `sub` desconhecido           | 200, nada muda                                              |
| `app.access_revoked`                           | 200; tokens do account nulos e sessões apagadas             |
| `session.ended` com o `sid` de uma sessão      | 200; só aquela sessão some                                  |
