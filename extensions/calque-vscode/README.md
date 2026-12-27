# Calque Schema — VS Code Extension Scaffold

Local VS Code extension for previewing Calque Architecture DSL / Mermaid diagrams via `POST /api/diagramming/render`, validating files against `POST /api/diagrams/parse`, and copying the live `/api/mcp` client configuration.

## Commands
- **Calque Schema: Preview Diagram** (`calque.previewDiagram`) — renders the active editor buffer in a side-by-side Webview.
- **Calque Schema: Push Current File to Server** (`calque.pushToSchema`) — validates graph syntax & node/edge counts via Calque.
- **Calque Schema: Set API Token** (`calque.configureToken`) — stores a bearer token securely in VS Code `SecretStorage`.
- **Calque Schema: Copy MCP Client JSON Config** (`calque.copyMcpConfig`) — copies ready-to-paste MCP config JSON.

## Setup & Packaging
```bash
cd extensions/calque-vscode
npm install
npm run compile
# Optional: package .vsix
npx @vscode/vsce package
```

## Configuration
- `calque.serverUrl` (default: `http://localhost:3099`)
- `calque.defaultDiagramType` (default: `cloud-architecture-diagram`)
