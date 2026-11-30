# Reescrita de URLs salvas

Este passo só vale quando o banco guarda URLs absolutas do Spaces. Projetos que guardam só a key (por exemplo `crm_wade`) pulam esta etapa.

## Variantes que precisam ser mapeadas

As keys foram preservadas, então só a base da URL muda. Troque cada base antiga pela nova:

| URL antiga                                                   | Base antiga                                            |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| `https://<bucket>.<região>.digitaloceanspaces.com/<key>`     | `https://<bucket>.<região>.digitaloceanspaces.com`     |
| `https://<bucket>.<região>.cdn.digitaloceanspaces.com/<key>` | `https://<bucket>.<região>.cdn.digitaloceanspaces.com` |
| `https://<região>.digitaloceanspaces.com/<bucket>/<key>`     | `https://<região>.digitaloceanspaces.com/<bucket>`     |
| Domínio custom do CDN do Spaces                              | Pergunte ao usuário                                    |

A base nova é sempre `R2_PUBLIC_BASE_URL`. Se o bucket antigo era compartilhado (por exemplo `rockspaces`), reescreva só as URLs cujas keys pertencem a este projeto.

## Inventário

Use leitura apenas.

1. No Postgres, encontre as colunas `text`/`varchar`/`json`/`jsonb` com algum valor que contém `digitaloceanspaces.com`. Faça isso por tabela, com `LIMIT 1`, para não varrer tudo de uma vez.
2. Separe dois casos:
    - **valor inteiro:** o campo começa com a base antiga, como `avatar_url` ou `file_url`;
    - **embutido:** a URL aparece dentro de HTML, Markdown ou JSON, como corpo de e-mail ou conteúdo de página.
3. Informe as contagens por coluna e por variante. Não mostre os valores, que podem conter PII nas keys.

## Script

Crie o script no próprio projeto (por exemplo `scripts/rewrite-storage-urls.ts`), usando o client de banco que o projeto já tem. Siga o modelo de `members/apps/api/scripts/rewrite-storage-urls.ts`:

- **Dry-run por padrão.** Mostra as contagens por tabela e coluna e alguns exemplos com a key mascarada.
- **`--apply`:** grava antes, em `storage_url_rewrite_backup` (`run_id`, tabela, PK, coluna, valor antigo, valor novo), e só então atualiza. Trabalha em lotes (cerca de 500) e numa transação por lote.
- **`--rollback <runId>`:** restaura apenas as linhas que ainda têm o valor gravado pelo script.
- **Idempotência:** rodar de novo não altera nada. Valores inteiros usam `WHERE col LIKE '<base>%'`. Valores embutidos usam `replace()` só em linhas que ainda contêm a base antiga.
- Sem PK simples, a tabela é pulada e reportada.
- O script não loga a connection string nem os valores completos.

## Execução

- O agente roda **só o dry-run**, num banco local ou de staging se existir, e mostra o resultado.
- O `--apply` em produção fica com o usuário, depois do deploy do código novo. Assim o código antigo nunca encontra uma URL do R2 antes de estar pronto. Se o projeto só exibe a URL salva, a ordem pode ser invertida; nesse caso explique por quê.
- Guarde o `runId` no relatório final.
