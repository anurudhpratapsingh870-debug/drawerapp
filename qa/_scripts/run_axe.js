async (page) => {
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

  const results = [];
  for (const [name, path] of routes) {
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://localhost:3000${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(name === 'trace' ? 2800 : 1800);
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle('dark', dark);
        localStorage.setItem('velum_theme_mode', dark ? 'dark' : 'light');
      }, mode === 'dark');
      await page.waitForTimeout(300);

      const hasAxe = await page.evaluate(() => Boolean(window.axe));
      if (!hasAxe) {
        await page.addScriptTag({ path: '/tmp/qa-tools/node_modules/axe-core/axe.min.js' });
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
            nodes: v.nodes.length,
            targets: v.nodes.slice(0, 3).map(n => n.target.join(' ')),
            summary: v.nodes.slice(0, 1).map(n => (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 160)),
          })),
          passes: r.passes.length,
          incomplete: r.incomplete.length,
        };
      });
      results.push({ name, path, mode, ...res });
    }
  }
  return results;
}
