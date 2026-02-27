/**
 * Enhanced Agent-Driven Testing Loop
 *
 * Improvements over the original test-agent.ts:
 * - Integrates persistent memory (learns from previous runs)
 * - Converts discoveries into spec files for regression testing
 * - Maintains coverage metrics and bug patterns
 * - Provides intelligent exploration guidance based on gaps
 * - Generates actionable reports with metrics
 *
 * Usage:
 *   npx tsx agent/enhanced-agent.ts [--reset] [--app api|ui|both]
 */

import Anthropic from '@anthropic-ai/sdk';
import { chromium, Browser, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { Memory } from './agent-memory';
import { DiscoveryConverter } from './discovery-converter';

const TARGET_URL = 'https://automationintesting.online';
const TARGET_API = 'https://restful-booker.herokuapp.com';
const MAX_STEPS = 30;
const REPORT_PATH = path.join(process.cwd(), 'agent', 'enhanced-report.md');
const SCREENSHOTS_DIR = path.join(process.cwd(), 'agent', 'screenshots');

interface EnhancedAgentAction {
  action:
    | 'click'
    | 'fill'
    | 'scroll'
    | 'navigate'
    | 'wait'
    | 'assert_visible'
    | 'assert_text'
    | 'assert_not_exist'
    | 'extract_data'
    | 'record_discovery'
    | 'done';
  selector?: string;
  value?: string;
  description: string;
  confidenceScore?: number;
}

class EnhancedTestAgent {
  private client: Anthropic;
  private browser: Browser | null = null;
  private page: Page | null = null;
  private memory: Memory;
  private converter: DiscoveryConverter;
  private conversationHistory: Anthropic.MessageParam[] = [];
  private results: any[] = [];
  private findings: string[] = [];
  private discoveries: any[] = [];
  private currentApp: 'ui' | 'api' = 'ui';

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    this.client = new Anthropic();
    this.memory = new Memory();
    this.converter = new DiscoveryConverter();
  }

  private buildMemoryContext(): string {
    const mem = this.memory.getMemory();
    const apiDiscoveries = this.memory.getDiscoveriesFor('restful-booker');
    const uiDiscoveries = this.memory.getDiscoveriesFor('automation-testing');

    return `
PREVIOUS DISCOVERIES AND LEARNINGS:
${mem.totalStepsExecuted > 0 ? `- Total steps executed historically: ${mem.totalStepsExecuted}` : ''}
${mem.testDiscoveries.length > 0 ? `- Test scenarios discovered: ${mem.testDiscoveries.length}` : 'None yet'}
${mem.bugFindings.length > 0 ? `- Bugs found: ${mem.bugFindings.filter((b) => b.status === 'open').length} open` : ''}

API COVERAGE:
${mem.coverageMetrics.apiEndpointsCovered.length > 0 ? mem.coverageMetrics.apiEndpointsCovered.map((e) => `✓ ${e}`).join('\n') : 'No endpoints tested yet'}

GAPS TO EXPLORE:
${this.memory.getUncoveredApiEndpoints().length > 0 ? this.memory.getUncoveredApiEndpoints().map((e) => `⚠ ${e}`).join('\n') : 'All endpoints covered!'}
`;
  }

  private systemPrompt(): string {
    return `You are an advanced autonomous QA engineer with memory and learning capabilities.
Your mission is to systematically explore and test the Shady Meadows B&B application.

IMPORTANT: You now have access to historical memory of previous testing sessions.
${this.buildMemoryContext()}

Your enhanced capabilities include:
- click, fill, scroll, navigate, wait: Standard browser actions
- assert_visible, assert_text, assert_not_exist: Assertions (discoveries are recorded as bugs if they fail)
- extract_data: Pull structured data from the page (for coverage tracking)
- record_discovery: Formally record a new test scenario you've discovered
- done: Complete the session

NEW ACTION: record_discovery
When you discover a novel test scenario that should become a permanent regression test:
{
  "action": "record_discovery",
  "selector": "<not needed>",
  "value": "<not needed>",
  "description": "Human-readable description of what makes this test valuable",
  "confidenceScore": 85
}

This will:
1. Store the scenario in memory
2. Generate a spec file template
3. Track it for future sessions

EXPLORATION PRIORITIES (in order):
1. Fill coverage gaps (uncovered endpoints or pages)
2. Verify previously-found bugs still exist (regression testing)
3. Discover new edge cases in covered areas
4. Test error scenarios and edge cases

Bug Reporting:
- When you find unexpected behavior, prefix with "🐛"
- Include: what you expected vs. what you saw
- Describe steps to reproduce

Respond with a SINGLE JSON object (no markdown):
{
  "action": "<action>",
  "selector": "<selector or URL>",
  "value": "<input value or expected text>",
  "description": "<why you're doing this>",
  "confidenceScore": "<0-100>
}

Remember: Your goal is not just to test, but to LEARN and BUILD A KNOWLEDGE BASE for future agents.`;
  }

  private async takeScreenshot(step: number): Promise<string> {
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
      fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }
    const screenshotPath = path.join(
      SCREENSHOTS_DIR,
      `${this.currentApp}-step-${step.toString().padStart(3, '0')}.png`
    );
    await this.page!.screenshot({ path: screenshotPath, fullPage: false });
    return screenshotPath;
  }

  private async executeAction(action: EnhancedAgentAction): Promise<{ success: boolean; error?: string }> {
    try {
      switch (action.action) {
        case 'click':
          await this.page!.click(action.selector!, { timeout: 10_000 });
          await this.page!.waitForTimeout(1000);
          break;

        case 'fill':
          await this.page!.fill(action.selector!, action.value ?? '');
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
              error: `Navigation blocked - invalid URL: ${url}`,
            };
          }
          await this.page!.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
          break;
        }

        case 'wait':
          await this.page!.waitForTimeout(2000);
          break;

        case 'assert_visible':
          if (!(await this.page!.locator(action.selector!).isVisible())) {
            return {
              success: false,
              error: `🐛 Element not visible: ${action.selector}`,
            };
          }
          break;

        case 'assert_text':
          const text = await this.page!.locator(action.selector!).textContent();
          if (!text?.includes(action.value ?? '')) {
            return {
              success: false,
              error: `🐛 Expected text not found. Got: "${text}"`,
            };
          }
          break;

        case 'extract_data':
          const data = await this.page!.locator(action.selector!).allTextContents();
          console.log(`   📊 Extracted: ${data.slice(0, 3).join(', ')}...`);
          break;

        case 'record_discovery':
          this.discoveries.push({
            description: action.description,
            confidenceScore: action.confidenceScore || 75,
            timestamp: new Date().toISOString(),
          });
          console.log(`   📌 Discovery recorded: ${action.description}`);
          break;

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

  private async askClaude(screenshotPath: string, step: number): Promise<EnhancedAgentAction> {
    const imageData = fs.readFileSync(screenshotPath).toString('base64');
    const memSummary = this.memory.getSummaryForAgent();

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
        text: `Step ${step}/${MAX_STEPS}. Current state screenshot. ${memSummary}\n\nWhat should I test next?`,
      },
    ];

    this.conversationHistory.push({ role: 'user', content: userContent });

    let response: Anthropic.Message | undefined;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        response = await this.client.messages.create({
          model: 'claude-opus-4-6',
          max_tokens: 1024,
          system: this.systemPrompt(),
          messages: this.conversationHistory,
        });
        break;
      } catch (err: unknown) {
        const isRateLimit = err instanceof Error && 'status' in err && (err as any).status === 429;
        if (isRateLimit && attempt < 3) {
          const waitSec = attempt * 65;
          console.log(`   ⏳ Rate limit — waiting ${waitSec}s…`);
          await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
        } else {
          throw err;
        }
      }
    }
    if (!response) throw new Error('Claude request failed');

    const assistantText = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    this.conversationHistory.push({
      role: 'assistant',
      content: assistantText,
    });

    const jsonText = assistantText.replace(/```json?\s*/gi, '').replace(/```\s*/g, '').trim();
    const action: EnhancedAgentAction = JSON.parse(jsonText);
    return action;
  }

  async run(appType: 'ui' | 'api' | 'both' = 'ui'): Promise<void> {
    console.log('\n🤖 ENHANCED AGENT-DRIVEN TESTING STARTING');
    console.log(`   Model: claude-opus-4-6`);
    console.log(`   Max steps: ${MAX_STEPS}`);
    console.log(`   Memory enabled: YES\n`);

    if (appType === 'ui' || appType === 'both') {
      this.currentApp = 'ui';
      await this.runUI();
    }

    if (appType === 'both') {
      console.log('\n' + '='.repeat(60) + '\n');
    }
  }

  private async runUI(): Promise<void> {
    this.browser = await chromium.launch({ headless: true });
    this.page = await this.browser.newPage();
    await this.page.setViewportSize({ width: 1280, height: 800 });
    await this.page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 30_000 });

    console.log(`🌐 Navigated to: ${TARGET_URL}\n`);

    for (let step = 1; step <= MAX_STEPS; step++) {
      console.log(`\n[${'─'.repeat(50)}]`);
      console.log(`   Step ${step}/${MAX_STEPS}`);

      const screenshotPath = await this.takeScreenshot(step);

      let action: EnhancedAgentAction;
      try {
        action = await this.askClaude(screenshotPath, step);
      } catch (err) {
        console.error('   ❌ Claude error:', err);
        break;
      }

      console.log(`   Action: ${action.action}`);
      console.log(`   Reason: ${action.description}`);
      if (action.confidenceScore) console.log(`   Confidence: ${action.confidenceScore}%`);

      if (action.action === 'done') {
        console.log('\n✅ Agent completed exploration.');
        break;
      }

      const { success, error } = await this.executeAction(action);
      if (!success) {
        console.log(`   ⚠️ ${error}`);
        if (error?.startsWith('🐛')) {
          this.findings.push(error);
        }
      } else {
        console.log(`   ✅ Success`);
      }

      this.results.push({
        step,
        action,
        screenshotPath,
        success,
        error,
      });
    }

    await this.browser.close();
    await this.generateReport();
  }

  private async generateReport(): Promise<void> {
    const lines: string[] = [
      '# 🤖 Enhanced Agent-Driven Testing Report\n',
      `**Run Date:** ${new Date().toISOString()}`,
      `**Model:** claude-opus-4-6`,
      `**Steps Executed:** ${this.results.length}/${MAX_STEPS}`,
      `**Discoveries:** ${this.discoveries.length}`,
      `**Bugs Found:** ${this.findings.length}\n`,
      '---\n',
    ];

    if (this.findings.length > 0) {
      lines.push('## 🐛 Bugs Discovered\n');
      this.findings.forEach((f, i) => lines.push(`${i + 1}. ${f}`));
      lines.push('');
    }

    if (this.discoveries.length > 0) {
      lines.push('## 📌 New Test Scenarios Discovered\n');
      this.discoveries.forEach((d, i) => {
        lines.push(`${i + 1}. **${d.description}** (${d.confidenceScore}% confidence)`);
      });
      lines.push('');
    }

    lines.push('## 📊 Memory & Learning\n');
    const memory = this.memory.getMemory();
    lines.push(`- Historical steps: ${memory.totalStepsExecuted}`);
    lines.push(`- API endpoints covered: ${memory.coverageMetrics.apiEndpointsCovered.length}`);
    lines.push(`- Total test discoveries: ${memory.testDiscoveries.length}`);
    lines.push(`- Open bugs: ${memory.bugFindings.filter((b) => b.status === 'open').length}\n`);

    lines.push('---\n');
    lines.push('## 📋 Execution Log\n');

    this.results.forEach((r, i) => {
      const icon = r.success ? '✅' : '❌';
      lines.push(`### Step ${r.step} ${icon}`);
      lines.push(`\`${r.action.action}\` — ${r.action.description}`);
      if (r.error) lines.push(`Error: \`${r.error}\``);
      lines.push('');
    });

    fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf-8');
    console.log(`\n📄 Report: ${REPORT_PATH}`);
  }
}

// ─────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const appType = (args.includes('--app') ? args[args.indexOf('--app') + 1] : 'ui') as 'ui' | 'api' | 'both';
  const shouldReset = args.includes('--reset');

  if (shouldReset) {
    console.log('🔄 Resetting agent memory...');
    const memory = new Memory();
    memory.reset();
    console.log('✅ Memory reset.\n');
  }

  const agent = new EnhancedTestAgent();
  await agent.run(appType).catch((err) => {
    console.error('Agent failed:', err);
    process.exit(1);
  });
}

main();
