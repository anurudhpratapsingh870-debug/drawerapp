async (page) => {
  const fs = require('fs');
  const axeSource = fs.readFileSync('/tmp/qa-tools/node_modules/axe-core/axe.min.js', 'utf8');
  const routes = [
    ['landing_home', '/'],
    ['landing_pricing', '/pricing'],
    ['landing_roadmap', '/roadmap'],
    ['landing_sketch', '/sketch'],
    ['landing_workshop', '/workshop'],
    ['landing_architect', '/architect'],
    ['landing_plan', '/plan'],
    ['landing_frame', '/frame'],
    ['landing_flow', '/flow'],
    ['landing_atlas', '/atlas'],
    ['landing_deck', '/deck'],
    ['workspace', '/workspace'],
    ['schema', '/app/architect'],
    ['trace', '/app/sketch'],
    ['huddle', '/app/workshop'],
    ['plan', '/app/plan'],
    ['frame', '/app/frame'],
    ['flow', '/app/flow'],
    ['atlas', '/app/atlas'],
    ['deck', '/app/deck'],
    ['public_deck-live', '/deck-live/demo-invalid-id'],
    ['public_room', '/room/demo-invalid-id'],
    ['public_embed', '/embed/demo-invalid-id'],
  ];

  const summary = [];
  for (const [name, path] of routes) {
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://localhost:3000${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(mode === 'light' ? 2200 : 1200);
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle('dark', dark);
        localStorage.setItem('velum_theme_mode', dark ? 'dark' : 'light');
      }, mode === 'dark');
      await page.waitForTimeout(350);

      // Inject real axe-core if not already loaded on this page
      const hasAxe = await page.evaluate(() => Boolean(window.axe));
      if (!hasAxe) {
        await page.addScriptTag({ content: axeSource });
      }
      const res = await page.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
        });
        return {
          violations: r.violations.map(v => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            tags: v.tags,
            nodes: v.nodes.length,
            sampleTargets: v.nodes.slice(0, 3).map(n => n.target.join(' ')),
            sampleHtml: v.nodes.slice(0, 2).map(n => (n.html || '').slice(0, 140)),
            sampleSummary: v.nodes.slice(0, 2).map(n => (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 180)),
          })),
          passes: r.passes.length,
          incomplete: r.incomplete.length,
        };
      });

      const outFile = `qa/_reports/axe/${name}_${mode}.json`;
      fs.writeFileSync(outFile, JSON.stringify({ name, path, mode, ...res }, null, 2));
      summary.push({
        name,
        mode,
        violationRules: res.violations.length,
        totalNodes: res.violations.reduce((a, v) => a + v.nodes, 0),
        critical: res.violations.filter(v => v.impact === 'critical').reduce((a, v) => a + v.nodes, 0),
        serious: res.violations.filter(v => v.impact === 'serious').reduce((a, v) => a + v.nodes, 0),
        moderate: res.violations.filter(v => v.impact === 'moderate').reduce((a, v) => a + v.nodes, 0),
        minor: res.violations.filter(v => v.impact === 'minor').reduce((a, v) => a + v.nodes, 0),
      });
    }
  }
  fs.writeFileSync('qa/_reports/axe/_summary.json', JSON.stringify(summary, null, 2));
  return summary;
}
