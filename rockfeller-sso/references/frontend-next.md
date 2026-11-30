# Frontend Next.js

O website não tem tela de login. `/login` é um route handler que inicia o login no servidor e redireciona direto para o Accounts; o erro cai em `/login/erro`. Referências reais: `messaging/apps/web/src/app/(auth)/login/sso/route.ts` e `growth/apps/web/src/app/(auth)/login/sso/route.ts`.

## Cliente do Better Auth

Em `src/shared/auth/client.ts` (gerado pelo scaffold), garanta o plugin:

```ts
import { rockfellerClient } from 'franchising/sso/client';

export const authClient = createAuthClient({
	baseURL: env.NEXT_PUBLIC_AUTH_URL,
	basePath: '/v1/auth',
	fetchOptions: { credentials: 'include' },
	plugins: [rockfellerClient()],
});
```

## `/login`

Apague `src/app/(auth)/login/page.tsx` do scaffold (tela de e-mail e senha): `page.tsx` e `route.ts` não convivem no mesmo segmento. Crie `src/app/(auth)/login/route.ts`:

```ts
import { type NextRequest, NextResponse } from 'next/server';

import { env } from '@/env';

const AUTH = `${env.NEXT_PUBLIC_AUTH_URL}/v1/auth`;

/**
 * Leva direto para a Conta Rockfeller, sem tela intermediária.
 *
 * O Better Auth só inicia o login social por POST. Este handler faz o POST no
 * servidor e repassa o cookie de `state` do OAuth junto com o
 * redirecionamento; sem ele a volta do SSO é recusada. Falha nunca volta para
 * `/login` (seria laço): vai para `/login/erro`.
 */
export async function GET(request: NextRequest) {
	const headers = request.headers;
	const host = headers.get('x-forwarded-host') ?? headers.get('host');
	const proto =
		headers.get('x-forwarded-proto') ??
		request.nextUrl.protocol.replace(':', '');
	const origin = host ? `${proto}://${host}` : request.nextUrl.origin;

	// Só caminho relativo do próprio site: `//outro.site` também começa com barra.
	const requested = request.nextUrl.searchParams.get('next') ?? '/';
	const next =
		requested.startsWith('/') && !requested.startsWith('//')
			? requested
			: '/';
	// `login` pede a senha de novo; o padrão pergunta com qual conta entrar,
	// para quem acabou de sair não voltar logado sem escolher.
	const prompt =
		request.nextUrl.searchParams.get('prompt') === 'login'
			? 'login'
			: 'select_account';
	const failed = NextResponse.redirect(
		`${origin}/login/erro?error=sso_unavailable`,
	);
	const cookie = headers.get('cookie');
	const forwardedFor = headers.get('x-forwarded-for');

	try {
		// Já tem sessão: não passa pelo SSO de novo.
		const session = await fetch(`${AUTH}/get-session`, {
			cache: 'no-store',
			...(cookie ? { headers: { cookie } } : {}),
		});
		if (session.ok && (await session.json()))
			return NextResponse.redirect(`${origin}${next}`);

		const response = await fetch(`${AUTH}/sign-in/social`, {
			method: 'POST',
			cache: 'no-store',
			redirect: 'manual',
			headers: {
				'content-type': 'application/json',
				// O Better Auth confere a origem contra `trustedOrigins`.
				origin,
				// Sem isto o limite por IP conta todo login como vindo deste servidor.
				...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
			},
			body: JSON.stringify({
				provider: 'rockfeller',
				callbackURL: `${origin}${next}`,
				errorCallbackURL: `${origin}/login/erro`,
				additionalParams: { prompt },
			}),
		});
		if (!response.ok) return failed;

		const { url } = (await response.json()) as { url?: unknown };
		if (typeof url !== 'string') return failed;

		const redirect = NextResponse.redirect(url);
		for (const setCookie of response.headers.getSetCookie())
			redirect.headers.append('set-cookie', setCookie);
		return redirect;
	} catch {
		return failed;
	}
}
```

O layout autenticado do scaffold (`src/app/(app)/layout.tsx`) já faz `redirect('/login')` sem sessão; mantenha.

## `/login/erro`

`src/app/(auth)/login/erro/page.tsx`, server component. Traduz o código de `?error=` e oferece tentar de novo. Use os componentes de UI do projeto (`franchising/ui`) no lugar do HTML cru:

```tsx
import Link from 'next/link';

const MESSAGES: Record<string, string> = {
	access_denied:
		'Sua conta não tem acesso a este app. Peça acesso ao administrador da sua unidade ou entre com outra conta.',
	unable_to_create_user:
		'Não foi possível criar seu acesso. Tente de novo ou fale com o suporte.',
	sso_unavailable:
		'A Conta Rockfeller não respondeu. Tente de novo em instantes.',
};
const FALLBACK = 'Não foi possível entrar. Tente de novo.';

export default async function LoginErrorPage({
	searchParams,
}: {
	searchParams: Promise<{ error?: string }>;
}) {
	const { error } = await searchParams;
	const message = (error && MESSAGES[error]) ?? FALLBACK;

	return (
		<main>
			<h1>Não foi possível entrar</h1>
			<p>{message}</p>
			<Link href="/login">Tentar de novo</Link>
		</main>
	);
}
```

- O link usa `/login` (escolhe a conta de novo), não `?prompt=login`: quem recebeu `access_denied` geralmente precisa trocar de conta.
- Nunca mostre `error_description` cru nem detalhes técnicos.

## 401 no cliente de API

No `apiFetch` do scaffold (`src/shared/api/client.ts`), um 401 no navegador manda para `/login` uma vez só, mesmo com várias chamadas em paralelo:

```ts
let redirectingToLogin = false;

function redirectToLogin() {
	if (typeof window === 'undefined' || redirectingToLogin) return;
	redirectingToLogin = true;
	const next = `${window.location.pathname}${window.location.search}`;
	window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

// dentro de apiFetch, antes de lançar o ApiClientError:
if (response.status === 401) redirectToLogin();
```

Um 403 (`FORBIDDEN`) não redireciona: é falta de permissão, mostre a mensagem na tela.

## Logout

Só local: sai do app e mantém a Conta Rockfeller.

```ts
await authClient.signOut();
window.location.assign('/login');
```

O `/login` pergunta com qual conta entrar (`select_account`), então a pessoa não volta logada sem escolher.

## Minha conta

Link para o perfil no Accounts, voltando para o app:

```ts
const { data, error } = await authClient.rockfeller.profile.url({
	query: { returnTo: window.location.href },
});
if (!error && data?.url) window.location.assign(data.url);
```

Nome, e-mail e foto não são editáveis no app: vêm do Accounts e chegam pelo webhook `user.updated`.
