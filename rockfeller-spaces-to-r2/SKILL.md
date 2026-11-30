---
name: rockfeller-spaces-to-r2
description: Migre o código e as credenciais de um projeto Rockfeller do DigitalOcean Spaces para o Cloudflare R2, mantendo o S3 SDK existente. Pergunta bucket, account ID, chaves e URL pública, ajusta cliente S3, ACL, presigned, hosts e URLs salvas no banco, atualiza envs locais e de deploy com confirmação e valida a URL pública. Use quando pedirem para migrar, trocar ou remover DO Spaces, SPACES_*, DO_SPACES_* ou digitaloceanspaces.com em favor do R2.
---

# Rockfeller Spaces → R2

Esta skill troca **código e credenciais**. Não copia objetos e não cria recursos na Cloudflare.

Antes de começar, confirme com o usuário que estas premissas valem para o projeto:

- já existe um bucket R2 dedicado a este projeto;
- o bucket é público por um domínio custom (`https://cdn.<projeto>.rockfeller.com.br`);
- os objetos já foram copiados do Spaces com **as mesmas keys** (prefixo incluído).

Se alguma premissa não valer, pare e informe o usuário.

## Fluxo

1. **Inventário.** Rode `bun <skill>/scripts/scan-spaces-usage.ts <raiz-do-projeto>`. Leia todos os pontos encontrados e classifique o projeto pelos padrões de exposição descritos em [código e SDK](references/codigo-sdk.md#padrões-de-exposição): rota da app, presigned ou URL pública salva. Registre também stack, local de deploy, schema de validação de env e testes ou mocks de storage. O scanner só gera hipóteses; confirme cada achado no fluxo real.
2. **Coleta de dados.** Pergunte com AskUserQuestion (ou a ferramenta de pergunta do harness):
    - nome do bucket R2;
    - `R2_ACCOUNT_ID`;
    - URL pública (sugira `https://cdn.<projeto>.rockfeller.com.br`);
    - se o agente pode atualizar os ambientes de deploy.

    Peça `R2_ACCESS_KEY_ID` e `R2_SECRET_ACCESS_KEY` como texto livre ou para o usuário colar direto no `.env`. Nunca repita o valor desses segredos em respostas, logs, commits ou comandos visíveis.

3. **Plano.** Mostre arquivo por arquivo o que vai mudar e espere o "ok" antes de editar. Destaque quebras de contrato: nome de env lido por outro serviço, payload com URL absoluta e upload direto do browser.
4. **Código.** Aplique [código e SDK](references/codigo-sdk.md):
    - cliente S3 do R2 com `region: 'auto'` e checksums `WHEN_REQUIRED`;
    - remova ACL;
    - troque presigned POST por presigned PUT;
    - monte URLs públicas com `R2_PUBLIC_BASE_URL`;
    - atualize hosts em `next.config`, CSP e templates.

    **Mantenha as rotas autenticadas e presigned que já existem.** Não troque uma rota protegida por URL pública direta.

5. **URLs no banco.** Se o projeto salva URLs absolutas do Spaces, gere o script de reescrita conforme [reescrita de URLs](references/reescrita-urls.md). Rode só o dry-run e deixe `--apply` para o usuário executar.
6. **Envs.** Siga [envs e deploy](references/envs-deploy.md):
    - renomeie para o padrão `R2_*` no código, nos schemas, no `.env.example` e no `.env` local;
    - nos ambientes remotos, mostre o plano **só com os nomes** das variáveis, peça confirmação e aplique se tiver acesso (Vercel, Railway). Sem acesso, entregue um checklist;
    - mantenha as `SPACES_*` até o fim da janela de rollback.
7. **Lembrete da cópia.** Antes de qualquer deploy em produção, lembre o usuário de que a cópia dos objetos precisa estar concluída. A skill não verifica isso.
8. **Validação.**
    - Rode o typecheck, o lint e os testes do projeto e atualize os mocks de storage.
    - Rode `bun <skill>/scripts/check-r2-public-url.ts <R2_PUBLIC_BASE_URL> <key-existente>` com uma key real, lida do banco ou informada pelo usuário.
    - Rode o scanner de novo: só devem restar fallbacks e documentação legados que tenham justificativa.

## Regras

- Mantenha o SDK que o projeto já usa (`@aws-sdk/client-s3` ou similar). Não migre para `files-sdk` nesta tarefa.
- Não reescreva keys nem prefixos de objeto: as keys foram preservadas na cópia.
- Não faça commit, push, branch ou deploy sem pedido explícito do usuário.
- Não copie, liste em massa nem apague objetos do Spaces ou do R2.
- Quando o bucket for público e o projeto guardar dados sensíveis (mídia de WhatsApp, documentos, fotos de alunos), registre no relatório final que a confidencialidade passa a depender de keys impossíveis de adivinhar e das rotas da app.

## Relatório final

Entregue:

- arquivos alterados;
- envs criadas, renomeadas e as que ficaram pendentes de remoção;
- ambientes remotos atualizados ou checklist do que falta;
- status do dry-run de URLs no banco;
- resultado da checagem da URL pública;
- riscos que restam;
- data sugerida para remover as `SPACES_*`.

## Referências

- [Código e SDK](references/codigo-sdk.md): padrões de exposição, cliente R2, ACL, presigned, hosts e repositórios de referência.
- [Envs e deploy](references/envs-deploy.md): mapa `SPACES_*` → `R2_*`, ordem da virada, Vercel, Railway e Dokploy.
- [Reescrita de URLs](references/reescrita-urls.md): variantes de URL do Spaces e script idempotente com backup.
