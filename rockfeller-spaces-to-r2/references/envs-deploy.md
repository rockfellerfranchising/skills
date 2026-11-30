# Envs e deploy

## Padrão de nomes

| Env R2                 | Valor                                                         | Substitui                                                                   |
| ---------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `R2_ACCOUNT_ID`        | Account ID da Cloudflare                                      | `*_ENDPOINT`, `*_REGION`                                                    |
| `R2_ACCESS_KEY_ID`     | Access key do token R2                                        | `SPACES_KEY`, `DO_SPACES_KEY`, `DO_ACCESS_KEY_ID`, `*_ACCESS_KEY`           |
| `R2_SECRET_ACCESS_KEY` | Secret do token R2                                            | `SPACES_SECRET`, `DO_SPACES_SECRET`, `DO_SECRET_ACCESS_KEY`, `*_SECRET_KEY` |
| `R2_BUCKET`            | Bucket dedicado do projeto                                    | `SPACES_BUCKET`, `DO_SPACES_BUCKET`, `DO_SPACES_BUCKET_NAME`, `*_BUCKET`    |
| `R2_PUBLIC_BASE_URL`   | `https://cdn.<projeto>.rockfeller.com.br`, sem barra no final | URL/CDN do Spaces fixa no código ou na env                                  |
| `R2_KEY_PREFIX`        | **O mesmo valor** do prefixo antigo                           | `SPACES_ROOT_FOLDER`, `SPACES_PREFIX`, `*_STORAGE_PREFIX`                   |

- Use `R2_PUBLIC_BASE_URL` só quando o projeto montar uma URL pública.
- Use `R2_KEY_PREFIX` só quando o projeto já tiver uma env de prefixo. Mudar o valor quebraria as keys copiadas.
- Variáveis que não falam de provedor e controlam comportamento (`S3_ENABLED`, TTL de URL, `STORAGE_TYPE`) mantêm o nome. Só ajuste o valor quando ele mencionar `spaces`.
- Se o nome da env faz parte de um contrato lido por outro serviço ou plugin (por exemplo `PLUGIN_STORAGE_*` no `talk`), pergunte antes de renomear. Uma opção é ler o nome novo com fallback para o antigo durante a transição.
- Atualize o schema de validação (zod, Joi, `class-validator`, `env.ts`) e os erros de "env obrigatória" com os nomes novos.

## Ordem da virada

1. Crie as `R2_*` em todos os ambientes que hoje têm `SPACES_*`. O código em produção ainda não as lê, então nada muda.
2. Com autorização do usuário, faça merge e deploy do código novo, que lê só `R2_*`.
3. Rollback: reverta o deploy. As `SPACES_*` continuam lá e o Spaces continua com os dados.
4. Depois da janela combinada (sugestão: 14 dias sem incidente), remova as `SPACES_*` e o host do Spaces em `next.config`/CSP.

Ambientes que hoje **não** têm `SPACES_*` de propósito (por exemplo preview e development no `crm_wade`) também não recebem `R2_*`, a menos que o usuário peça.

## Local

- Edite `.env`, `.env.local` e similares: adicione as `R2_*` e comente as `SPACES_*` com `# legado Spaces, remover após <data>`. Não leia nem mostre os valores atuais.
- No `.env.example`, use só placeholders (`R2_BUCKET=`), sem valores reais.
- Se o usuário preferir colar as chaves, deixe os nomes vazios no `.env` e diga onde preencher.

## Remoto

Monte o plano **só com nomes** (ambiente → variável → criar/manter/remover depois), mostre ao usuário e aplique somente depois da confirmação.

| Plataforma                                     | Como aplicar                                                                                                                   | Cuidados                                                                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel                                         | MCP da Vercel (`create_project_env`/`edit_project_env`) ou `vercel env add NOME production --sensitive`, com o valor via stdin | O valor não pode aparecer no argumento do comando. Marque chaves e secret como sensitive e deixe `R2_BUCKET` legível (no `crm_wade`, um bucket sensitive já mascarou um valor errado). Faça redeploy só se o usuário mandar |
| Railway                                        | MCP da Railway (`list-variables`, `set-variables`) em cada serviço que lê storage (API e workers)                              | Mudar variável pode gerar deploy ou staged change. Avise antes e confira se há mudanças staged                                                                                                                              |
| Dokploy, Docker ou CI (GitHub Actions secrets) | Checklist para o usuário                                                                                                       | Liste os secrets do workflow (`deploy.yml`, `ci-cd.yml`) que precisam mudar                                                                                                                                                 |
| Sem acesso                                     | Checklist para o usuário                                                                                                       | Liste plataforma, projeto, serviço, ambiente e variáveis                                                                                                                                                                    |

Depois de aplicar, confira de novo listando **só os nomes** das variáveis.
