---
name: rockfeller-mcp
description: Conecta e usa o MCP unificado da Rockfeller (`https://mcp.rockfeller.com.br/mcp`), que expõe só `search_tools`, `get_tool_info` e `call_tool` sobre o catálogo de Growth, Flow, Backups, Accounts, Talk, Sprints, Wiki e Skills. Cobre a conexão em cada agente, os erros de login, o fluxo de busca e chamada sob demanda, escritas com confirmação, erros com `nextAction` e receitas entre serviços. Use quando pedirem para conectar o MCP da Rockfeller, consultar ou alterar dados desses serviços por agente, ou quando o MCP `rockfeller` falhar.
---

# Rockfeller MCP

O MCP da Rockfeller funciona sob demanda. Não há uma tool por operação: são três tools sobre um catálogo de mais de 140, e o agente só vê as que as permissões da pessoa no SSO liberam.

| Tool            | Para quê                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `search_tools`  | Achar tools por linguagem natural (`{ query }`). Devolve nome, descrição, `args` em uma linha e annotations |
| `get_tool_info` | Detalhes de até 5 tools (`{ names }`): schema, exemplos, `returns`                                          |
| `call_tool`     | Executar uma tool (`{ name, arguments, fields? }`) ou até 5 leituras em paralelo (`{ calls }`)              |

As instruções que o servidor manda na conexão (`initialize`) continuam valendo. Esta skill cobre o que elas não alcançam: conectar, diagnosticar o login e combinar serviços.

## Fluxo

1. **Conectado?** Se as tools `search_tools`/`call_tool` do MCP `rockfeller` não existem na sessão, siga [conectar](references/conectar.md) e peça para a pessoa autenticar no navegador. Não invente dados enquanto isso.
2. **Buscar.** `search_tools` com a intenção da pessoa em português ("metas de mídia da unidade", "minhas tasks da sprint"). Se o `args` do resultado bastar, vá direto ao `call_tool`; use `get_tool_info` só para tipos, valores aceitos ou o formato de `returns`.
3. **Contexto antes de dados.** Ids vêm de tools de listagem, nunca de suposição: `projectId` do Growth sai de `growth_list_projects`, o do Talk de `talk_list_projects`, `schoolId` de `accounts_search_schools` ou da listagem do próprio serviço.
4. **Chamar enxuto.** Peça só os campos necessários em `fields` (caminhos em ponto, como `items.name`). Junte leituras independentes em `calls` (até 5).
5. **Resposta cortada.** `truncated` significa que veio encurtada: refine com filtros, `limit`, `cursor` ou `fields`. Não repita a mesma chamada.
6. **Escrever com cuidado.** Veja [Escritas](#escritas).
7. **Responder.** Diga de onde veio cada número (tool e período). Não exponha ids internos sem necessidade.

Para tarefas que cruzam serviços, use as [receitas](references/receitas.md).

## Escritas

| Situação                                                                                                       | O que fazer                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tool com `destructive: true` (apagar, revogar, desligar)                                                       | Descreva o que vai mudar e espere a pessoa confirmar                                                                                                       |
| Accounts (`accounts_grant_role`, `accounts_revoke_role`, `accounts_revoke_sessions`, `accounts_resend_invite`) | Duas etapas: a primeira chamada devolve a prévia e um `confirmationId`. Mostre a prévia, espere o "sim" e repita com o `confirmationId` (5 min, uso único) |
| Backups (restaurar, desligar, baixar)                                                                          | A prévia avisa o impacto; a execução pede `confirmation` igual ao nome do projeto, digitado pela pessoa                                                    |
| Escrita que falhou com `retryable: false`                                                                      | Pode ter acontecido. Consulte o estado antes de repetir                                                                                                    |

## Erros

Todo erro traz `{ code, message, nextAction, retryable }`. Siga o `nextAction`.

| Erro                                                                                        | Significado                                   | Ação                                                                                    |
| ------------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------- |
| Conta não vinculada (`growth_account_not_linked`, `not_linked`, `wiki_account_not_linked`…) | A pessoa nunca entrou naquele app             | Peça para ela abrir o app no navegador uma vez, com a Conta Rockfeller, e tente de novo |
| `FORBIDDEN`                                                                                 | Falta permissão no SSO                        | Não repita. Diga qual acesso falta; quem concede é o admin do app                       |
| `TOOL_NOT_FOUND`                                                                            | Nome errado ou tool invisível para a pessoa   | Volte ao `search_tools`                                                                 |
| `INVALID_ARGUMENTS`                                                                         | Argumento fora do schema                      | Leia `issues`, corrija e chame de novo                                                  |
| `TOKEN_EXCHANGE_FAILED`                                                                     | O serviço não está liberado para o MCP no SSO | Não repita; avise o admin do SSO                                                        |
| `retryable: true`                                                                           | Falha transitória                             | Pode repetir uma vez                                                                    |

## Skills pelo MCP

Antes de programar num projeto da Rockfeller, procure a skill da tarefa com `skills_list` (via `call_tool`) e leia com `skills_get`; referências com `skills_get_file`. O MCP só devolve o texto: instalar no projeto é com o comando em `install`, e só se a pessoa quiser.

## Regras

| Regra                                                                   | Por quê                                                                                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Nunca chute nome de tool nem id                                         | O catálogo muda e cada pessoa vê um recorte; chute vira `TOOL_NOT_FOUND` ou dado de outra unidade |
| `fields` sempre que a resposta for grande                               | Respostas acima de ~24 mil caracteres são cortadas                                                |
| Confirmação explícita antes de escrita destrutiva ou em duas etapas     | A pessoa responde pelo que muda; o agente não decide por ela                                      |
| Não repita escrita sem consultar o estado                               | Um timeout pode ter gravado                                                                       |
| Não copie dados de alunos, leads ou colaboradores para fora da conversa | São dados pessoais; o MCP já devolve o mínimo                                                     |

## Erros comuns

| Pensamento                                             | Realidade                                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| "Vou chamar `get_tool_info` de tudo antes"             | O `args` do `search_tools` costuma bastar; `get_tool_info` é para dúvida de tipo ou de retorno |
| "Repito a chamada que veio `truncated`"                | Vem cortada de novo; refine o pedido                                                           |
| "A tool não apareceu, então o MCP não tem"             | Talvez a pessoa não tenha a permissão; diga isso em vez de afirmar que não existe              |
| "O `confirmationId` vale para outra operação parecida" | Ele é preso à pessoa, à operação e aos argumentos                                              |

## Referências

- [Conectar](references/conectar.md): leia no passo 1 ou quando o login falhar. Comando por agente e diagnóstico.
- [Receitas](references/receitas.md): leia quando a tarefa cruzar serviços ou for uma pergunta recorrente.
