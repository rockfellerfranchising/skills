<h1 align="center">Skills Rockfeller</h1>

<p align="center">Repositório central de skills internas para agentes de código que trabalham nos produtos Rockfeller. As skills registram decisões de arquitetura, instrumentação, observabilidade e migração de infraestrutura que não devem depender apenas de conhecimento genérico do modelo.</p>

<p align="center">O objetivo é que uma tarefa recorrente - revisar acesso, integrar um fornecedor, medir uma feature ou iniciar um produto - comece com o mesmo contexto, os mesmos critérios de qualidade e uma saída verificável.</p>

<p align="center">
	<img src=".github/assets/banner.png" alt="Skills Rockfeller para Claude Code, Codex, Gemini CLI, Cursor, VS Code, Antigravity e Grok Bot." width="100%" />
</p>

<h2 align="center">O que existe aqui</h2>

| Skill                     | Quando usar                                                                                        | Resultado principal                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `product-instrumentation` | Features, telas e fluxos que precisam ser medidos                                                  | Plano PostHog com eventos, propriedades, funil, PII review e rollout                                                  |
| `api-design`              | Criação ou alteração de contratos HTTP                                                             | API REST versionada, paginada, autorizada e compatível                                                                |
| `telemetry`               | Serviços NestJS que precisam de logs, request ID, traces, métricas, erros ou contexto de job       | Integração padronizada com `@rockdev/telemetry`                                                                       |
| `spaces-to-r2`            | Projetos que ainda usam DigitalOcean Spaces (`SPACES_*`, `digitaloceanspaces.com`)                 | Código e envs trocados para R2, URLs salvas reescritas com dry-run e URL pública validada                             |
| `sso`                     | Projeto novo do `rock new` que precisa de login pela Conta Rockfeller                              | App no Accounts, Better Auth com `franchising/sso`, cookies por projeto, login direto e webhooks testados             |
| `mcp`                     | Conectar e usar o MCP da Rockfeller (Growth, Flow, Backups, Accounts, Talk, Sprints, Wiki, Skills) | Conexão por agente, diagnóstico de login, busca e chamada sob demanda, escritas confirmadas e receitas entre serviços |

<p align="center">Cada skill contém um <code>SKILL.md</code> curto e referências carregadas apenas quando necessárias. Não duplique as referências em outro lugar: elas são a fonte de verdade operacional da skill.</p>

<h2 align="center">Instalação</h2>

<p align="center">Rode o comando no projeto em que o agente vai trabalhar e selecione as skills na lista:</p>

```bash
npx skills add https://github.com/rockfellerfranchising/skills
```

<p align="center">Projetos criados com a <a href="https://github.com/rockfellerfranchising/npm">Rock CLI</a> já trazem as skills aplicáveis pré-selecionadas ao executar <code>rock new</code>.</p>

<h2 align="center">Estrutura</h2>

<p align="center">Cada skill fica em uma pasta <code>rockfeller-&lt;nome&gt;/</code> na raiz do repositório:</p>

| Caminho              | Conteúdo                                                              |
| -------------------- | --------------------------------------------------------------------- |
| `SKILL.md`           | Gatilhos e passo a passo que o agente segue                           |
| `agents/openai.yaml` | Nome, descrição curta e prompt padrão exibidos no catálogo            |
| `references/`        | Políticas, contratos e exemplos carregados só quando o passo pede     |
| `scripts/`           | Verificações determinísticas, quando existem (ex.: scanner do Spaces) |

<h2 align="center">Como usar as skills</h2>

<p align="center">Descreva a tarefa normalmente e cite a skill quando quiser forçar o contexto, por exemplo:</p>

```text
Use rockfeller-api-design para desenhar o endpoint de exportação de leads.
```

```text
Use rockfeller-spaces-to-r2 para migrar o storage deste projeto para o R2.
```

<p align="center">As skills devem ser aplicadas ao contexto real do projeto. Em especial:</p>

- a instrumentação estabelece PostHog como padrão para trabalho novo, mas não presume que ele já esteja instalado;
- a skill de API padroniza `/v1`, exclusivamente UUID v7, envelope JSON `ok/data` e cursor para coleções não limitadas.
- serviços NestJS usam `@rockdev/telemetry` para logs, contexto, request ID, traces, métricas, erros e shutdown; não implemente essas camadas manualmente.

<h2 align="center">Desenvolvimento local</h2>

<p align="center">Para validar as skills, rode:</p>

```bash
bun run check
```

<p align="center">Para exercitar o scanner de uso do Spaces em um projeto:</p>

```bash
bun rockfeller-spaces-to-r2/scripts/scan-spaces-usage.ts <diretorio>
```

<p align="center">O scanner aponta hipóteses. Confirme cada achado no fluxo real antes de alterar o código.</p>
