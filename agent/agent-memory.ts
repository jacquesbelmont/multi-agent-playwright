/**
 * Agent Memory System
 *
 * Maintains a persistent knowledge base of:
 * - Tests discovered and executed
 * - Bugs detected
 * - Success/failure patterns
 * - Coverage metrics
 *
 * This enables the agent to learn from previous runs and improve test coverage.
 */

import * as fs from 'fs';
import * as path from 'path';

export interface TestDiscovery {
  id: string; // SC-API-001, SC-UI-002, etc.
  title: string;
  description: string;
  testType: 'api' | 'ui' | 'integration';
  targetApp: 'restful-booker' | 'automation-testing';
  scenario: string;
  expectedBehavior: string;
  steps: string[];
  discoveredAt: string;
  status: 'draft' | 'implemented' | 'passing' | 'failing' | 'flaky';
  source: 'agent-exploration' | 'manual';
  bugFound?: string;
  confidence: number; // 0-100
  lastRun?: string;
  resultCount: number; // how many times this test was run
}

export interface BugFinding {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  targetApp: string;
  stepsToReproduce: string[];
  discoveredAt: string;
  resolvedAt?: string;
  status: 'open' | 'resolved' | 'wont-fix';
  relatedScenarios: string[]; // IDs of test discoveries
}

export interface AgentMemory {
  lastRunDate: string;
  totalStepsExecuted: number;
  testDiscoveries: TestDiscovery[];
  bugFindings: BugFinding[];
  coverageMetrics: {
    apiEndpointsCovered: string[];
    uiPagesCovered: string[];
    flowsCovered: string[];
  };
  learningPattern: {
    successRate: number;
    averageStepsToDiscover: number;
    mostCommonBugType: string | null;
  };
}

export class Memory {
  private dataPath: string;
  private memory: AgentMemory;

  constructor(projectRoot: string = process.cwd()) {
    this.dataPath = path.join(projectRoot, 'agent', '.memory.json');
    this.memory = this.loadOrInit();
  }

  private loadOrInit(): AgentMemory {
    if (fs.existsSync(this.dataPath)) {
      const data = fs.readFileSync(this.dataPath, 'utf-8');
      return JSON.parse(data);
    }

    return {
      lastRunDate: new Date().toISOString(),
      totalStepsExecuted: 0,
      testDiscoveries: [],
      bugFindings: [],
      coverageMetrics: {
        apiEndpointsCovered: [],
        uiPagesCovered: [],
        flowsCovered: [],
      },
      learningPattern: {
        successRate: 0,
        averageStepsToDiscover: 0,
        mostCommonBugType: null,
      },
    };
  }

  /**
   * Record a new test discovery
   */
  recordDiscovery(discovery: Omit<TestDiscovery, 'discoveredAt'>): string {
    const id = this.generateScenarioId(discovery.testType);
    const fullDiscovery: TestDiscovery = {
      ...discovery,
      id,
      discoveredAt: new Date().toISOString(),
      resultCount: 0,
    };

    this.memory.testDiscoveries.push(fullDiscovery);
    this.save();
    return id;
  }

  /**
   * Record a bug finding
   */
  recordBug(bug: Omit<BugFinding, 'id' | 'discoveredAt'>): string {
    const id = this.generateBugId();
    const fullBug: BugFinding = {
      ...bug,
      id,
      discoveredAt: new Date().toISOString(),
    };

    this.memory.bugFindings.push(fullBug);
    this.save();
    return id;
  }

  /**
   * Get all discoveries for a specific app
   */
  getDiscoveriesFor(app: 'restful-booker' | 'automation-testing'): TestDiscovery[] {
    return this.memory.testDiscoveries.filter((d) => d.targetApp === app);
  }

  /**
   * Get gaps in API endpoint coverage
   */
  getUncoveredApiEndpoints(): string[] {
    const expected = [
      'GET /booking',
      'GET /booking/:id',
      'POST /booking',
      'PUT /booking/:id',
      'PATCH /booking/:id',
      'DELETE /booking/:id',
      'POST /auth',
      'GET /ping',
    ];
    return expected.filter((e) => !this.memory.coverageMetrics.apiEndpointsCovered.includes(e));
  }

  /**
   * Get UI pages that haven't been tested
   */
  getUncoveredUiPages(): string[] {
    const expected = ['/', '/rooms', '/contact', '/admin'];
    return expected.filter((p) => !this.memory.coverageMetrics.uiPagesCovered.includes(p));
  }

  /**
   * Mark an endpoint as covered
   */
  markApiEndpointCovered(endpoint: string): void {
    if (!this.memory.coverageMetrics.apiEndpointsCovered.includes(endpoint)) {
      this.memory.coverageMetrics.apiEndpointsCovered.push(endpoint);
      this.save();
    }
  }

  /**
   * Mark a UI page as covered
   */
  markUiPageCovered(page: string): void {
    if (!this.memory.coverageMetrics.uiPagesCovered.includes(page)) {
      this.memory.coverageMetrics.uiPagesCovered.push(page);
      this.save();
    }
  }

  /**
   * Update test result after execution
   */
  updateTestResult(
    discoveryId: string,
    status: TestDiscovery['status'],
    errorMessage?: string
  ): void {
    const discovery = this.memory.testDiscoveries.find((d) => d.id === discoveryId);
    if (!discovery) return;

    discovery.status = status;
    discovery.resultCount++;
    discovery.lastRun = new Date().toISOString();

    if (errorMessage && status === 'failing') {
      discovery.bugFound = errorMessage;
    }

    this.save();
  }

  /**
   * Update learning metrics
   */
  updateMetrics(
    stepsRun: number,
    successCount: number,
    mostCommonBugType?: string
  ): void {
    this.memory.totalStepsExecuted += stepsRun;
    this.memory.learningPattern.successRate = successCount / stepsRun;
    this.memory.learningPattern.averageStepsToDiscover =
      this.memory.totalStepsExecuted / this.memory.testDiscoveries.length || 0;

    if (mostCommonBugType) {
      this.memory.learningPattern.mostCommonBugType = mostCommonBugType;
    }

    this.memory.lastRunDate = new Date().toISOString();
    this.save();
  }

  /**
   * Generate a unique scenario ID
   */
  private generateScenarioId(type: 'api' | 'ui' | 'integration'): string {
    const prefix = type === 'api' ? 'SC-API' : type === 'ui' ? 'SC-UI' : 'SC-INT';
    const count = this.memory.testDiscoveries.filter((d) => d.id.startsWith(prefix)).length + 1;
    return `${prefix}-${count.toString().padStart(3, '0')}`;
  }

  /**
   * Generate a unique bug ID
   */
  private generateBugId(): string {
    const prefix = 'BUG';
    const count = this.memory.bugFindings.length + 1;
    return `${prefix}-${count.toString().padStart(3, '0')}`;
  }

  /**
   * Get discovery summary for agent context
   */
  getSummaryForAgent(): string {
    const apiGaps = this.getUncoveredApiEndpoints();
    const uiGaps = this.getUncoveredUiPages();
    const discoveryCount = this.memory.testDiscoveries.length;
    const bugCount = this.memory.bugFindings.filter((b) => b.status === 'open').length;

    return `
📊 AGENT MEMORY STATUS:
- Total discoveries: ${discoveryCount}
- Open bugs: ${bugCount}
- Success rate: ${(this.memory.learningPattern.successRate * 100).toFixed(1)}%
- API gaps to explore: ${apiGaps.length > 0 ? apiGaps.join(', ') : 'None'}
- UI gaps to explore: ${uiGaps.length > 0 ? uiGaps.join(', ') : 'None'}
`;
  }

  /**
   * Save memory to disk
   */
  private save(): void {
    fs.mkdirSync(path.dirname(this.dataPath), { recursive: true });
    fs.writeFileSync(this.dataPath, JSON.stringify(this.memory, null, 2), 'utf-8');
  }

  /**
   * Get full memory object
   */
  getMemory(): AgentMemory {
    return this.memory;
  }

  /**
   * Clear all memory (useful for fresh runs)
   */
  reset(): void {
    this.memory = {
      lastRunDate: new Date().toISOString(),
      totalStepsExecuted: 0,
      testDiscoveries: [],
      bugFindings: [],
      coverageMetrics: {
        apiEndpointsCovered: [],
        uiPagesCovered: [],
        flowsCovered: [],
      },
      learningPattern: {
        successRate: 0,
        averageStepsToDiscover: 0,
        mostCommonBugType: null,
      },
    };
    this.save();
  }
}
