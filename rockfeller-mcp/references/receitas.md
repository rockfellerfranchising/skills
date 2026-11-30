# Receitas

Sequências que funcionam para pedidos recorrentes. Os nomes de tool são do catálogo atual; se um não aparecer no `search_tools`, a pessoa não tem a permissão ou a tool mudou: busque pela intenção.

## Panorama de mídia de uma unidade (Growth)

1. `growth_list_projects` → escolha o `projectId` da unidade.
2. Em `calls`, junte: `growth_get_media_overview`, `growth_get_media_goal_progress` e `growth_get_media_alert_summary`, todas com o mesmo `projectId`.
3. Se houver alerta aberto, detalhe com `growth_list_media_alerts`.

## Saúde comercial de uma unidade (Growth + Talk)

1. `growth_list_projects` e `talk_list_projects` → os dois projetos da mesma unidade (os ids são diferentes; case pelo nome).
2. `calls`: `growth_get_media_overview` e `talk_get_analytics` do período pedido.
3. Para comparar com a rede: `talk_get_network_overview`.
4. Responda com mídia (investimento, leads) e funil do SDR (conversas, agendamentos) lado a lado, citando o período.

## Números de WhatsApp com problema (Talk)

1. `talk_list_projects` → `projectId`.
2. `talk_list_channels` e `talk_get_channel_health`.
3. Ações (`talk_refresh_channel`, `talk_restart_channel`, `talk_reconnect_channel`) só depois de a pessoa confirmar. `talk_disconnect_channel` é destrutiva.

## Minhas tarefas (Sprints)

1. `sprints_list_my_tasks`.
2. Para o quadro da sprint atual: `sprints_list_sprints` e `sprints_list_sprint_tasks`.
3. Mudar status: `sprints_change_task_status`. Apagar task ou subtask é destrutivo: confirme.

## Situação de um projeto de TI (Flow)

1. `flow_list_records` para achar o projeto.
2. `flow_get_project_health` e `flow_detect_blocked_work`.
3. Para a diretoria: `flow_generate_executive_report`.

## Backup de um banco

1. `backups_list_projects` → projeto.
2. `backups_get_status` e `backups_list_files`.
3. Restaurar (`backups_restore`) mostra uma prévia; a execução exige `confirmation` com o nome do projeto, digitado pela pessoa.

## Acesso de uma pessoa (Accounts, só `admin_franqueadora`)

1. `accounts_search_people` → a pessoa.
2. `accounts_get_person` para ver escolas e papéis; `accounts_list_roles` para os papéis possíveis.
3. Conceder ou revogar (`accounts_grant_role`, `accounts_revoke_role`) em duas etapas, com `confirmationId`.
4. Auditoria: `accounts_search_audit_events`.

## Dúvida de uso de um sistema (Wiki)

1. `wiki_search` com 1 a 3 palavras-chave; sem resultado, tente sinônimos.
2. `wiki_get_article` do melhor resultado e responda com o link do artigo.

## Tarefa de código num projeto da Rockfeller (Skills)

1. `skills_list` → a skill da tarefa.
2. `skills_get` → siga o passo a passo.
3. `skills_get_file` só para a referência que o passo pedir.
