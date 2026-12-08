import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  ALLOWED_LOCAL_ORIGINS,
  attachOfflineNetworkGuard,
  getDiagramSection,
  getEditorSummary,
  getMonacoTextbox,
  getPlaybackControls,
  getResultStatus,
  getRulesSection,
  getStackSection,
  getTraceSection,
  loadExample,
  openDpdaPanel,
  openInspectors,
  openStudio,
  validateSequence,
} from './helpers.ts';

type MonacoWindow = typeof window & {
  MonacoEnvironment?: {
    getWorker?: (workerId: string, label: string) => Worker;
  };
};

type StackAnimationProbeResult = {
  readonly styleMutations: readonly string[];
  readonly minOpacity: number;
  readonly sawTransform: boolean;
  readonly currentTopStyle: string | null;
  readonly currentPopBadgeStyle: string | null;
};

type StackProbeHandle = {
  readonly stop: () => StackAnimationProbeResult;
};

type StackProbeWindow = typeof window & {
  __txguardStackProbe?: StackProbeHandle;
};

async function pressTabUntilFocused(
  page: Page,
  target: Locator,
  options: {
    readonly direction?: 'forward' | 'backward';
    readonly maxTabs?: number;
  } = {},
): Promise<void> {
  const key = options.direction === 'backward' ? 'Shift+Tab' : 'Tab';
  const maxTabs = options.maxTabs ?? 25;

  for (let step = 0; step < maxTabs; step += 1) {
    await page.keyboard.press(key);
    const isMatch = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (isMatch) {
      await expect(target).toBeFocused();
      return;
    }
  }

  const activeSummary = await page.evaluate(() => {
    const active = document.activeElement;
    if (!active) {
      return 'null';
    }
    const label =
      active.getAttribute('aria-label') ??
      active.textContent?.trim().slice(0, 40) ??
      '';
    return `${active.tagName.toLowerCase()}#${active.id} (${label})`;
  });
  throw new Error(
    `Target was not focused after ${maxTabs} ${key} presses; last active element: ${activeSummary}`,
  );
}

async function startStackAnimationProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as StackProbeWindow;
    win.__txguardStackProbe?.stop();

    const heading = Array.from(document.querySelectorAll('h2')).find(
      (element) => element.textContent?.trim() === 'Frame stack',
    );
    const section = heading?.closest('section');
    if (!section) {
      throw new Error('Frame stack section not found for animation probe.');
    }

    const styleMutations: string[] = [];
    let minOpacity = 1;
    let sawTransform = false;
    let rafId = 0;
    let running = true;

    const inspectTargets = () => {
      const targets = section.querySelectorAll(
        '[data-stack-top="true"], [data-stack-pop-badge="true"]',
      );
      for (const element of targets) {
        const inlineStyle = element.getAttribute('style');
        if (inlineStyle && inlineStyle.trim().length > 0) {
          styleMutations.push(inlineStyle);
        }
        const computed = getComputedStyle(element);
        const opacityValue = Number.parseFloat(computed.opacity);
        if (Number.isFinite(opacityValue)) {
          minOpacity = Math.min(minOpacity, opacityValue);
        }
        if (computed.transform !== 'none') {
          sawTransform = true;
        }
      }
    };

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.type === 'attributes' &&
          mutation.target instanceof Element
        ) {
          const inlineStyle = mutation.target.getAttribute('style');
          if (
            inlineStyle &&
            inlineStyle.trim().length > 0 &&
            (mutation.target.matches('[data-stack-top="true"]') ||
              mutation.target.matches('[data-stack-pop-badge="true"]'))
          ) {
            styleMutations.push(inlineStyle);
          }
        }
      }
      inspectTargets();
    });

    observer.observe(section, {
      attributes: true,
      attributeFilter: ['style'],
      childList: true,
      subtree: true,
    });

    const tick = () => {
      if (!running) {
        return;
      }
      inspectTargets();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    win.__txguardStackProbe = {
      stop: (): StackAnimationProbeResult => {
        running = false;
        window.cancelAnimationFrame(rafId);
        observer.disconnect();
        inspectTargets();
        const topEl = section.querySelector('[data-stack-top="true"]');
        const popEl = section.querySelector('[data-stack-pop-badge="true"]');
        const topStyle = topEl?.getAttribute('style')?.trim() || null;
        const popStyle = popEl?.getAttribute('style')?.trim() || null;
        return {
          styleMutations,
          minOpacity,
          sawTransform,
          currentTopStyle: topStyle,
          currentPopBadgeStyle: popStyle,
        };
      },
    };
  });
}

async function stopStackAnimationProbe(
  page: Page,
): Promise<StackAnimationProbeResult> {
  return page.evaluate(() => {
    const win = window as StackProbeWindow;
    const handle = win.__txguardStackProbe;
    if (!handle) {
      throw new Error('Stack animation probe was not started.');
    }
    delete win.__txguardStackProbe;
    return handle.stop();
  });
}

test.describe('Offline execution, keyboard accessibility, reduced motion, and layout (T11b)', () => {
  test('bundles Monaco workers locally with zero external requests and visible line highlights', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);

    await expect(
      page.locator('[data-testid="monaco-editor-container"] .monaco-editor'),
    ).toBeVisible();
    await expect(
      page.locator('textarea[aria-label="Transaction sequence editor"]'),
    ).toHaveCount(0);

    // Require a real EditorWorker RPC handshake ($initialize -> $ping -> 'pong') so an empty worker fails.
    const workerResult = await page.evaluate(
      () =>
        new Promise<{
          readonly ok: boolean;
          readonly reply: string | null;
          readonly error: string | null;
        }>((resolve) => {
          const win = window as MonacoWindow;
          const factory = win.MonacoEnvironment?.getWorker;
          if (typeof factory !== 'function') {
            resolve({
              ok: false,
              reply: null,
              error: 'MonacoEnvironment.getWorker missing',
            });
            return;
          }
          const worker = factory('txguard-check', 'txguard');
          let settled = false;
          const finish = (result: {
            readonly ok: boolean;
            readonly reply: string | null;
            readonly error: string | null;
          }) => {
            if (settled) {
              return;
            }
            settled = true;
            window.clearTimeout(timer);
            worker.terminate();
            resolve(result);
          };

          const timer = window.setTimeout(() => {
            finish({
              ok: false,
              reply: null,
              error: 'Timed out waiting for Monaco worker pong',
            });
          }, 5000);

          worker.addEventListener('error', (event) => {
            finish({
              ok: false,
              reply: null,
              error: event.message || 'Worker load error',
            });
          });

          worker.addEventListener('message', (event: MessageEvent<unknown>) => {
            const data = event.data;
            if (typeof data !== 'object' || data === null) {
              return;
            }
            const msg = data as {
              readonly type?: unknown;
              readonly seq?: unknown;
              readonly res?: unknown;
              readonly err?: unknown;
            };
            if (msg.type !== 1) {
              return;
            }
            if (msg.seq === '1') {
              if (msg.err !== undefined) {
                finish({
                  ok: false,
                  reply: null,
                  error: `Initialize error: ${String(msg.err)}`,
                });
                return;
              }
              worker.postMessage({
                vsWorker: 1,
                req: '2',
                channel: 'default',
                method: '$ping',
                args: [],
                type: 0,
              });
              return;
            }
            if (msg.seq === '2') {
              finish({
                ok: msg.err === undefined && msg.res === 'pong',
                reply: typeof msg.res === 'string' ? msg.res : null,
                error: msg.err !== undefined ? String(msg.err) : null,
              });
            }
          });

          // First message wakes Monaco's editor.worker.js bootstrap; second initializes RPC.
          worker.postMessage('wake');
          worker.postMessage({
            vsWorker: 1,
            req: '1',
            channel: 'default',
            method: '$initialize',
            args: [1],
            type: 0,
          });
        }),
    );
    expect(workerResult).toEqual({ ok: true, reply: 'pong', error: null });

    const localEditorWorkers = audit.spawnedWorkers.filter((workerUrl) => {
      try {
        const parsed = new URL(workerUrl);
        return (
          ALLOWED_LOCAL_ORIGINS.has(parsed.origin) &&
          /^\/assets\/editor\.worker-[A-Za-z0-9_-]+\.js$/.test(parsed.pathname)
        );
      } catch {
        return false;
      }
    });
    expect(localEditorWorkers.length).toBeGreaterThan(0);
    for (const workerUrl of localEditorWorkers) {
      expect(audit.localAssetRequests).toContain(workerUrl);
    }

    for (const url of audit.localAssetRequests) {
      expect(ALLOWED_LOCAL_ORIGINS.has(new URL(url).origin)).toBe(true);
    }

    // Verify BUG-001 fix: active playback and rejection Monaco decorations use non-transparent colors.
    await loadExample(page, 'G08');
    await validateSequence(page);
    await openDpdaPanel(page);
    await getPlaybackControls(page)
      .getByRole('button', { name: 'Next statement' })
      .click();
    const activeDecoration = page.locator(
      '.monaco-editor .txguard-line-active',
    );
    await expect(activeDecoration).toHaveCount(1);
    const activeBg = await activeDecoration.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(activeBg).not.toBe('rgba(0, 0, 0, 0)');

    await loadExample(page, 'G12');
    await validateSequence(page);
    const rejectedDecoration = page.locator(
      '.monaco-editor .txguard-line-rejected',
    );
    await expect(rejectedDecoration).toHaveCount(1);
    const rejectedBg = await rejectedDecoration.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(rejectedBg).not.toBe('rgba(0, 0, 0, 0)');

    const diagramSvg = getDiagramSection(page).locator('svg[role="img"]');
    await expect(diagramSvg).toBeVisible();
    await expect(diagramSvg.locator('title')).toContainText('TxGuard');
    await expect(diagramSvg.locator('desc')).toContainText('qreject');
    await expect(diagramSvg.locator('g[data-rule="R14"]')).toBeVisible();
    await expect(getRulesSection(page).locator('tbody tr')).toHaveCount(15);

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('supports keyboard-only navigation via Tab and Shift+Tab, Monaco Tab escape, and outside-Monaco summary', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await openStudio(page);

    // Tab reaches Skip to workspace link and moves focus to #main-workspace.
    await pressTabUntilFocused(
      page,
      page.getByRole('link', { name: 'Skip to workspace' }),
      { maxTabs: 1 },
    );
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-workspace')).toBeFocused();

    // Tab enters Example sequence select, verify keyboard selection, then Tab to Load example.
    const select = page.getByLabel('Example sequence');
    await pressTabUntilFocused(page, select, { maxTabs: 5 });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(select).toHaveValue('G08');

    const loadButton = page.getByRole('button', { name: 'Load example' });
    await pressTabUntilFocused(page, loadButton, { maxTabs: 1 });
    await page.keyboard.press('Enter');
    await expect(page.locator('#examples-section')).toHaveAttribute(
      'data-loaded-example',
      'G08',
    );

    // Tab reaches Validate button, then Monaco editor textbox.
    await pressTabUntilFocused(
      page,
      page.getByRole('button', { name: /^Validate$/ }),
      { maxTabs: 1 },
    );
    const monacoInput = getMonacoTextbox(page);
    await pressTabUntilFocused(page, monacoInput, { maxTabs: 2 });

    // Validate from Monaco with Ctrl/Cmd+Enter, then press Tab once to escape Monaco (tabFocusMode).
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(getResultStatus(page)).toContainText('ACCEPTED · CLOSED');

    await page.keyboard.press('Tab');
    const escapedMonaco = await page.evaluate(() => {
      const active = document.activeElement;
      return active !== null && active.closest('.monaco-editor') === null;
    });
    expect(escapedMonaco).toBe(true);

    // Open optional DPDA and Trace inspectors via keyboard before stepping.
    const inspectDpdaButton = page.getByRole('button', {
      name: 'Inspect in DPDA',
    });
    const isInspectFocused = await inspectDpdaButton.evaluate(
      (element) => element === document.activeElement,
    );
    if (!isInspectFocused) {
      await pressTabUntilFocused(page, inspectDpdaButton, { maxTabs: 3 });
    }
    await page.keyboard.press('Enter');
    await expect(getDiagramSection(page)).toBeVisible();

    const openTraceButton = page.getByRole('button', { name: 'Open Trace' });
    await pressTabUntilFocused(page, openTraceButton, { maxTabs: 3 });
    await page.keyboard.press('Enter');
    await expect(getTraceSection(page)).toBeVisible();

    // Reach Next transition via Tab (Reset and Previous are disabled at Frame 0).
    const playback = getPlaybackControls(page);
    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });
    await pressTabUntilFocused(page, nextTransition, { maxTabs: 10 });
    await expect(nextTransition).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(getEditorSummary(page)).toContainText(
      'Active playback line: 1.',
    );

    // Walk backward with Shift+Tab to verify Previous and Reset are in the Tab order.
    await pressTabUntilFocused(
      page,
      playback.getByRole('button', { name: 'Previous' }),
      { direction: 'backward', maxTabs: 1 },
    );
    await pressTabUntilFocused(
      page,
      playback.getByRole('button', { name: 'Reset' }),
      { direction: 'backward', maxTabs: 1 },
    );

    // Continue forward with Tab across PlaybackControls, TransitionTrace rows, and FormalRules rows.
    await pressTabUntilFocused(
      page,
      playback.getByRole('button', { name: 'Next statement' }),
      { maxTabs: 4 },
    );
    await pressTabUntilFocused(
      page,
      playback.getByRole('button', { name: 'Play' }),
      { maxTabs: 2 },
    );
    await pressTabUntilFocused(
      page,
      playback.getByRole('slider', { name: 'Seek frame' }),
      { maxTabs: 2 },
    );

    const traceRow1 = getTraceSection(page)
      .getByRole('button', { name: /#1\b/ })
      .first();
    await pressTabUntilFocused(page, traceRow1, { maxTabs: 5 });

    const traceRow2 = getTraceSection(page)
      .getByRole('button', { name: /#2\b/ })
      .first();
    await pressTabUntilFocused(page, traceRow2, { maxTabs: 1 });
    await page.keyboard.press('Enter');
    await expect(getEditorSummary(page)).toContainText(
      'Active playback line: 2.',
    );

    const firstRuleRow = getRulesSection(page).locator('tr[data-rule="R1"]');
    await pressTabUntilFocused(page, firstRuleRow, { maxTabs: 20 });

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('bypasses GSAP animations under prefers-reduced-motion while normal motion animates', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);

    // Positive control: normal motion triggers measurable GSAP inline style animations mid-tween.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openStudio(page);
    await loadExample(page, 'G08');
    await validateSequence(page);
    await openDpdaPanel(page);

    await startStackAnimationProbe(page);
    await getPlaybackControls(page)
      .getByRole('button', { name: 'Next transition' })
      .click();
    await page.waitForTimeout(150);
    const normalMotionProbe = await stopStackAnimationProbe(page);
    expect(normalMotionProbe.styleMutations.length).toBeGreaterThan(0);
    expect(
      normalMotionProbe.minOpacity < 1 || normalMotionProbe.sawTransform,
    ).toBe(true);

    // Target check: prefers-reduced-motion bypasses GSAP animations during push and pop transitions.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStudio(page);

    const reducedMotionMatches = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    expect(reducedMotionMatches).toBe(true);

    await loadExample(page, 'G08');
    await validateSequence(page);
    await openDpdaPanel(page);

    const playback = getPlaybackControls(page);
    const stack = getStackSection(page);
    const feedback = stack.getByTestId('stack-feedback');
    const nextTransition = playback.getByRole('button', {
      name: 'Next transition',
    });

    await startStackAnimationProbe(page);
    await nextTransition.click();
    await expect(feedback).toContainText('Pushed B onto the stack (R1).');
    await page.waitForTimeout(150);
    const pushProbe = await stopStackAnimationProbe(page);
    expect(pushProbe.styleMutations).toEqual([]);
    expect(pushProbe.minOpacity).toBe(1);
    expect(pushProbe.sawTransform).toBe(false);
    expect(pushProbe.currentTopStyle).toBeNull();

    // Advance to Frame 4 (R6), then probe Frame 5 (R9 pop).
    await nextTransition.click();
    await nextTransition.click();
    await nextTransition.click();

    await startStackAnimationProbe(page);
    await nextTransition.click();
    await expect(feedback).toContainText('Popped S(b) from the stack (R9).');
    await page.waitForTimeout(150);
    const popR9Probe = await stopStackAnimationProbe(page);
    expect(popR9Probe.styleMutations).toEqual([]);
    expect(popR9Probe.minOpacity).toBe(1);
    expect(popR9Probe.sawTransform).toBe(false);
    expect(popR9Probe.currentTopStyle).toBeNull();
    expect(popR9Probe.currentPopBadgeStyle).toBeNull();

    await nextTransition.click();
    await expect(feedback).toContainText(
      'Retained target S(a) at the top (R8).',
    );

    await nextTransition.click();
    await startStackAnimationProbe(page);
    await nextTransition.click();
    await expect(feedback).toContainText('Popped S(a) from the stack (R10).');
    await page.waitForTimeout(150);
    const popR10Probe = await stopStackAnimationProbe(page);
    expect(popR10Probe.styleMutations).toEqual([]);
    expect(popR10Probe.minOpacity).toBe(1);
    expect(popR10Probe.sawTransform).toBe(false);

    await startStackAnimationProbe(page);
    await nextTransition.click();
    await expect(feedback).toContainText('Popped B from the stack (R3).');
    await page.waitForTimeout(150);
    const popR3Probe = await stopStackAnimationProbe(page);
    expect(popR3Probe.styleMutations).toEqual([]);
    expect(popR3Probe.minOpacity).toBe(1);
    expect(popR3Probe.sawTransform).toBe(false);

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('remains usable without page-level horizontal overflow on a 390x844 mobile viewport', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await openStudio(page);

    await loadExample(page, 'G08');
    await validateSequence(page);
    await openInspectors(page);
    await getPlaybackControls(page)
      .getByRole('button', { name: 'Next statement' })
      .click();
    await expect(getPlaybackControls(page)).toContainText('Frame 1 / 9');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await expect(getDiagramSection(page)).toBeVisible();
    await expect(getStackSection(page)).toBeVisible();
    await expect(getTraceSection(page)).toBeVisible();
    await expect(getRulesSection(page)).toBeVisible();

    const diagramSection = getDiagramSection(page);
    const diagram = diagramSection.getByRole('region', {
      name: 'DPDA state transition diagram',
    });
    const firstRule = diagram.locator('g[data-rule="R1"]');
    await diagram.scrollIntoViewIfNeeded();
    await expect(firstRule).toBeInViewport({ ratio: 0.98 });

    await diagramSection
      .getByRole('button', { name: 'Expand diagram' })
      .click();
    const restore = diagramSection.getByRole('button', {
      name: 'Restore diagram',
    });
    await expect(restore).toHaveAttribute('aria-expanded', 'true');
    await expect(getPlaybackControls(page)).toBeInViewport({ ratio: 0.98 });
    await expect(getPlaybackControls(page)).toContainText('Frame 1 / 9');

    const svg = diagram.getByRole('img');
    await page.evaluate(() => document.fonts.ready);
    const nodeTextClearance = await svg
      .locator('[data-state-node]')
      .evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const ring = node.querySelector<SVGCircleElement>(
            'circle:last-of-type',
          );
          if (ring === null) {
            throw new Error('Expected a circle around each state label');
          }
          const { cx, cy, r } = ring;
          const innerRadius =
            r.baseVal.value - Number(ring.getAttribute('stroke-width')) / 2;
          return Array.from(node.querySelectorAll('text'), (label) => {
            const box = label.getBBox();
            const dx = Math.max(
              Math.abs(box.x - cx.baseVal.value),
              Math.abs(box.x + box.width - cx.baseVal.value),
            );
            const dy = Math.max(
              Math.abs(box.y - cy.baseVal.value),
              Math.abs(box.y + box.height - cy.baseVal.value),
            );
            return innerRadius - Math.hypot(dx, dy);
          });
        }),
      );
    expect(nodeTextClearance).toHaveLength(8);
    expect(Math.min(...nodeTextClearance)).toBeGreaterThanOrEqual(6);

    const initialWidth = (await svg.boundingBox())?.width ?? 0;
    await diagramSection.getByRole('button', { name: 'Zoom in' }).click();
    await expect
      .poll(async () => (await svg.boundingBox())?.width ?? 0)
      .toBeGreaterThan(initialWidth);
    await diagram.focus();
    await diagram.press('ArrowRight');
    await expect
      .poll(() => diagram.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);

    await diagramSection
      .getByRole('button', { name: 'Fit', exact: true })
      .click();
    await expect
      .poll(() =>
        diagram.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        ),
      )
      .toBeLessThanOrEqual(1);
    await expect(diagram.locator('g[data-rule="R14"]')).toBeInViewport();

    await restore.click();
    await expect(
      diagramSection.getByRole('button', { name: 'Expand diagram' }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(getPlaybackControls(page)).toContainText('Frame 1 / 9');

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });

  test('expands DPDA diagram to full grid width on desktop with Trace off or on', async ({
    page,
  }) => {
    const audit = await attachOfflineNetworkGuard(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openStudio(page);

    await openDpdaPanel(page);
    const grid = page.getByTestId('studio-grid');
    const dpdaPanel = page.locator('#studio-dpda-panel');
    const traceToggle = page.getByRole('button', { name: /^Trace/ });

    const beforeExpand = await dpdaPanel.boundingBox();
    const gridBox = await grid.boundingBox();
    expect(beforeExpand).not.toBeNull();
    expect(gridBox).not.toBeNull();
    expect(beforeExpand!.width).toBeLessThan(gridBox!.width - 100);

    await page.getByRole('button', { name: 'Expand diagram' }).click();
    const expandedWithoutTrace = await dpdaPanel.boundingBox();
    expect(expandedWithoutTrace!.width).toBeGreaterThanOrEqual(
      gridBox!.width - 2,
    );

    await page.getByRole('button', { name: 'Restore diagram' }).click();
    await traceToggle.click();
    await expect(getTraceSection(page)).toBeVisible();

    await page.getByRole('button', { name: 'Expand diagram' }).click();
    await expect(traceToggle).toHaveAttribute('aria-pressed', 'false');
    const expandedWithTrace = await dpdaPanel.boundingBox();
    expect(expandedWithTrace!.width).toBeGreaterThanOrEqual(gridBox!.width - 2);

    // One click on Trace exits expanded mode and restores Trace visibly.
    await traceToggle.click();
    await expect(grid).toHaveAttribute('data-diagram-expanded', 'false');
    await expect(traceToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(getTraceSection(page)).toBeVisible();

    expect(audit.blockedExternalRequests).toEqual([]);
    expect(audit.pageErrors).toEqual([]);
    expect(audit.consoleErrors).toEqual([]);
  });
});
