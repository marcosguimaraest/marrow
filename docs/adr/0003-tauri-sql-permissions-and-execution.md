# ADR 0003: Permissões de Execução SQL no Tauri 2 (Capabilities)

- **Status:** Aceito
- **Data:** 2026-10-20
- **Decisores:** Usuário e Antigravity

## Contexto
Durante o uso do Marrow, ao tentar iniciar uma sessão ou calcular estatísticas diárias na interface gráfica, o frontend reportava o erro de promessa não tratada:
`sql.execute not allowed. Permissions associated with this command: sql:allow-execute`.

No Tauri 2, os recursos de plugins não são expostos irrestritamente por padrão. O conjunto `sql:default` do `@tauri-apps/plugin-sql` restringe o acesso estritamente a operações de leitura e ciclo de conexão (`allow-load`, `allow-close`, `allow-select`). Comandos que alteram esquema ou gravam dados (`CREATE TABLE`, `INSERT`, `UPDATE`, `DELETE`) utilizam internamente o comando de IPC `execute`.

## Decisão
1. Incluir a permissão explícita `sql:allow-execute` no arquivo de capacidade da janela principal (`src-tauri/capabilities/default.json`).
2. Manter a separação de responsabilidades e documentar o pré-requisito de capabilities nas especificações de persistência (`docs/specs/sessions.md`).

## Consequências
- **Positivas:**
  - O repositório SQLite (`SqliteSessionRepository`) pode executar DDL (`CREATE TABLE IF NOT EXISTS`) e DML (`INSERT`, `UPDATE`) a partir da webview sem violação de ACL do Tauri.
  - As sessões e estatísticas diárias funcionam de forma fluida sem bloqueios na UI.
- **Atenção:**
  - Em ambientes Tauri 2, ao adicionar novas operações de plugins externos, sempre verificar os manifestos em `src-tauri/gen/schemas/acl-manifests.json` para garantir que o conjunto de permissões cobre os métodos invocados no frontend.
