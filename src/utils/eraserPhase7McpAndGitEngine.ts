/**
 * Phase 7 Engine — Full 41-Tool Canonical Eraser MCP Catalog,
 * Eraserbot Glob Matcher + Relevance Gate (0-credit skip when irrelevant),
 * and Git Sync Commit Planner (`/.eraser/` + `.eraserdiagram` + PR guard).
 */

export interface CanonicalMcpTool {
  name: string;
  category:
    | 'diagrams'
    | 'documents'
    | 'files'
    | 'folders'
    | 'search_export'
    | 'presets'
    | 'templates_refs'
    | 'account';
  usesAi: boolean;
  description: string;
}

export const FULL_MCP_TOOL_CATALOG: readonly CanonicalMcpTool[] = [
  // Diagrams (7)
  { name: 'list_diagrams', category: 'diagrams', usesAi: false, description: 'List diagrams inside a file or workspace.' },
  { name: 'get_diagram', category: 'diagrams', usesAi: false, description: 'Retrieve a diagram by fileId and diagramId.' },
  { name: 'create_diagram', category: 'diagrams', usesAi: true, description: 'Generate and attach a diagram using AI.' },
  { name: 'manually_create_diagram', category: 'diagrams', usesAi: false, description: 'Create a diagram directly from DSL or Freeform JSON (zero AI credits).' },
  { name: 'update_diagram', category: 'diagrams', usesAi: true, description: 'Iteratively update a diagram using AI.' },
  { name: 'manually_update_diagram', category: 'diagrams', usesAi: false, description: 'Replace diagram DSL or Freeform JSON directly (zero AI credits).' },
  { name: 'delete_diagram', category: 'diagrams', usesAi: false, description: 'Delete a diagram from a file.' },
  // Documents (6)
  { name: 'get_document', category: 'documents', usesAi: false, description: 'Retrieve a file document Markdown body.' },
  { name: 'create_document', category: 'documents', usesAi: true, description: 'Generate a technical doc via AI.' },
  { name: 'manually_create_document', category: 'documents', usesAi: false, description: 'Set document Markdown directly (zero AI).' },
  { name: 'update_document', category: 'documents', usesAi: true, description: 'Revise a document using AI.' },
  { name: 'manually_update_document', category: 'documents', usesAi: false, description: 'Overwrite document Markdown directly (zero AI).' },
  { name: 'delete_document', category: 'documents', usesAi: false, description: 'Clear document content from a file.' },
  // Files (5)
  { name: 'list_files', category: 'files', usesAi: false, description: 'List workspace files with optional folder/author filters.' },
  { name: 'get_file', category: 'files', usesAi: false, description: 'Retrieve full file metadata and diagrams.' },
  { name: 'create_file', category: 'files', usesAi: false, description: 'Create a Canvas or Map file.' },
  { name: 'update_file', category: 'files', usesAi: false, description: 'Update file title, folder, privacy, or linkAccess.' },
  { name: 'delete_file', category: 'files', usesAi: false, description: 'Archive a file (archive-before-delete invariant).' },
  // Folders (5)
  { name: 'list_folders', category: 'folders', usesAi: false, description: 'List folders (up to 2 nesting levels).' },
  { name: 'get_folder', category: 'folders', usesAi: false, description: 'Get folder details by ID.' },
  { name: 'create_folder', category: 'folders', usesAi: false, description: 'Create a root or child folder (max 2 levels).' },
  { name: 'update_folder', category: 'folders', usesAi: false, description: 'Rename or reparent a folder (max 2 levels).' },
  { name: 'delete_folder', category: 'folders', usesAi: false, description: 'Delete a folder and safely promote children.' },
  // Search & Export (4)
  { name: 'search', category: 'search_export', usesAi: false, description: 'Full-text search across files, documents, and diagrams.' },
  { name: 'export_diagram', category: 'search_export', usesAi: false, description: 'Export diagram as svg, drawio, bpmn, visio, powerpoint, or markdown.' },
  { name: 'export_document', category: 'search_export', usesAi: false, description: 'Export document as Markdown.' },
  { name: 'export_file', category: 'search_export', usesAi: false, description: 'Export complete file as interactive HTML or Markdown bundle.' },
  // Presets (6)
  { name: 'list_presets', category: 'presets', usesAi: false, description: 'List team AI presets.' },
  { name: 'get_preset', category: 'presets', usesAi: false, description: 'Get preset details including rules, templates, and references.' },
  { name: 'create_preset', category: 'presets', usesAi: false, description: 'Create a new AI preset.' },
  { name: 'update_preset', category: 'presets', usesAi: false, description: 'Update preset metadata or default flag.' },
  { name: 'update_rules', category: 'presets', usesAi: false, description: 'Replace single-statement rules on a preset.' },
  { name: 'delete_preset', category: 'presets', usesAi: false, description: 'Delete an AI preset.' },
  // Templates & References (5)
  { name: 'get_template_or_reference', category: 'templates_refs', usesAi: false, description: 'Retrieve a template or reference link on a preset.' },
  { name: 'create_template_or_reference', category: 'templates_refs', usesAi: false, description: 'Create a new template/reference file for a preset.' },
  { name: 'update_template_or_reference', category: 'templates_refs', usesAi: false, description: 'Update a template or reference file.' },
  { name: 'add_or_remove_template_or_reference', category: 'templates_refs', usesAi: false, description: 'Attach or detach a file from a preset.' },
  { name: 'publish_template_or_reference', category: 'templates_refs', usesAi: false, description: 'Publish a snapshot version of a preset template.' },
  // Account (3)
  { name: 'get_me', category: 'account', usesAi: false, description: 'Get current authenticated identity and role.' },
  { name: 'list_teams', category: 'account', usesAi: false, description: 'List accessible teams.' },
  { name: 'select_team', category: 'account', usesAi: false, description: 'Validate and select active teamId context.' },
] as const;

/**
 * Matches a changed file path against glob patterns (`*`, `**`, `?`).
 */
export function matchGlobPattern(pattern: string, filePath: string): boolean {
  const normP = pattern.trim().replace(/^\/+/, '');
  const normF = filePath.trim().replace(/^\/+/, '');
  const escaped = normP
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '::GLOBSTAR::')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/::GLOBSTAR::/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(normF);
}

/**
 * Evaluates Eraserbot PR relevance gate: returns `creditsCharged: 0` when no
 * monitored globs match so irrelevant PRs never consume AI credits.
 */
export function evaluateEraserbotPrTrigger(input: {
  changedFiles: string[];
  monitoredGlobs: string[];
  defaultBranch: string;
  baseBranch: string;
  headBranch: string;
}): {
  shouldRegenerate: boolean;
  matchedFiles: string[];
  creditsCharged: number;
  summary: string;
} {
  const matchedFiles = input.changedFiles.filter((f) =>
    input.monitoredGlobs.some((g) => matchGlobPattern(g, f))
  );
  if (matchedFiles.length === 0) {
    return {
      shouldRegenerate: false,
      matchedFiles: [],
      creditsCharged: 0,
      summary: 'No diagram changes needed — no monitored architecture files were modified.',
    };
  }
  return {
    shouldRegenerate: true,
    matchedFiles,
    creditsCharged: 1,
    summary: `Detected changes in ${matchedFiles.length} monitored file(s); diagram update triggered.`,
  };
}

/**
 * Guards against invalid Git Sync PR creation (default -> default or duplicate open PR).
 */
export function validateGitSyncPrRequest(input: {
  defaultBranch: string;
  targetBranch: string;
  existingOpenBranches: string[];
}): { ok: true } | { ok: false; status: 400 | 409; error: string } {
  const def = input.defaultBranch.trim();
  const tgt = input.targetBranch.trim();
  if (!tgt || tgt === def) {
    return {
      ok: false,
      status: 400,
      error: `Cannot open a PR from "${def}" into "${tgt || '(empty)'}". Pick or create a separate branch.`,
    };
  }
  if (input.existingOpenBranches.includes(tgt)) {
    return {
      ok: false,
      status: 409,
      error: `An open pull request already exists for branch "${tgt}".`,
    };
  }
  return { ok: true };
}
