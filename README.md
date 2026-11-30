# Skills Rockfeller

Repositório central de skills internas para agentes de código que trabalham nos produtos Rockfeller. As skills registram decisões de arquitetura, instrumentação, observabilidade e migração de infraestrutura que não devem depender apenas de conhecimento genérico do modelo.

O objetivo é que uma tarefa recorrente — revisar acesso, integrar um fornecedor, medir uma feature ou iniciar um produto — comece com o mesmo contexto, os mesmos critérios de qualidade e uma saída verificável.

<p align="center">
	<img src=".github/assets/banner.png" alt="Rockfeller Skills: todo agente, o jeito Rock." width="100%" />
</p>

## O que existe aqui

| Skill                                | Quando usar                                                                                  | Resultado principal                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `rockfeller-product-instrumentation` | Features, telas e fluxos que precisam ser medidos                                            | Plano PostHog com eventos, propriedades, funil, PII review e rollout                      |
| `rockfeller-api-design`              | Criação ou alteração de contratos HTTP                                                       | API REST versionada, paginada, autorizada e compatível                                    |
| `rockfeller-telemetry`               | Serviços NestJS que precisam de logs, request ID, traces, métricas, erros ou contexto de job | Integração padronizada com `@rockdev/telemetry`                                           |
| `rockfeller-spaces-to-r2`            | Projetos que ainda usam DigitalOcean Spaces (`SPACES_*`, `digitaloceanspaces.com`)           | Código e envs trocados para R2, URLs salvas reescritas com dry-run e URL pública validada |

Cada skill contém um `SKILL.md` curto e referências carregadas apenas quando necessárias. Não duplique as referências em outro lugar: elas são a fonte de verdade operacional da skill.

## Instalação

Instale uma skill específica no projeto em que o agente irá trabalhar:

```bash
npx skills add https://github.com/rockfellerfranchising/skills --skill rockfeller-api-design
```

Para instalar mais de uma, repita o comando para cada nome da tabela. Projetos criados com a [Rock CLI](https://github.com/rockfellerfranchising/cli) já mostram as skills aplicáveis pré-selecionadas ao executar `rock new`.

## Estrutura

```text
rockfeller-<nome-da-skill>/
  SKILL.md              # instrução principal e gatilhos
  agents/openai.yaml    # metadados exibidos pelo catálogo de skills
  references/           # políticas, contratos e contexto carregado sob demanda
  scripts/              # automações determinísticas, quando aplicável
```

A migração para R2 possui `scan-spaces-usage.ts` (inventário de uso do Spaces, sem imprimir valores de `.env`) e `check-r2-public-url.ts` (checagem da URL pública de um objeto).

## Como usar as skills

Descreva a tarefa normalmente e cite a skill quando quiser forçar o contexto, por exemplo:

```text
Use rockfeller-api-design para desenhar o endpoint de exportação de leads.
```

```text
Use rockfeller-spaces-to-r2 para migrar o storage deste projeto para o R2.
```

As skills devem ser aplicadas ao contexto real do projeto. Em especial:

- a instrumentação estabelece PostHog como padrão para trabalho novo, mas não presume que ele já esteja instalado;
- a skill de API padroniza `/v1`, exclusivamente UUID v7, envelope JSON `ok/data` e cursor para coleções não limitadas.
- serviços NestJS usam `@rockdev/telemetry` para logs, contexto, request ID, traces, métricas, erros e shutdown; não implemente essas camadas manualmente.

## Desenvolvimento local

Este é um repositório de Markdown e TypeScript leve; não há dependências de projeto para instalar. O validador de skills está disponível no ambiente Codex:

```bash
for skill in rockfeller-*; do
  python3 $USER/.codex/skills/.system/skill-creator/scripts/quick_validate.py "$skill"
done
```

Para exercitar o scanner de uso do Spaces em um projeto:

```bash
bun rockfeller-spaces-to-r2/scripts/scan-spaces-usage.ts <diretorio>
```

O scanner aponta hipóteses. Confirme cada achado no fluxo real antes de alterar o código.

## Atualização da CLI

As recomendações de skills para novos projetos são mantidas no repositório `../cli`, em `src/scaffold/recommended-skills.ts`:

- `web`: instrumentação;
- `api`: API design e telemetry;
- `monolith`: instrumentação, API design e telemetry.

Mudanças aqui que alterem nomes ou a estrutura de uma skill devem atualizar a referência correspondente na CLI no mesmo ciclo.

## Contribuição

Leia [AGENTS.md](AGENTS.md) antes de editar. Ele contém regras para criação, revisão e validação das skills. O arquivo [CONTRIBUTING.md](CONTRIBUTING.md) aponta para a mesma fonte de verdade.

Não adicione segredos, exemplos com PII real, URLs privadas, tokens, payloads completos de webhook ou decisões de produto sem fonte verificável.

## Segurança

Para vulnerabilidades, não abra uma issue pública com detalhes exploráveis. Consulte [SECURITY.md](SECURITY.md) e use o canal interno aprovado pela Rockfeller.

## Licença

Este repositório é distribuído sob a [Apache License 2.0](LICENSE).
