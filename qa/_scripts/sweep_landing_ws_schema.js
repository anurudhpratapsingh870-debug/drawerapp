async (page) => {
  const report = {};
  const snap = async (studio, file) => {
    await page.screenshot({ path: `qa/${studio}/screenshots/${file}` });
  };
  const checkIssues = async () => page.evaluate(() => {
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea')].filter(e => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const clippedRight = controls.filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24));
    const smallTargets = controls.filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 && r.height < 44; }).length;
    const disabledCount = controls.filter(e => e.disabled || e.getAttribute('aria-disabled') === 'true').length;
    return {
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      clippedRight: clippedRight.slice(0, 12),
      clippedCount: clippedRight.length,
      smallTargets,
      totalControls: controls.length,
      disabledCount,
    };
  });

  // === STUDIO 1: landing (missing states: tablet, focus, hover, dark product pages, /architect mobile) ===
  report.landing = {};
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  await snap('landing', 'landing_home_default_tablet.png');
  report.landing.home_tablet = await checkIssues();

  // Focus state on primary CTA
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await snap('landing', 'landing_nav_focus_desktop.png');

  // Hover state on Products menu
  const prodBtn = page.locator('button').filter({ hasText: /Products/i }).first();
  if (await prodBtn.count()) {
    await prodBtn.hover();
    await page.waitForTimeout(250);
    await snap('landing', 'landing_products_hover_desktop.png');
    await prodBtn.click();
    await page.waitForTimeout(250);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    report.landing.productsMenuStillOpenAfterEsc = await page.locator('a[href="/architect"]').count() > 1;
    await snap('landing', 'landing_products_after-esc_desktop.png');
  }

  // /pricing tablet & mobile + dark mode
  await page.goto('http://localhost:3000/pricing', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(250);
  await snap('landing', 'landing_pricing_dark_desktop.png');
  report.landing.pricing_dark = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(250);
  await snap('landing', 'landing_pricing_dark_mobile.png');
  report.landing.pricing_mobile = await checkIssues();

  // /roadmap mobile & tablet
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('http://localhost:3000/roadmap', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await snap('landing', 'landing_roadmap_default_tablet.png');
  report.landing.roadmap_tablet = await checkIssues();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(250);
  await snap('landing', 'landing_roadmap_default_mobile.png');
  report.landing.roadmap_mobile = await checkIssues();

  // /architect tablet & mobile (re-confirm hamburger clip + dark mode)
  await page.goto('http://localhost:3000/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await snap('landing', 'landing_architect_default_mobile.png');
  report.landing.architect_mobile = await checkIssues();
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(250);
  await snap('landing', 'landing_architect_default_tablet.png');
  report.landing.architect_tablet = await checkIssues();

  // /sketch dark desktop (10 axe contrast issues!)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/sketch', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.waitForTimeout(250);
  await snap('landing', 'landing_sketch_dark_desktop.png');
  report.landing.sketch_dark = await checkIssues();

  // === STUDIO 2: workspace (loading, hover, focus, long-text search, Cmd+K palette, New Board validation error, Starred empty, Shared empty, Backups, Dark modals) ===
  report.workspace = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => { document.documentElement.classList.remove('dark'); localStorage.setItem('velum_theme_mode', 'light'); });
  await page.goto('http://localhost:3000/workspace', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(150);
  await snap('workspace', 'ws_loading_state_desktop.png');
  await page.waitForTimeout(1400);

  // Cmd+K palette
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(350);
  await snap('workspace', 'ws_cmdk_open_desktop.png');
  await page.keyboard.type('zzzz-no-match-qa');
  await page.waitForTimeout(250);
  await snap('workspace', 'ws_cmdk_empty_desktop.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // Long text & special chars in workspace search
  const searchInput = page.locator('input[type="search"], input[placeholder*="Search"]').first();
  if (await searchInput.count()) {
    await searchInput.click();
    await searchInput.fill('A'.repeat(120) + ' <img src=x onerror=alert(1)>');
    await page.waitForTimeout(300);
    await snap('workspace', 'ws_search_long-text_desktop.png');
    report.workspace.search_long = await checkIssues();
    await searchInput.fill('');
  }

  // Hover on first board card
  const boardCard = page.locator('button, div').filter({ hasText: /Open/ }).first();
  if (await boardCard.count()) {
    await boardCard.hover().catch(() => {});
    await page.waitForTimeout(200);
    await snap('workspace', 'ws_card_hover_desktop.png');
  }

  // Open New Board modal + empty title validation attempt
  const newBoardBtn = page.locator('button').filter({ hasText: /New Board/i }).first();
  if (await newBoardBtn.count()) {
    await newBoardBtn.click();
    await page.waitForTimeout(300);
    await snap('workspace', 'ws_new-board_open_desktop.png');
    const titleInput = page.locator('input[placeholder*="title" i], input[placeholder*="name" i], input[type="text"]').last();
    if (await titleInput.count()) {
      await titleInput.fill('Extremely Long Board Title To Test Card Wrapping And Modal Input Overflow Inside Calque Studio Workspace 2026 Q4 Edition');
      await page.waitForTimeout(200);
      await snap('workspace', 'ws_new-board_long-text_desktop.png');
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }

  // Sidebar empty sections: Starred, Shared & Links, Archive, Backups
  for (const [label, fname] of [['Starred', 'ws_starred_empty_desktop.png'], ['Shared', 'ws_shared_empty_desktop.png'], ['Archive', 'ws_archive_empty_desktop.png'], ['Backups', 'ws_backups_default_desktop.png']]) {
    const btn = page.locator('button, a').filter({ hasText: new RegExp(label, 'i') }).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(350);
      await snap('workspace', fname);
      report.workspace[label.toLowerCase()] = await checkIssues();
    }
  }

  // Dark mode on Templates + Team & Plan
  const tplBtn = page.locator('button, a').filter({ hasText: /Templates/i }).first();
  if (await tplBtn.count()) {
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await tplBtn.click();
    await page.waitForTimeout(400);
    await snap('workspace', 'ws_templates_dark_desktop.png');
  }

  // Workspace mobile Cmd+K / menu state
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('http://localhost:3000/workspace', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const sectionsBtn = page.locator('button').filter({ hasText: /Sections/i }).first();
  if (await sectionsBtn.count() && await sectionsBtn.isVisible().catch(() => false)) {
    await sectionsBtn.click();
    await page.waitForTimeout(300);
    await snap('workspace', 'ws_drawer_open_mobile.png');
  }

  // === STUDIO 3: schema (Doc mode, Models, Cmd+K, / Insert, Share, Shortcuts, AI Drawer, Dark Canvas, Dark Modals) ===
  report.schema = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/app/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(150);
  await snap('schema', 'schema_loading_state_desktop.png');
  await page.waitForTimeout(2000);

  // Dark Canvas
  await page.evaluate(() => { document.documentElement.classList.add('dark'); localStorage.setItem('velum_theme_mode', 'dark'); });
  await page.waitForTimeout(400);
  await snap('schema', 'schema_canvas_dark_desktop.png');
  report.schema.canvas_dark = await checkIssues();
  await page.evaluate(() => { document.documentElement.classList.remove('dark'); localStorage.setItem('velum_theme_mode', 'light'); });
  await page.waitForTimeout(250);

  // Doc view
  const docBtn = page.locator('button').filter({ hasText: /^Doc$/ }).first();
  if (await docBtn.count()) {
    await docBtn.click();
    await page.waitForTimeout(400);
    await snap('schema', 'schema_doc_default_desktop.png');
    await page.locator('button').filter({ hasText: /^Canvas$/ }).first().click().catch(() => {});
    await page.waitForTimeout(300);
  }

  // Models view + search empty state
  const modelsBtn = page.locator('button').filter({ hasText: /^Models$/ }).first();
  if (await modelsBtn.count()) {
    await modelsBtn.click();
    await page.waitForTimeout(400);
    await snap('schema', 'schema_models_default_desktop.png');
    const mSearch = page.locator('input[placeholder*="Search" i]').first();
    if (await mSearch.count()) {
      await mSearch.fill('no-such-table-qa-999');
      await page.waitForTimeout(250);
      await snap('schema', 'schema_models_empty_desktop.png');
      await mSearch.fill('');
    }
    await page.locator('button').filter({ hasText: /^Maps$/ }).first().click().catch(() => {});
    await page.waitForTimeout(300);
  }

  // Cmd+K palette
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(350);
  await snap('schema', 'schema_cmdk_open_desktop.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // Share modal + Escape test
  const shareBtn = page.locator('button').filter({ hasText: /^Share$/ }).first();
  if (await shareBtn.count()) {
    await shareBtn.click();
    await page.waitForTimeout(350);
    await snap('schema', 'schema_share_modal_desktop.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    report.schema.shareStillOpenAfterEsc = await page.locator('[role="dialog"]').count();
    const closeBtn = page.locator('[role="dialog"] button[aria-label*="close" i], [role="dialog"] button:has-text("Close"), button[aria-label="Close"]').first();
    if (report.schema.shareStillOpenAfterEsc && await closeBtn.count()) await closeBtn.click().catch(() => {});
  }

  // Code / DSL panel
  const codeBtn = page.locator('button').filter({ hasText: /^Code$/ }).first();
  if (await codeBtn.count()) {
    await codeBtn.click();
    await page.waitForTimeout(400);
    await snap('schema', 'schema_code_drawer_desktop.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }

  // / Insert menu
  const insertBtn = page.locator('button').filter({ hasText: /\/ Insert/i }).first();
  if (await insertBtn.count()) {
    await insertBtn.click();
    await page.waitForTimeout(300);
    await snap('schema', 'schema_insert_menu_desktop.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }

  // Shortcuts modal (? key)
  await page.keyboard.press('Shift+/');
  await page.waitForTimeout(350);
  await snap('schema', 'schema_shortcuts_modal_desktop.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  report.schema.shortcutsStillOpenAfterEsc = await page.locator('[role="dialog"]').count();

  // Tablet Split view
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('http://localhost:3000/app/architect', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  const splitTab = page.locator('button').filter({ hasText: /^Split$/ }).first();
  if (await splitTab.count()) await splitTab.click().catch(() => {});
  await page.waitForTimeout(400);
  await snap('schema', 'schema_split_default_tablet.png');
  report.schema.split_tablet = await checkIssues();

  return report;
}
