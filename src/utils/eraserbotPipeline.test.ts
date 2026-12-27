import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractArchitectureChanges,
  parseUnifiedDiffFiles,
  runEraserbotPipeline,
  synthesizeDslFromChanges,
} from '../../server/services/eraserbotPipeline.ts';

const SAMPLE_DIFF = [
  'diff --git a/db/migrations/002_billing.sql b/db/migrations/002_billing.sql',
  'new file mode 100644',
  '+++ b/db/migrations/002_billing.sql',
  '+CREATE TABLE invoices (id uuid PRIMARY KEY, total numeric);',
  'diff --git a/prisma/schema.prisma b/prisma/schema.prisma',
  '+++ b/prisma/schema.prisma',
  '+model Subscription {',
  'diff --git a/infra/main.tf b/infra/main.tf',
  '+++ b/infra/main.tf',
  '+resource "aws_sqs_queue" "billing_events" {',
  'diff --git a/server/routes/billing.ts b/server/routes/billing.ts',
  '+++ b/server/routes/billing.ts',
  "+app.post('/api/billing/invoices', handler);",
].join('\n');

test('parseUnifiedDiffFiles and extractArchitectureChanges detect SQL, Prisma, Terraform, and TS routes', () => {
  const files = parseUnifiedDiffFiles(SAMPLE_DIFF);
  assert.equal(files.length, 4);
  const entities = extractArchitectureChanges(files);
  assert.equal(entities.length, 4);
  assert.ok(entities.some((e) => e.source === 'sql' && e.name === 'invoices'));
  assert.ok(entities.some((e) => e.source === 'prisma' && e.name === 'Subscription'));
  assert.ok(entities.some((e) => e.source === 'terraform' && e.icon === 'kafka'));
  assert.ok(entities.some((e) => e.source === 'route' && e.name.includes('/api/billing/invoices')));
});

test('runEraserbotPipeline renders valid SVG and DSL in offline dry-run mode', async () => {
  const res = await runEraserbotPipeline({
    repo: 'acme/platform',
    prNumber: 42,
    unifiedDiff: SAMPLE_DIFF,
  });
  assert.equal(res.mode, 'dry-run');
  assert.equal(res.filesAnalyzed, 4);
  assert.ok(res.dsl.includes('invoices'));
  assert.ok(res.svg.includes('<svg'));
  assert.ok(res.summaryMarkdown.includes('PR #42'));
  assert.ok(res.summaryMarkdown.includes('**4 added**'));
  assert.equal(res.gitCommit.committed, false);
});

test('synthesizeDslFromChanges produces crisp white nodes and edges', () => {
  const entities = extractArchitectureChanges(parseUnifiedDiffFiles(SAMPLE_DIFF));
  const dsl = synthesizeDslFromChanges(entities, 'Billing');
  assert.ok(dsl.includes('color: white'));
  assert.ok(dsl.includes('>'));
});
