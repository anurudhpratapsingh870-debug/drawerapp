import * as vscode from 'vscode';

const TOKEN_SECRET_KEY = 'calque.schema.apiToken';

function getServerUrl(): string {
  const raw = vscode.workspace.getConfiguration('calque').get<string>('serverUrl') || 'http://localhost:3099';
  return raw.replace(/\/+$/, '');
}

async function resolveBearerToken(context: vscode.ExtensionContext): Promise<string | undefined> {
  const stored = await context.secrets.get(TOKEN_SECRET_KEY);
  if (stored) return stored;
  const serverUrl = getServerUrl();
  try {
    const resp = await fetch(`${serverUrl}/api/auth/guest`, { method: 'POST' });
    if (!resp.ok) return undefined;
    const json = (await resp.json()) as { token?: string };
    return json.token;
  } catch {
    return undefined;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const configureToken = vscode.commands.registerCommand('calque.configureToken', async () => {
    const token = await vscode.window.showInputBox({
      prompt: 'Enter your Calque Schema API token (stored in VS Code SecretStorage)',
      password: true,
      ignoreFocusOut: true,
    });
    if (token !== undefined) {
      if (token.trim()) {
        await context.secrets.store(TOKEN_SECRET_KEY, token.trim());
        vscode.window.showInformationMessage('Calque Schema API token saved securely.');
      } else {
        await context.secrets.delete(TOKEN_SECRET_KEY);
        vscode.window.showInformationMessage('Calque Schema API token cleared.');
      }
    }
  });

  const previewDiagram = vscode.commands.registerCommand('calque.previewDiagram', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('Open a diagram DSL or Mermaid file first.');
      return;
    }
    const code = editor.document.getText();
    const serverUrl = getServerUrl();
    const diagramType =
      vscode.workspace.getConfiguration('calque').get<string>('defaultDiagramType') || 'cloud-architecture-diagram';
    const token = await resolveBearerToken(context);

    const panel = vscode.window.createWebviewPanel(
      'calqueSchemaPreview',
      'Calque Schema Preview',
      vscode.ViewColumn.Beside,
      { enableScripts: false }
    );
    panel.webview.html = `<body style="font-family:sans-serif;padding:24px;color:#333;">Rendering via ${serverUrl}/api/diagramming/render…</body>`;

    try {
      const resp = await fetch(`${serverUrl}/api/diagramming/render`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ code, diagramType, theme: 'light', format: 'json' }),
      });
      const data = (await resp.json()) as { ok?: boolean; svg?: string; error?: string };
      if (!resp.ok || !data.ok || !data.svg) {
        panel.webview.html = `<body style="font-family:sans-serif;padding:24px;color:#b91c1c;"><h3>Render failed</h3><p>${String(
          data.error || `HTTP ${resp.status}`
        )}</p></body>`;
        return;
      }
      panel.webview.html = `<!doctype html><html><body style="margin:0;padding:16px;background:#ffffff;display:flex;justify-content:center;align-items:flex-start;">${data.svg}</body></html>`;
    } catch (err) {
      panel.webview.html = `<body style="font-family:sans-serif;padding:24px;color:#b91c1c;"><h3>Connection error</h3><p>${String(
        err instanceof Error ? err.message : err
      )}</p></body>`;
    }
  });

  const pushToSchema = vscode.commands.registerCommand('calque.pushToSchema', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('Open a diagram file before pushing.');
      return;
    }
    const serverUrl = getServerUrl();
    const token = await resolveBearerToken(context);
    const resp = await fetch(`${serverUrl}/api/diagrams/parse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ code: editor.document.getText() }),
    });
    const result = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string; stats?: { nodes?: number; edges?: number } };
    if (!resp.ok || !result.ok) {
      vscode.window.showErrorMessage(`Calque validation failed: ${result.error || `HTTP ${resp.status}`}`);
      return;
    }
    vscode.window.showInformationMessage(
      `Validated with Calque Schema (${result.stats?.nodes ?? 0} nodes, ${result.stats?.edges ?? 0} edges).`
    );
  });

  const copyMcpConfig = vscode.commands.registerCommand('calque.copyMcpConfig', async () => {
    const serverUrl = getServerUrl();
    const config = JSON.stringify(
      {
        mcpServers: {
          'calque-schema': {
            url: `${serverUrl}/api/mcp`,
            headers: {
              Authorization: 'Bearer <CALQUE_SCHEMA_API_TOKEN>',
            },
          },
        },
      },
      null,
      2
    );
    await vscode.env.clipboard.writeText(config);
    vscode.window.showInformationMessage('Copied Calque Schema MCP JSON config to clipboard.');
  });

  context.subscriptions.push(configureToken, previewDiagram, pushToSchema, copyMcpConfig);
}

export function deactivate(): void {
  // no persistent background handles
}
