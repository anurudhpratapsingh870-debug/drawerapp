async (page) => {
  const report = {};
  const snap = async (studio, file) => {
    await page.screenshot({ path: `qa/${studio}/screenshots/${file}` });
  };
  const visClick = async (rx) => {
    const loc = page.locator('button:visible').filter({ hasText: rx }).first();
    if (await loc.count()) {
      await loc.click({ timeout: 3000 }).catch(() => {});
      return true;
    }
    return false;
  };
  const checkIssues = async () => page.evaluate(() => {
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea')].filter(e => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const clippedRight = controls.filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24));
    const smallTargets = controls.filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 && r.height < 44; }).length;
    const unlabeled = controls.filter(e => {
      const txt = (e.textContent || '').trim();
      const aria = e.getAttribute('aria-label') || e.getAttribute('title') || e.getAttribute('placeholder');
      return !txt && !aria;
    }).map(e => e.outerHTML.slice(0, 80));
    return { overflowX: document.documentElement.scrollWidth > window.innerWidth + 1, clippedCount: clippedRight.length, clippedRight: clippedRight.slice(0, 10), smallTargets, totalControls: controls.length, unlabeledCount: unlabeled.length, unlabeled: unlabeled.slice(0, 5) };
  });

  // === STUDIO 7: FRAME (Prototype, Dev Inspect, Tokens, A11y, Tablet, Mobile Dark) ===
  report.frame = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/frame', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  report.frame.desktop_light = await checkIssues();
  for (const [rx, fname] of [[/^Prototype$/i, 'frame_prototype_light_desktop.png'], [/Dev Inspect|Inspect/i, 'frame_inspect_light_desktop.png'], [/^Tokens$/i, 'frame_tokens_open_desktop.png'], [/^A11y$/i, 'frame_a11y_open_desktop.png'], [/^Export$/i, 'frame_export_open_desktop.png']]) {
    if (await visClick(rx)) {
      await page.waitForTimeout(350);
      await snap('frame', fname);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
  }
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('http://localhost:3000/app/frame', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await snap('frame', 'frame_default_light_tablet.png');
  report.frame.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('frame', 'frame_default_dark_mobile.png');
  report.frame.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // === STUDIO 8: FLOW (Lint, Simulate, DMN, RACI, SOP, Tablet, Mobile Dark) ===
  report.flow = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/flow', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  for (const [rx, fname] of [[/^Lint/i, 'flow_lint_light_desktop.png'], [/^Simulate$/i, 'flow_simulate_light_desktop.png'], [/^DMN$/i, 'flow_dmn_light_desktop.png'], [/^RACI$/i, 'flow_raci_light_desktop.png'], [/^SOP$/i, 'flow_sop_light_desktop.png']]) {
    if (await visClick(rx)) {
      await page.waitForTimeout(350);
      await snap('flow', fname);
    }
  }
  await visClick(/^Model$/i);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(350);
  await snap('flow', 'flow_default_light_tablet.png');
  report.flow.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('flow', 'flow_default_dark_mobile.png');
  report.flow.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // === STUDIO 9: ATLAS (Matrix, Topology, Zen, Rainbow theme, Tablet, Mobile Dark) ===
  report.atlas = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/atlas', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  for (const [rx, fname] of [[/^Matrix$/i, 'atlas_matrix_light_desktop.png'], [/^Topology$/i, 'atlas_topology_light_desktop.png'], [/^Rainbow$/i, 'atlas_rainbow_light_desktop.png'], [/^Print$/i, 'atlas_print_light_desktop.png']]) {
    if (await visClick(rx)) {
      await page.waitForTimeout(350);
      await snap('atlas', fname);
    }
  }
  await visClick(/^Map$/i);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(350);
  await snap('atlas', 'atlas_default_light_tablet.png');
  report.atlas.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('atlas', 'atlas_default_dark_mobile.png');
  report.atlas.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // === STUDIO 10: DECK (Grid, Notes, Tablet, Mobile Dark, Public routes mobile/dark) ===
  report.deck = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/deck', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  for (const [rx, fname] of [[/^Grid$/i, 'deck_grid_light_desktop.png'], [/^Notes$/i, 'deck_notes_light_desktop.png'], [/^Edit$/i, 'deck_edit_light_desktop.png']]) {
    if (await visClick(rx)) {
      await page.waitForTimeout(350);
      await snap('deck', fname);
    }
  }
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(350);
  await snap('deck', 'deck_default_light_tablet.png');
  report.deck.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('deck', 'deck_default_dark_mobile.png');
  report.deck.mobile_dark = await checkIssues();

  // Public error routes mobile
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  for (const [p, fname] of [['/deck-live/demo-invalid-id', 'deck_public-live_missing_mobile.png'], ['/room/demo-invalid-id', 'deck_public-room_missing_mobile.png'], ['/embed/demo-invalid-id', 'deck_public-embed_missing_mobile.png']]) {
    await page.goto('http://localhost:3000' + p, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);
    await snap('deck', fname);
  }

  return report;
}
