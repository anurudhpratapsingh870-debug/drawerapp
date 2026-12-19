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
    return { overflowX: document.documentElement.scrollWidth > window.innerWidth + 1, clippedCount: clippedRight.length, clippedRight: clippedRight.slice(0, 10), smallTargets, totalControls: controls.length };
  });

  // === Finish SCHEMA missing states ===
  report.schema = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  if (await visClick(/^Share$/)) {
    await page.waitForTimeout(400);
    await snap('schema', 'schema_share_modal_desktop.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    report.schema.shareStillOpenAfterEsc = await page.locator('[role="dialog"]').count();
    await visClick(/^Close$|^×$/);
    const closeIcon = page.locator('[role="dialog"] button[aria-label*="close" i]').first();
    if (report.schema.shareStillOpenAfterEsc && await closeIcon.count()) await closeIcon.click({ timeout: 2000 }).catch(() => {});
    await page.keyboard.press('Escape');
  }
  await page.goto('http://localhost:3000/app/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  if (await visClick(/^Code$/)) {
    await page.waitForTimeout(400);
    await snap('schema', 'schema_code_drawer_desktop.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await visClick(/^Code$/);
  }
  if (await visClick(/\/ Insert/i)) {
    await page.waitForTimeout(350);
    await snap('schema', 'schema_insert_menu_desktop.png');
    await page.keyboard.press('Escape');
  }
  await page.keyboard.press('Shift+/');
  await page.waitForTimeout(350);
  await snap('schema', 'schema_shortcuts_modal_desktop.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  report.schema.shortcutsStillOpenAfterEsc = await page.locator('[role="dialog"]').count();

  // Tablet Split
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('http://localhost:3000/app/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await visClick(/^Split$/);
  await page.waitForTimeout(400);
  await snap('schema', 'schema_split_default_tablet.png');
  report.schema.split_tablet = await checkIssues();

  // === STUDIO 4: TRACE (tablet, loading, cmdk, style/export/comments, empty/zoom) ===
  report.trace = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/sketch', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(200);
  await snap('trace', 'trace_loading_state_desktop.png');
  await page.waitForTimeout(2600);
  await snap('trace', 'trace_settled_light_desktop.png');
  report.trace.desktop_light = await checkIssues();
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  await snap('trace', 'trace_cmdk_open_desktop.png');
  await page.keyboard.press('Escape');
  await visClick(/Export/i);
  await page.waitForTimeout(300);
  await snap('trace', 'trace_export_open_desktop.png');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await snap('trace', 'trace_default_light_tablet.png');
  report.trace.tablet = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('trace', 'trace_default_dark_tablet.png');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(300);
  await snap('trace', 'trace_default_dark_mobile.png');
  report.trace.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // === STUDIO 5: HUDDLE (tablet, loading, cluster/decide tabs, dot-vote, frames list, dark mobile) ===
  report.huddle = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/workshop', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(200);
  await snap('huddle', 'huddle_loading_state_desktop.png');
  await page.waitForTimeout(2000);
  if (await visClick(/^Frames/i)) {
    await page.waitForTimeout(350);
    await snap('huddle', 'huddle_frames_open_desktop.png');
    report.huddle.framesOpen = await page.evaluate(() => document.body.innerText.slice(0, 600));
  }
  await visClick(/^Cluster$/i);
  await page.waitForTimeout(300);
  await snap('huddle', 'huddle_cluster_tab_desktop.png');
  await visClick(/^Decide$/i);
  await page.waitForTimeout(300);
  await snap('huddle', 'huddle_decide_tab_desktop.png');
  await visClick(/Dot-Vote/i);
  await page.waitForTimeout(300);
  await snap('huddle', 'huddle_dotvote_open_desktop.png');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await snap('huddle', 'huddle_default_light_tablet.png');
  report.huddle.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('huddle', 'huddle_default_dark_mobile.png');
  report.huddle.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  // === STUDIO 6: PLAN (tablet, Kanban, Dependencies, Table, Prioritize, Insights, Triage, mobile dark) ===
  report.plan = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/plan', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  for (const [rx, fname] of [[/^Kanban$/i, 'plan_kanban_light_desktop.png'], [/^Dependencies$/i, 'plan_dependencies_light_desktop.png'], [/^Table$/i, 'plan_table_light_desktop.png'], [/^Prioritize$/i, 'plan_prioritize_light_desktop.png'], [/^Insights$/i, 'plan_insights_light_desktop.png']]) {
    if (await visClick(rx)) {
      await page.waitForTimeout(350);
      await snap('plan', fname);
    }
  }
  await visClick(/^Roadmap$/i);
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await snap('plan', 'plan_default_light_tablet.png');
  report.plan.tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(300);
  await snap('plan', 'plan_default_dark_mobile.png');
  report.plan.mobile_dark = await checkIssues();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  return report;
}
