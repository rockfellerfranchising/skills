---
name: rockfeller-sso
description: Integra um projeto novo da Rockfeller (gerado pelo `rock new`) com a Conta Rockfeller, o SSO do Accounts, usando `franchising/sso`. Cobre o app no Admin do Accounts, o Better Auth na API NestJS com `cookiePrefix` próprio e cookie entre subdomínios, o login no Next.js por redirecionamento direto, os webhooks com hooks idempotentes, as envs e os testes. Use quando pedirem login pela Conta Rockfeller, SSO, Accounts, `franchising/sso`, `rockfeller()` do Better Auth, `ROCKFELLER_CLIENT_ID` ou webhooks do SSO num projeto novo.
---

# Rockfeller SSO

Liga um projeto novo (templates `api`, `web` ou `monolith` do `rock new`) à Conta Rockfeller. O login acontece só pelo SSO. A API roda o Better Auth com o plugin `rockfeller()` de `franchising/sso`, e o website redireciona direto para o Accounts, sem tela intermediária.

Esta skill **não** cobre: migrar auth legada, app mobile, API sem Better Auth (`franchising/sso/resource`), gestão de equipe (`team`) nem desenvolvimento local com cliente de dev.

## Premissas

Confirme antes de editar. Se alguma não valer, pare e avise o usuário.

- O projeto foi gerado pelo `rock new`: API NestJS com Better Auth em `basePath: '/v1/auth'` e/ou website Next.js.
- Website e API ficam em subdomínios do mesmo domínio do projeto, por exemplo `meu-app.rockfeller.com.br` e `api.meu-app.rockfeller.com.br`.
- Ambientes: produção e staging, os dois no issuer `https://accounts.rockfeller.com.br`.

## Progresso

Copie e marque:

```text
- [ ] 1. Inventário do que o scaffold já gerou
- [ ] 2. Perguntas ao usuário
- [ ] 3. Plano aprovado
- [ ] 4. App no Accounts (ou pedido enviado) e credenciais no .env
- [ ] 5. Backend: Better Auth + plugin + cookies + CORS + migração
- [ ] 6. Webhooks: hooks idempotentes + testes
- [ ] 7. Frontend: /login, /login/erro, 401, logout, Minha conta
- [ ] 8. Envs locais e remotas
- [ ] 9. Validação e relatório
```

## Fluxo

1. **Inventário.** Procure no repositório e registre o que já existe e o que falta:
    - `franchising` no `package.json` e a versão instalada;
    - `rockfeller(` e `cookiePrefix` no `auth.ts`, `crossSubDomainCookies`, `disabledPaths`, `databaseHooks`;
    - a coluna `rockfellerSid` no schema e numa migração;
    - `ROCKFELLER_*`, `COOKIE_DOMAIN`, `CLIENT_ORIGIN` e `BETTER_AUTH_*` no `env.ts` e no `.env.example`;
    - `rockfellerClient` no website, `src/app/(auth)/login/` e o cliente de API.

    O scaffold já traz quase tudo: a skill completa o que falta, sem reescrever o que já está certo. Se o projeto foi criado sem o plugin `rockfellerSso`, adicione seguindo o mesmo padrão.

2. **Perguntas.** Faça numa rodada só, com AskUserQuestion (ou a ferramenta de pergunta do harness) e a opção recomendada primeiro:
    - `appKey` do app (minúsculo, vira o namespace das permissões; sugira o slug do projeto);
    - domínios de produção e staging do website e da API;
    - se o usuário tem `admin_franqueadora` no Accounts.

    Não pergunte o que dá para ler no código (slug, `basePath`, versão da lib).

3. **Plano.** Liste arquivo por arquivo o que vai mudar e espere o "ok".
4. **App no Accounts.** Siga [app no Accounts](references/app-accounts.md). Se o usuário for admin, entregue o passo a passo campo a campo. Se não for, entregue a mensagem pronta para o time do Accounts. Peça client ID, client secret e `whsec_` para colar direto no `.env` e nunca repita esses valores.
5. **Backend.** Aplique [backend NestJS](references/backend-nestjs.md): `cookiePrefix` com o slug, cookie entre subdomínios, `trustedOrigins`, CORS, rotas locais e back-channel fechados, usuário criado só na volta do SSO, migração `rockfellerSid` e permissões.
6. **Webhooks.** Aplique [webhooks](references/webhooks.md): os 9 eventos com as ações padrão ligadas, hooks idempotentes (`user.deleted` anonimiza, `app.access_revoked` limpa tokens) e testes com eventos assinados.
7. **Frontend.** Aplique [frontend Next.js](references/frontend-next.md): `/login` como route handler que redireciona direto, `/login/erro`, trava contra loop de 401, logout local e link para Minha conta.
8. **Envs.** Atualize `env.ts`, `.env.example` (só placeholders) e o `.env` local. Para os ambientes remotos (Railway, Vercel), mostre o plano **só com os nomes**, peça confirmação e aplique se tiver acesso; sem acesso, entregue checklist. A tabela está em [app no Accounts](references/app-accounts.md#envs).
9. **Validação.** Rode typecheck, lint e testes do projeto, incluindo os testes de webhook. Confira [armadilhas](references/armadilhas.md) contra o diff. Corrija e repita até passar.

## Regras

| Regra                                                                                           | Por quê                                                                                                                                              |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `advanced.cookiePrefix` é o slug do projeto, nunca o padrão `better-auth`                       | Outros apps gravam `better-auth.session_token` em `.rockfeller.com.br`; o navegador manda os dois cookies, a API lê o errado e o login entra em laço |
| `COOKIE_DOMAIN` é o domínio do projeto (`meu-app.rockfeller.com.br`), nunca `rockfeller.com.br` | O domínio pai vaza o cookie para todos os apps da empresa                                                                                            |
| Login só pelo SSO: rotas locais e `/rockfeller/backchannel-logout` em `disabledPaths`           | Senha local é uma porta que o SSO não controla; o fim de sessão chega pelo webhook, que tem retry                                                    |
| Usuário só nasce na volta do SSO (`/callback/`)                                                 | Qualquer outro caminho criaria conta sem prova de identidade                                                                                         |
| App `restricted`; permissões checadas com `requirePermission` na API                            | O Accounts barra quem não tem `<appKey>:app.access`; a API nega por padrão o resto                                                                   |
| Hooks de webhook idempotentes, sem tabela de eventos                                            | A entrega é pelo menos uma vez e fora de ordem; um hook que lança faz o Accounts reenviar o mesmo `event.id`                                         |
| Logout só local (`authClient.signOut()`)                                                        | Decisão do produto: sair do app não encerra a Conta Rockfeller                                                                                       |
| Segredos só em `.env` e no painel da plataforma                                                 | O client secret e o `whsec_` aparecem uma vez no Admin; vazados, exigem rotação                                                                      |
| Sem commit, push, branch ou deploy sem pedido explícito                                         | Mudança de auth em produção precisa de revisão humana                                                                                                |

## Erros comuns

| Pensamento                                                               | Realidade                                                                                                        |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| "Uso a callback `/v1/auth/oauth2/callback/rockfeller` da doc do projeto" | A callback do plugin é `<BETTER_AUTH_URL>/v1/auth/callback/rockfeller`; a outra dá `redirect_uri` inválida       |
| "Faço o login com um `<a href>` para o SSO"                              | O Better Auth só inicia o login social por POST; o `/login` faz o POST no servidor e repassa o cookie de `state` |
| "Mando o erro de volta para `/login?error=`"                             | `/login` redireciona de novo para o SSO: vira laço. O erro vai para `/login/erro`                                |
| "Guardo o `event.id` numa tabela para não processar duas vezes"          | Os hooks já são idempotentes por construção; a tabela só adiciona estado                                         |
| "Vou pedir o webhook depois"                                             | Sem webhook, conta desativada no Accounts continua logada no app até a sessão expirar                            |
| "Ligo o back-channel também, por garantia"                               | É tentativa única e sem histórico; fica fechado                                                                  |

## Sinais de alerta: pare e volte ao passo 1

- O website e a API estão em domínios diferentes (não subdomínios do mesmo projeto).
- O projeto já tem login próprio com usuários em produção.
- O usuário quer login sem SSO, app mobile ou dev local com cliente próprio.

## Pronto quando

- Login em staging leva direto ao Accounts e volta autenticado, com o cookie `<slug>.session_token` no domínio do projeto.
- `/login/erro` mostra a mensagem do código e o botão de tentar de novo.
- "Enviar teste" do webhook no Admin responde 200 e os testes dos hooks passam.
- Revogar o acesso no Accounts derruba a sessão no app.
- Typecheck, lint e testes passam.

## Relatório final

Entregue, nesta ordem:

1. Arquivos criados e alterados.
2. Dados do app no Accounts: nome, `appKey`, URLs cadastradas, eventos assinados (ou a mensagem enviada ao time do Accounts).
3. Envs criadas por ambiente, só os nomes, e o que ficou pendente.
4. Resultado de typecheck, lint e testes.
5. Pendências e riscos (por exemplo, webhook ainda não cadastrado em produção).

## Referências

- [App no Accounts](references/app-accounts.md): leia no passo 4. Campos do Admin, URLs exatas, mensagem para o time do Accounts e tabela de envs.
- [Backend NestJS](references/backend-nestjs.md): leia no passo 5. Config do Better Auth, CORS, migração e permissões.
- [Webhooks](references/webhooks.md): leia no passo 6. Eventos, ações padrão, hooks e testes.
- [Frontend Next.js](references/frontend-next.md): leia no passo 7. `/login`, `/login/erro`, 401, logout e Minha conta.
- [Armadilhas](references/armadilhas.md): leia no passo 9. Falhas já vistas em `messaging` e `growth`.
