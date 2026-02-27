/**
 * Agent Progress Dashboard
 *
 * Real-time monitoring of agent-driven testing progress.
 * Displays:
 * - Current coverage metrics
 * - Bug trends
 * - Test discovery rate
 * - Learning patterns
 * - Memory utilization
 *
 * Usage:
 *   npx tsx agent/dashboard.ts [--watch]
 */

import * as fs from 'fs';
import * as path from 'path';
import { Memory } from './agent-memory';

interface DashboardMetrics {
  timestamp: string;
  totalTests: number;
  passingTests: number;
  failingTests: number;
  flaky: number;
  coverage: {
    api: number;
    ui: number;
    overall: number;
  };
  bugs: {
    total: number;
    open: number;
    resolved: number;
    critical: number;
  };
  discoveries: {
    rate: number; // tests per step
    apiDiscoveries: number;
    uiDiscoveries: number;
  };
  learningMetrics: {
    successRate: number;
    averageStepsPerDiscovery: number;
    mostCommonBugType: string | null;
  };
}

class AgentDashboard {
  private memory: Memory;
  private metricsPath: string;

  constructor() {
    this.memory = new Memory();
    this.metricsPath = path.join(process.cwd(), 'agent', '.metrics.json');
  }

  /**
   * Calculate current metrics
   */
  calculateMetrics(): DashboardMetrics {
    const mem = this.memory.getMemory();
    const totalTests = mem.testDiscoveries.length;
    const passingTests = mem.testDiscoveries.filter((t) => t.status === 'passing').length;
    const failingTests = mem.testDiscoveries.filter((t) => t.status === 'failing').length;
    const flaky = mem.testDiscoveries.filter((t) => t.status === 'flaky').length;

    const apiCovered = mem.coverageMetrics.apiEndpointsCovered.length;
    const apiTotal = 8; // Known endpoints
    const uiCovered = mem.coverageMetrics.uiPagesCovered.length;
    const uiTotal = 4; // Known pages

    return {
      timestamp: new Date().toISOString(),
      totalTests,
      passingTests,
      failingTests,
      flaky,
      coverage: {
        api: Math.round((apiCovered / apiTotal) * 100),
        ui: Math.round((uiCovered / uiTotal) * 100),
        overall: Math.round(((apiCovered + uiCovered) / (apiTotal + uiTotal)) * 100),
      },
      bugs: {
        total: mem.bugFindings.length,
        open: mem.bugFindings.filter((b) => b.status === 'open').length,
        resolved: mem.bugFindings.filter((b) => b.status === 'resolved').length,
        critical: mem.bugFindings.filter((b) => b.severity === 'critical').length,
      },
      discoveries: {
        rate: mem.totalStepsExecuted > 0 ? (totalTests / mem.totalStepsExecuted).toFixed(2) as any : 0,
        apiDiscoveries: mem.testDiscoveries.filter((t) => t.testType === 'api').length,
        uiDiscoveries: mem.testDiscoveries.filter((t) => t.testType === 'ui').length,
      },
      learningMetrics: {
        successRate: mem.learningPattern.successRate,
        averageStepsPerDiscovery: Math.round(mem.learningPattern.averageStepsToDiscover),
        mostCommonBugType: mem.learningPattern.mostCommonBugType,
      },
    };
  }

  /**
   * Render dashboard ASCII art
   */
  render(): string {
    const metrics = this.calculateMetrics();
    const mem = this.memory.getMemory();

    const lines: string[] = [];

    // Header
    lines.push('');
    lines.push(this.box('🤖 AGENT-DRIVEN TESTING DASHBOARD'));
    lines.push('');

    // Key metrics row
    lines.push(this.row('📊 OVERVIEW', [
      `Total Discovery: ${metrics.totalTests}`,
      `Passing: ${metrics.passingTests}`,
      `Failing: ${metrics.failingTests}`,
    ]));

    lines.push('');

    // Coverage section
    lines.push(this.renderCoverage(metrics));
    lines.push('');

    // Bugs section
    lines.push(this.renderBugs(metrics));
    lines.push('');

    // Learning patterns section
    lines.push(this.renderLearningPatterns(metrics));
    lines.push('');

    // Timeline section
    if (mem.testDiscoveries.length > 0) {
      lines.push(this.renderTimeline(mem.testDiscoveries.slice(-5)));
      lines.push('');
    }

    // Footer
    lines.push(this.box(`Last update: ${metrics.timestamp}`));
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Render coverage visualization
   */
  private renderCoverage(metrics: DashboardMetrics): string {
    const barWidth = 30;
    const apiBar = this.progressBar(metrics.coverage.api, barWidth);
    const uiBar = this.progressBar(metrics.coverage.ui, barWidth);
    const overallBar = this.progressBar(metrics.coverage.overall, barWidth);

    return `
📍 COVERAGE
  API:     [${apiBar}] ${metrics.coverage.api}%
  UI:      [${uiBar}] ${metrics.coverage.ui}%
  Overall: [${overallBar}] ${metrics.coverage.overall}%
`.trim();
  }

  /**
   * Render bug metrics
   */
  private renderBugs(metrics: DashboardMetrics): string {
    const criticalIcon = metrics.bugs.critical > 0 ? '🔴' : '🟢';

    return `
🐛 BUGS FOUND
  Total:    ${metrics.bugs.total}
  Open:     ${metrics.bugs.open}  ${criticalIcon}
  Resolved: ${metrics.bugs.resolved}
  Critical: ${metrics.bugs.critical}
`.trim();
  }

  /**
   * Render learning patterns
   */
  private renderLearningPatterns(metrics: DashboardMetrics): string {
    const successPct = (metrics.learningMetrics.successRate * 100).toFixed(1);

    return `
🧠 LEARNING PATTERNS
  API Discoveries:          ${metrics.discoveries.apiDiscoveries}
  UI Discoveries:           ${metrics.discoveries.uiDiscoveries}
  Discovery Rate:           ${metrics.discoveries.rate} tests/step
  Success Rate:             ${successPct}%
  Avg Steps per Discovery:  ${metrics.learningMetrics.averageStepsPerDiscovery}
  Most Common Bug Type:     ${metrics.learningMetrics.mostCommonBugType || 'N/A'}
`.trim();
  }

  /**
   * Render recent discoveries timeline
   */
  private renderTimeline(discoveries: any[]): string {
    const lines = ['📅 RECENT DISCOVERIES'];

    discoveries.forEach((d) => {
      const date = new Date(d.discoveredAt).toLocaleTimeString();
      const icon = this.getStatusIcon(d.status);
      lines.push(`  ${icon} [${date}] ${d.id}: ${d.description.substring(0, 50)}`);
    });

    return lines.join('\n');
  }

  /**
   * Generate detailed metrics report
   */
  generateReport(): string {
    const metrics = this.calculateMetrics();
    const mem = this.memory.getMemory();

    const lines: string[] = [
      '# 📊 Agent-Driven Testing Metrics Report\n',
      `Generated: ${metrics.timestamp}\n`,
      '## Summary\n',
      `- **Total Run Time:** ${mem.totalStepsExecuted} steps`,
      `- **Test Discoveries:** ${metrics.totalTests}`,
      `- **Bugs Found:** ${metrics.bugs.total}`,
      `- **Coverage:** ${metrics.coverage.overall}%\n`,
      '## Test Status Distribution\n',
      `- ✅ Passing: ${metrics.passingTests}`,
      `- ❌ Failing: ${metrics.failingTests}`,
      `- ⚠️ Flaky: ${metrics.flaky}\n`,
      '## Coverage by Layer\n',
      `### API Layer\n- Endpoints covered: ${mem.coverageMetrics.apiEndpointsCovered.length}`,
      mem.coverageMetrics.apiEndpointsCovered.map((e) => `  - ${e}`).join('\n'),
      `\n### UI Layer\n- Pages covered: ${mem.coverageMetrics.uiPagesCovered.length}`,
      mem.coverageMetrics.uiPagesCovered.map((p) => `  - ${p}`).join('\n'),
      '\n## Bug Severity Distribution\n',
      `- 🔴 Critical: ${metrics.bugs.critical}`,
      `- 🟠 High: ${mem.bugFindings.filter((b) => b.severity === 'high').length}`,
      `- 🟡 Medium: ${mem.bugFindings.filter((b) => b.severity === 'medium').length}`,
      `- 🟢 Low: ${mem.bugFindings.filter((b) => b.severity === 'low').length}\n`,
      '## Learning Analytics\n',
      `- **Discovery Rate:** ${metrics.discoveries.rate} tests per step`,
      `- **Success Rate:** ${(metrics.learningMetrics.successRate * 100).toFixed(1)}%`,
      `- **Avg Steps to Discover:** ${metrics.learningMetrics.averageStepsPerDiscovery}`,
    ];

    if (mem.testDiscoveries.length > 0) {
      lines.push('\n## Top Discoveries\n');
      const sorted = [...mem.testDiscoveries].sort((a, b) => b.confidence - a.confidence).slice(0, 10);
      sorted.forEach((d) => {
        lines.push(`- [${d.status}] ${d.id}: ${d.description}`);
        lines.push(`  Confidence: ${d.confidence}%`);
        lines.push(`  Type: ${d.testType}`);
      });
    }

    return lines.join('\n');
  }

  /**
   * Save metrics to history
   */
  saveMetrics(): void {
    const metrics = this.calculateMetrics();
    let history: DashboardMetrics[] = [];

    if (fs.existsSync(this.metricsPath)) {
      const data = fs.readFileSync(this.metricsPath, 'utf-8');
      history = JSON.parse(data);
    }

    history.push(metrics);

    // Keep last 100 metrics
    if (history.length > 100) {
      history = history.slice(-100);
    }

    fs.mkdirSync(path.dirname(this.metricsPath), { recursive: true });
    fs.writeFileSync(this.metricsPath, JSON.stringify(history, null, 2), 'utf-8');
  }

  // ─── Utility functions ───────────────────────────────────────

  private box(text: string): string {
    const width = text.length + 4;
    const border = '─'.repeat(width);
    return `┌${border}┐\n│  ${text}  │\n└${border}┘`;
  }

  private row(title: string, items: string[]): string {
    const content = `${title}  |  ${items.join('  |  ')}`;
    return content;
  }

  private progressBar(percent: number, width: number): string {
    const filled = Math.round((percent / 100) * width);
    const empty = width - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    return bar;
  }

  private getStatusIcon(status: string): string {
    const icons: { [key: string]: string } = {
      passing: '✅',
      failing: '❌',
      flaky: '⚠️',
      draft: '📝',
      implemented: '✨',
    };
    return icons[status] || '❓';
  }
}

// ─────────────────────────────────────────────────────────────────

async function main() {
  const dashboard = new AgentDashboard();
  const shouldWatch = process.argv.includes('--watch');
  const shouldReport = process.argv.includes('--report');

  if (shouldReport) {
    const report = dashboard.generateReport();
    console.log(report);
    const reportPath = path.join(process.cwd(), 'agent', 'metrics-report.md');
    fs.writeFileSync(reportPath, report, 'utf-8');
    console.log(`\n📄 Report saved to: ${reportPath}`);
  } else {
    console.log(dashboard.render());
  }

  dashboard.saveMetrics();

  if (shouldWatch) {
    console.log('\n👁️  Watching... (press Ctrl+C to exit)');
    setInterval(() => {
      console.clear();
      console.log(dashboard.render());
      dashboard.saveMetrics();
    }, 5000);
  }
}

main().catch(console.error);
