/**
 * Phase 5 Engine — AI Presets (Rules/Templates/References), Custom Styles
 * (300-word Brief, 3-role semantic Palette, Element Defaults), Attachment Safety
 * (.tfvars rejection + .tfstate secret-stripping summarizer), and non-mutating
 * Diagram Verify Engine.
 */

import type { FreeformDiagram } from './freeformDiagramEngine.ts';

export interface PresetRuleRecord {
  id: string;
  statement: string;
  createdBy: string;
  updatedAt: string;
}

export interface PresetFileLinkRecord {
  fileId: string;
  kind: 'template' | 'reference';
  title: string;
  publishedVersion?: number;
  publishedAt?: string;
}

export interface AiPresetRecord {
  id: string;
  name: string;
  description: string;
  scope: 'team' | 'organization';
  isDefault: boolean;
  rules: PresetRuleRecord[];
  templates: PresetFileLinkRecord[];
  references: PresetFileLinkRecord[];
  updatedAt: string;
}

export interface SemanticPaletteRole {
  name: string;
  borderOrIcon: string;
  shapeFill: string;
  groupFill: string;
}

export interface CustomStyleRecord {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  brief: string; // max 300 words
  palette: SemanticPaletteRole[];
  defaults: {
    shape: {
      corners: 'sharp' | 'rounded' | 'pill';
      borderStyle: 'solid' | 'dashed' | 'dotted';
      borderWidth: number;
      align: 'left' | 'center' | 'right';
      iconSize: 'sm' | 'md' | 'lg' | 'xl';
      typeface: 'rough' | 'clean' | 'mono';
      fontSize: 'sm' | 'md' | 'lg';
    };
    group: {
      borderStyle: 'solid' | 'dashed' | 'dotted';
      align: 'left' | 'center' | 'right';
      typeface: 'rough' | 'clean' | 'mono';
      fontSize: 'sm' | 'md' | 'lg';
    };
    relationship: {
      connectorStyle: 'elbow' | 'straight' | 'arc';
      lineStyle: 'solid' | 'dashed' | 'dotted';
      lineWidth: number;
      endArrowhead: 'arrow' | 'triangle' | 'dot' | null;
      typeface: 'rough' | 'clean' | 'mono';
    };
  };
  updatedAt: string;
}

export interface AiRequestRecord {
  requestId: string;
  prompt: string;
  diagramType: string;
  mode: 'standard' | 'premium';
  presetId: string | null;
  styleId: string | null;
  templateId: string | null;
  priorRequestId: string | null;
  appliedRules: Array<{ ruleId: string; summary: string; explanation: string }>;
  policyViolations: Array<{ ruleId: string; reason: string }>;
  relevantFilePaths: string[];
  resultCode?: string;
  resultFreeformJson?: FreeformDiagram;
  diagramTitle?: string;
  creditsCharged: number;
  status: 'completed' | 'failed';
  createdAt: string;
}

export function enforceBriefWordLimit(brief: string, maxWords = 300): string {
  const words = brief.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return brief.trim();
  return words.slice(0, maxWords).join(' ');
}

/**
 * Validates AI attachment filenames and size (max 10 MB, explicitly rejects .tfvars).
 */
export function validateAiAttachment(input: {
  filename: string;
  sizeBytes?: number;
}): { ok: true } | { ok: false; status: 400; error: string } {
  const name = input.filename.trim().toLowerCase();
  if (name.endsWith('.tfvars') || name.endsWith('.tfvars.json')) {
    return {
      ok: false,
      status: 400,
      error: 'Terraform variable value files (.tfvars) are rejected for security reasons.',
    };
  }
  const MAX_BYTES = 10 * 1024 * 1024;
  if (typeof input.sizeBytes === 'number' && input.sizeBytes > MAX_BYTES) {
    return {
      ok: false,
      status: 400,
      error: 'Attachment exceeds the 10 MB per-file limit.',
    };
  }
  return { ok: true };
}

const SECRET_ATTR_RE = /(password|secret|token|private_key|api_key|credential|access_key|connection_string)/i;

/**
 * Summarizes Terraform state JSON while stripping all sensitive attribute values
 * before any context is passed to an LLM.
 */
export function summarizeTfStateSafely(rawJson: string): {
  terraformVersion?: string;
  resourceCount: number;
  resources: Array<{ type: string; name: string; provider?: string; attributeKeys: string[] }>;
  strippedSecretCount: number;
} {
  let strippedSecretCount = 0;
  const parsed = JSON.parse(rawJson) as {
    terraform_version?: string;
    resources?: Array<{
      type?: string;
      name?: string;
      provider?: string;
      instances?: Array<{ attributes?: Record<string, unknown> }>;
    }>;
  };
  const resources = (parsed.resources || []).slice(0, 200).map((r) => {
    const attrs = r.instances?.[0]?.attributes || {};
    const safeKeys: string[] = [];
    for (const k of Object.keys(attrs)) {
      if (SECRET_ATTR_RE.test(k)) {
        strippedSecretCount++;
      } else {
        safeKeys.push(k);
      }
    }
    return {
      type: String(r.type || 'unknown'),
      name: String(r.name || 'unnamed'),
      provider: typeof r.provider === 'string' ? r.provider : undefined,
      attributeKeys: safeKeys.slice(0, 20),
    };
  });
  return {
    terraformVersion: parsed.terraform_version,
    resourceCount: (parsed.resources || []).length,
    resources,
    strippedSecretCount,
  };
}

/**
 * Extracts deterministic style tokens (hex palette) from sample vector files (SVG/draw.io/JSON).
 */
export function extractStylePaletteFromSample(sampleText: string): SemanticPaletteRole[] {
  const found = new Set<string>();
  for (const m of sampleText.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    const hex = m[0].toLowerCase();
    if (hex !== '#ffffff' && hex !== '#000000') found.add(hex);
    if (found.size >= 6) break;
  }
  const hexes = Array.from(found);
  const roles = ['Service', 'Datastore', 'Security', 'Edge', 'Messaging', 'Observability'];
  if (hexes.length === 0) {
    return [
      { name: 'Service', borderOrIcon: '#2563eb', shapeFill: '#dbeafe', groupFill: 'rgba(219,234,254,0.4)' },
      { name: 'Datastore', borderOrIcon: '#0d9488', shapeFill: '#ccfbf1', groupFill: 'rgba(204,251,241,0.4)' },
    ];
  }
  return hexes.map((hex, i) => ({
    name: roles[i] || `Role ${i + 1}`,
    borderOrIcon: hex,
    shapeFill: `${hex}22`,
    groupFill: `${hex}12`,
  }));
}

export interface VerificationIssue {
  id: string;
  elementId: string | null;
  source: 'Linked Models' | 'AI Preset / References' | 'Named Standard' | 'Diagram Structure';
  severity: 'error' | 'warning' | 'info';
  message: string;
  dismissed?: boolean;
}

/**
 * Non-mutating Diagram Verification Engine.
 * Evaluates a Freeform diagram against preset rules, linked model names,
 * and optional architecture standards (e.g., AWS Well-Architected).
 */
export function verifyFreeformDiagram(input: {
  diagram: FreeformDiagram;
  rules?: PresetRuleRecord[];
  modelRecordNames?: string[];
  standard?: string;
}): {
  issueCount: number;
  appliedRuleCitations: Array<{ ruleId: string; summary: string; explanation: string }>;
  issues: VerificationIssue[];
} {
  const issues: VerificationIssue[] = [];
  const appliedRuleCitations: Array<{ ruleId: string; summary: string; explanation: string }> = [];
  const shapes = input.diagram.elements.filter((e) => e.tag === 'Shape' || e.tag === 'Icon');
  const rels = input.diagram.elements.filter((e) => e.tag === 'Relationship');

  const connectedIds = new Set<string>();
  for (const r of rels) {
    connectedIds.add(r.from);
    connectedIds.add(r.to);
  }

  // Structural orphan detection
  for (const s of shapes) {
    if (shapes.length > 1 && !connectedIds.has(s.id)) {
      issues.push({
        id: `struct_orphan_${s.id}`,
        elementId: s.id,
        source: 'Diagram Structure',
        severity: 'warning',
        message: `Element "${s.id}" has no incoming or outgoing relationships.`,
      });
    }
  }

  // Preset rule checks (deterministic keyword/policy assertions)
  for (const rule of input.rules || []) {
    const stmt = rule.statement.trim();
    appliedRuleCitations.push({
      ruleId: rule.id,
      summary: stmt.slice(0, 64),
      explanation: `Evaluated rule against ${shapes.length} nodes and ${rels.length} relationships.`,
    });
    if (/\bencrypt|tls|https\b/i.test(stmt)) {
      const insecure = rels.find(
        (r) => r.label && /\bhttp\b(?!s)/i.test(r.label)
      );
      if (insecure) {
        issues.push({
          id: `rule_${rule.id}_${insecure.from}_${insecure.to}`,
          elementId: insecure.id || insecure.from,
          source: 'AI Preset / References',
          severity: 'error',
          message: `Plain HTTP label "${insecure.label}" may violate rule: "${stmt}".`,
        });
      }
    }
    if (/\blabel\b/i.test(stmt) && /\brelationship|arrow|edge|connection\b/i.test(stmt)) {
      const unlabeled = rels.find((r) => !r.label || !r.label.trim());
      if (unlabeled) {
        issues.push({
          id: `rule_lbl_${rule.id}_${unlabeled.from}_${unlabeled.to}`,
          elementId: unlabeled.id || unlabeled.from,
          source: 'AI Preset / References',
          severity: 'warning',
          message: `Relationship "${unlabeled.from} -> ${unlabeled.to}" is missing a label required by: "${stmt}".`,
        });
      }
    }
  }

  // Linked model inventory check
  if (input.modelRecordNames && input.modelRecordNames.length > 0) {
    const diagramLabels = new Set(
      shapes.map((s) =>
        (s.texts?.map((t) => t.text).join(' ') || s.id).toLowerCase()
      )
    );
    for (const rec of input.modelRecordNames) {
      if (!Array.from(diagramLabels).some((lbl) => lbl.includes(rec.toLowerCase()))) {
        issues.push({
          id: `model_missing_${rec.replace(/\W+/g, '_')}`,
          elementId: null,
          source: 'Linked Models',
          severity: 'info',
          message: `Model record "${rec}" is not currently represented on the diagram.`,
        });
      }
    }
  }

  // Optional named standard check (e.g., AWS Well-Architected)
  if (input.standard && /well-architected|aws|security|resilien/i.test(input.standard)) {
    const hasAuthOrSecurity = shapes.some((s) =>
      /auth|iam|waf|kms|shield|gateway|lock|security/i.test(
        `${s.id} ${(s.texts || []).map((t) => t.text).join(' ')} ${'icon' in s ? s.icon || '' : ''}`
      )
    );
    if (!hasAuthOrSecurity) {
      issues.push({
        id: 'std_missing_security_boundary',
        elementId: null,
        source: 'Named Standard',
        severity: 'warning',
        message: `Standard "${input.standard}": consider adding an explicit Auth/IAM/WAF security boundary node.`,
      });
    }
  }

  return {
    issueCount: issues.length,
    appliedRuleCitations,
    issues,
  };
}
