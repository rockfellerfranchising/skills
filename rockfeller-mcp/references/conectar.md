# Conectar

Basta a URL `https://mcp.rockfeller.com.br/mcp`. O login abre no navegador, com a Conta Rockfeller. Clientes com registro automático (Codex, Gemini CLI, Windsurf) mostram o consentimento como **agente não verificado**: é esperado.

| Agente                             | Como                                                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code                        | `claude mcp add --transport http rockfeller https://mcp.rockfeller.com.br/mcp`, depois `/mcp` para autenticar                     |
| Codex                              | `codex mcp add rockfeller --url https://mcp.rockfeller.com.br/mcp` e `codex mcp login rockfeller`                                 |
| Gemini CLI                         | `gemini mcp add --transport http rockfeller https://mcp.rockfeller.com.br/mcp`, depois `/mcp auth rockfeller`                     |
| Cursor                             | `~/.cursor/mcp.json`: `{ "mcpServers": { "rockfeller": { "url": "https://mcp.rockfeller.com.br/mcp" } } }`                        |
| VS Code                            | `.vscode/mcp.json`: `{ "servers": { "rockfeller": { "type": "http", "url": "https://mcp.rockfeller.com.br/mcp" } } }`             |
| Windsurf                           | `~/.codeium/windsurf/mcp_config.json`: `{ "mcpServers": { "rockfeller": { "serverUrl": "https://mcp.rockfeller.com.br/mcp" } } }` |
| Claude.ai, Claude Desktop, ChatGPT | Conector personalizado com a URL                                                                                                  |

Quando o agente roda comandos, ele mesmo pode adicionar o MCP com o comando da tabela. A autenticação no navegador é sempre da pessoa: peça para ela concluir e avisar.

## Diagnóstico

| Sintoma                                              | Causa                                                                | O que fazer                                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `registration failed` ou `access_denied` no login    | Registro automático desligado em Admin → Agentes (MCP) no Accounts   | Avise o admin do SSO                                                                      |
| `invalid_redirect_uri`                               | Domínio do redirect do cliente não liberado em Admin → Agentes (MCP) | Avise o admin do SSO com o nome do agente                                                 |
| `429` no registro                                    | Muitos registros do mesmo IP na última hora                          | Espere e tente de novo                                                                    |
| `codex mcp login` não termina (Linux)                | O Codex espera o chaveiro do sistema                                 | Ponha `mcp_oauth_credentials_store = "file"` no topo de `~/.codex/config.toml`            |
| `401 invalid_token`                                  | Sessão expirada ou token de outro recurso                            | Autentique de novo (`/mcp` no Claude Code, `codex mcp login rockfeller` no Codex)         |
| Conecta, mas `search_tools` não acha nada do serviço | A pessoa não tem a permissão daquele app no SSO                      | Peça o acesso ao admin do app                                                             |
| O MCP aparece como falha de TLS ou DNS               | Rede, proxy ou indisponibilidade                                     | Teste `curl -sI https://mcp.rockfeller.com.br/health`; se falhar, avise quem mantém o MCP |
