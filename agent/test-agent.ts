/**
 * Agent-Driven Testing Loop
 *
 * This script implements an autonomous QA agent powered by Claude.
 * The agent:
 *   1. Launches a Playwright browser and navigates to the target app
 *   2. Takes a screenshot of the current state
 *   3. Sends the screenshot to Claude (claude-sonnet-4-6) with a system prompt
 *      that instructs it to act as a QA engineer
 *   4. Claude responds with a JSON action: { action, selector?, value?, description }
 *   5. The agent executes the action in the browser
 *   6. Loops until Claude says "done" or max steps is reached
 *   7. Writes a Markdown report to agent-report.md
 *
 * Usage:
 *   npx tsx agent/test-agent.ts
 *
 * Requirements:
 *   ANTHROPIC_API_KEY environment variable must be set.
 *
 * Stretch goal note (from challenge README):
 *   "Build an LLM agent that can autonomously explore and test the UI.
 *    This bridges directly to what you'll do at Voidr."
 */

import Anthropic from '@anthropic-ai/sdk';
import { chromium, Browser, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

// ─── Configuration ────────────────────────────────────────────────────────────

const TARGET_URL = 'https://automationintesting.online';
const MAX_STEPS = 20;
const REPORT_PATH = path.join(process.cwd(), 'agent-report.md');
const SCREENSHOTS_DIR = path.join(process.cwd(), 'agent-screenshots');

// ─── Types ────────────────────────────────────────────────────────────────────

interface AgentAction {
  action:
    | 'click'
    | 'fill'
    | 'scroll'
    | 'navigate'
    | 'wait'
    | 'assert_visible'
    | 'assert_text'
    | 'done';
  selector?: string;
  value?: string;
  description: string;
}

interface StepResult {
  step: number;
  action: AgentAction;
  screenshotPath: string;
  success: boolean;
  error?: string;
  timestamp: string;
}

// ─── Agent ───────────────────────────────────────────────────────────────────

class TestAgent {
  private client: Anthropic;
  private browser: Browser | null = null;
  private page: Page | null = null;
  private conversationHistory: Anthropic.MessageParam[] = [];
  private results: StepResult[] = [];
  private findings: string[] = [];

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    this.client = new Anthropic();
  }

  // ── System prompt ──────────────────────────────────────────────────────────

  private systemPrompt(): string {
    return `You are an autonomous QA engineer testing the Shady Meadows B&B website.
Your goal is to systematically explore the application, identify bugs, and verify core functionality.

You will be given screenshots of the current browser state. Based on what you see, decide the next action to take.

Respond with a SINGLE JSON object (no markdown, no code blocks) in this exact format:
{
  "action": "<one of: click | fill | scroll | navigate | wait | assert_visible | assert_text | done>",
  "selector": "<CSS selector or text — required for click, fill, assert_visible, assert_text>",
  "value": "<text to type (fill) or expected text (assert_text) — required for those actions>",
  "description": "<brief human-readable description of what you are doing and why>"
}

Actions:
- click: click an element matching the selector
- fill: type a value into an input matching the selector
- scroll: scroll down the page (no selector needed)
- navigate: go to a URL (use selector field for the URL)
- wait: wait 2 seconds for dynamic content (no selector needed)
- assert_visible: assert an element is visible — report a bug if it's not
- assert_text: assert an element contains expected text (selector + value)
- done: stop the test loop and generate the report

IMPORTANT — Navigation rules:
- The target application is ALWAYS at: ${TARGET_URL}
- To return to the homepage at any point, use: { "action": "navigate", "selector": "${TARGET_URL}" }
- NEVER attempt localhost, 127.0.0.1, or any other host — the application only runs at the URL above.
- Avoid using :contains() in CSS selectors — it is not supported by Playwright. Use attribute selectors, class names, or nth-child instead.
- When assert_visible resolves to multiple elements, use a more specific selector (e.g. add :first-child, .first-of-type, or filter by a parent class).

Bug reporting rules:
- Whenever you observe a bug, unexpected behaviour, missing element, or UI issue, start your description with "BUG:" followed by a clear description.
- Examples: "BUG: Form fields not visible but validation fires on submit", "BUG: Page title missing hotel branding".

Test objectives (complete as many as possible in ${MAX_STEPS} steps):
1. Verify the homepage loads with the hotel branding
2. Check that room cards are displayed with "Book now" links
3. Navigate to a room reservation page and verify the calendar loads
4. Attempt to open the guest details form (click "Reserve Now")
5. Try submitting the guest form with empty fields — verify validation errors appear
6. Verify the contact form is present and fields are accessible
7. Try submitting the contact form with a short subject — verify a validation error
8. Note any UI bugs, missing elements, or unexpected behaviour

When you have completed all objectives or reached the end of useful exploration, respond with action "done".`;
  }

  // ── Screenshot ─────────────────────────────────────────────────────────────

  private async takeScreenshot(step: number): Promise<string> {
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
      fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }
    const screenshotPath = path.join(SCREENSHOTS_DIR, `step-${step.toString().padStart(3, '0')}.png`);
    await this.page!.screenshot({ path: screenshotPath, fullPage: false });
    return screenshotPath;
  }

  // ── Execute action ─────────────────────────────────────────────────────────

  private async executeAction(action: AgentAction): Promise<{ success: boolean; error?: string }> {
    try {
      switch (action.action) {
        case 'click':
          await this.page!.click(action.selector!, { timeout: 10_000 });
          await this.page!.waitForTimeout(1000); // brief settle
          break;

        case 'fill':
          await this.page!.fill(action.selector!, action.value ?? '', { timeout: 10_000 });
          break;

        case 'scroll':
          await this.page!.evaluate(() => window.scrollBy(0, 600));
          await this.page!.waitForTimeout(500);
          break;

        case 'navigate': {
          const url = action.selector!;
          if (/localhost|127\.0\.0\.1/i.test(url)) {
            return {
              success: false,
              error: `Navigation to "${url}" is blocked. The application is always at ${TARGET_URL}. Use that URL instead.`,
            };
          }
          await this.page!.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
          break;
        }

        case 'wait':
          await this.page!.waitForTimeout(2000);
          break;

        case 'assert_visible': {
          const el = this.page!.locator(action.selector!);
          const visible = await el.isVisible();
          if (!visible) {
            const finding = `BUG: Expected element "${action.selector}" to be visible but it was not.`;
            this.findings.push(finding);
            return { success: false, error: finding };
          }
          break;
        }

        case 'assert_text': {
          const el = this.page!.locator(action.selector!);
          const text = await el.textContent();
          if (!text?.includes(action.value ?? '')) {
            const finding = `BUG: Expected "${action.selector}" to contain "${action.value}" but got: "${text}"`;
            this.findings.push(finding);
            return { success: false, error: finding };
          }
          break;
        }

        case 'done':
          return { success: true };

        default:
          return { success: false, error: `Unknown action: ${action.action}` };
      }
      return { success: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      return { success: false, error };
    }
  }

  // ── Claude decision ────────────────────────────────────────────────────────

  private async askClaude(screenshotPath: string, lastError?: string): Promise<AgentAction> {
    const imageData = fs.readFileSync(screenshotPath).toString('base64');

    const userContent: Anthropic.MessageParam['content'] = [
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/png',
          data: imageData,
        },
      },
      {
        type: 'text',
        text: lastError
          ? `The previous action failed with error: "${lastError}". Look at the current state of the page in the screenshot and decide what to do next.`
          : 'This is the current state of the browser. What should I do next to complete the testing objectives?',
      },
    ];

    this.conversationHistory.push({ role: 'user', content: userContent });

    let response: Anthropic.Message | undefined;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        response = await this.client.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 1024,
          system: this.systemPrompt(),
          messages: this.conversationHistory,
          stream: false,
        });
        break;
      } catch (err: unknown) {
        const isRateLimit =
          err instanceof Error &&
          'status' in err &&
          (err as { status: number }).status === 429;
        if (isRateLimit && attempt < 3) {
          const waitSec = attempt * 65;
          console.log(`   ⏳ Rate limit hit — waiting ${waitSec}s before retry (attempt ${attempt}/3)…`);
          await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
        } else {
          throw err;
        }
      }
    }
    if (!response) throw new Error('Failed to get response from Claude after retries');

    const assistantText = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    // Add assistant response to history (text only — no image echoing)
    this.conversationHistory.push({
      role: 'assistant',
      content: assistantText,
    });

    // Parse JSON — strip any accidental markdown fences
    const jsonText = assistantText.replace(/```json?\s*/gi, '').replace(/```\s*/g, '').trim();
    const action: AgentAction = JSON.parse(jsonText);
    return action;
  }

  // ── Main loop ─────────────────────────────────────────────────────────────

  async run(): Promise<void> {
    console.log('🤖 Agent-Driven Test starting…');
    console.log(`   Target: ${TARGET_URL}`);
    console.log(`   Max steps: ${MAX_STEPS}`);
    console.log(`   Model: claude-sonnet-4-6\n`);

    this.browser = await chromium.launch({ headless: true });
    this.page = await this.browser.newPage();
    await this.page.setViewportSize({ width: 1280, height: 800 });

    // Navigate to the target
    await this.page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 30_000 });

    for (let step = 1; step <= MAX_STEPS; step++) {
      console.log(`\n── Step ${step} ──────────────────────────────────────`);

      const screenshotPath = await this.takeScreenshot(step);
      console.log(`   Screenshot: ${path.basename(screenshotPath)}`);

      const lastResult = this.results[this.results.length - 1];
      const lastError = lastResult?.success === false ? lastResult.error : undefined;

      let action: AgentAction;
      try {
        action = await this.askClaude(screenshotPath, lastError);
      } catch (err) {
        console.error('   Claude API error:', err);
        break;
      }

      console.log(`   Action: ${action.action}${action.selector ? ` → ${action.selector}` : ''}`);
      console.log(`   Reason: ${action.description}`);

      // Extract bugs narrated by the agent in the description field
      const BUG_PATTERN = /\b(BUG[:\s]|bug found|bug confirmed|bug note|unexpected|missing element|not visible|hidden form|overlap|incorrect|broken|validation.*not|no.*form|form.*missing)\b/i;
      if (BUG_PATTERN.test(action.description)) {
        const entry = `[Step ${step}] ${action.description.trim()}`;
        if (!this.findings.includes(entry)) {
          this.findings.push(entry);
        }
      }

      if (action.action === 'done') {
        console.log('\n✅ Agent decided it is done.');
        break;
      }

      const { success, error } = await this.executeAction(action);
      console.log(`   Result: ${success ? '✅ OK' : `❌ ${error}`}`);

      this.results.push({
        step,
        action,
        screenshotPath,
        success,
        error,
        timestamp: new Date().toISOString(),
      });
    }

    await this.browser.close();
    await this.writeReport();
    console.log(`\n📄 Report written to: ${REPORT_PATH}`);
  }

  // ── Report ────────────────────────────────────────────────────────────────

  private async writeReport(): Promise<void> {
    const passed = this.results.filter((r) => r.success).length;
    const failed = this.results.filter((r) => !r.success).length;
    const now = new Date().toISOString();

    const lines: string[] = [
      '# Agent-Driven Test Report',
      '',
      `**Date:** ${now}  `,
      `**Target:** ${TARGET_URL}  `,
      `**Model:** claude-sonnet-4-6  `,
      `**Total steps:** ${this.results.length}  `,
      `**Passed:** ${passed}  `,
      `**Failed:** ${failed}  `,
      '',
      '---',
      '',
      '## Findings',
      '',
    ];

    // Collect assertion failures not already captured via description scanning
    const assertionFailures = this.results
      .filter((r) => !r.success && r.error && r.error.startsWith('BUG:'))
      .map((r) => `[Step ${r.step} - Assertion] ${r.error!}`);

    const allFindings = [
      ...this.findings,
      ...assertionFailures.filter((f) => !this.findings.includes(f)),
    ];

    if (allFindings.length === 0) {
      lines.push('No bugs or unexpected behaviours detected.');
    } else {
      allFindings.forEach((f, i) => lines.push(`${i + 1}. ${f}`));
    }

    lines.push('', '---', '', '## Step-by-Step Execution', '');

    this.results.forEach((r) => {
      const icon = r.success ? '✅' : '❌';
      lines.push(`### Step ${r.step} ${icon}`);
      lines.push('');
      lines.push(`**Action:** \`${r.action.action}\`  `);
      if (r.action.selector) lines.push(`**Selector:** \`${r.action.selector}\`  `);
      if (r.action.value) lines.push(`**Value:** \`${r.action.value}\`  `);
      lines.push(`**Description:** ${r.action.description}  `);
      if (r.error) lines.push(`**Error:** ${r.error}  `);
      lines.push(`**Screenshot:** \`${path.basename(r.screenshotPath)}\`  `);
      lines.push('');
    });

    fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf-8');
  }
}

// ─── Entry point ──────────────────────────────────────────────────────────────

new TestAgent()
  .run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Agent failed:', err);
    process.exit(1);
  });
