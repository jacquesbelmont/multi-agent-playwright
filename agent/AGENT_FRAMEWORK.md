# 🤖 Enhanced Agent-Driven Testing Framework

## Overview

This is an **intelligent, autonomous testing framework** that combines:

✅ **Agent-Driven Testing** - Claude AI automatically explores the application
✅ **Persistent Learning** - Remembers bugs, patterns, and discoveries across sessions
✅ **Auto-Spec Generation** - Converts discoveries into Playwright spec files
✅ **Real-Time Dashboard** - Monitor agent progress and coverage metrics
✅ **Multi-Layer Testing** - API, UI, and integration coverage

---

## Quick Start

### Run the Enhanced Agent (UI Testing)

```bash
npm run agent:enhanced:ui
```

This will:
1. Launch Claude-powered autonomous testing
2. Explore the Shady Meadows B&B website
3. Discover new test scenarios
4. Record bugs and findings
5. Generate a comprehensive report

### View Dashboard

```bash
# Real-time metrics (updates every 5 seconds)
npm run agent:dashboard:watch

# Generate metrics report
npm run agent:dashboard:report
```

### Reset Agent Memory (Fresh Start)

```bash
npm run agent:enhanced:reset
```

---

## How It Works

### 1. **Agent Exploration Phase**

The enhanced agent:
- Takes screenshots of the current application state
- Sends screenshots to Claude with context about previous discoveries
- Claude decides the next action (click, fill, navigate, etc.)
- Executes actions and captures the results
- Records new test scenarios discovered
- Identifies and catalogs bugs

### 2. **Memory System**

The agent maintains a persistent knowledge base:

```
agent/.memory.json
├── testDiscoveries[]     # Scenarios discovered during exploration
├── bugFindings[]         # Bugs found and their status
├── coverageMetrics{}     # Which API endpoints/UI pages have been tested
└── learningPattern{}     # Success rates, discovery speed, bug patterns
```

**Key benefit:** Each run learns from previous runs, filling gaps in coverage.

### 3. **Discovery-to-Spec Conversion**

When the agent discovers a valuable test scenario, it records it with:
- Description of the test
- Steps to reproduce
- Expected behavior
- Confidence score (0-100%)

These are automatically converted to Playwright spec templates in:
```
tests/generated/api/   # Auto-generated API specs
tests/generated/ui/    # Auto-generated UI specs
```

Template specs are marked as `test.skip()` until you implement them.

### 4. **Coverage Tracking**

The dashboard shows real-time coverage:

```
📍 COVERAGE
  API:     [████████░░░░░░░░░░░░] 40%
  UI:      [██████████░░░░░░░░░░] 50%
  Overall: [████████░░░░░░░░░░░░] 45%
```

The agent prioritizes filling gaps:
- Uncovered API endpoints
- Untested UI pages
- Edge cases in established flows

---

## File Structure

```
agent/
├── test-agent.ts              # Original basic agent (reference)
├── enhanced-agent.ts          # NEW: Intelligent learning agent
├── agent-memory.ts            # NEW: Persistent memory system
├── discovery-converter.ts      # NEW: Converts findings to specs
├── dashboard.ts               # NEW: Real-time metrics display
├── .memory.json              # Agent's persistent knowledge base
├── .metrics.json             # Historical metrics
├── enhanced-report.md        # Agent execution report
├── screenshots/              # Captured screenshots from each step
└── metrics-report.md         # Detailed metrics report
```

---

## Commands Reference

### Agent Commands

| Command | Effect |
|---------|--------|
| `npm run agent:enhanced` | Run full agent (API + UI) |
| `npm run agent:enhanced:ui` | Run agent on UI only |
| `npm run agent:enhanced -- --app api` | Run agent on API only |
| `npm run agent:enhanced:reset` | Clear memory, start fresh |

### Dashboard Commands

| Command | Effect |
|---------|--------|
| `npm run agent:dashboard` | Show current metrics snapshot |
| `npm run agent:dashboard:watch` | Live dashboard (updates every 5s) |
| `npm run agent:dashboard:report` | Generate detailed metrics report |

### Integration with Test Suite

```bash
# Run standard Playwright tests
npm run test

# Run agent, then run standard tests
npm run agent:enhanced && npm run test
```

---

## Memory Structure (`.memory.json`)

```json
{
  "lastRunDate": "2025-02-23T10:30:00Z",
  "totalStepsExecuted": 145,
  "testDiscoveries": [
    {
      "id": "SC-UI-001",
      "title": "Homepage loads correctly",
      "description": "Verify hotel branding and room cards display on homepage",
      "testType": "ui",
      "targetApp": "automation-testing",
      "status": "passing",
      "confidence": 92,
      "discoveredAt": "2025-02-23T09:15:00Z"
    }
  ],
  "bugFindings": [
    {
      "id": "BUG-001",
      "title": "Form validation missing",
      "severity": "high",
      "status": "open",
      "discoveredAt": "2025-02-23T09:20:00Z"
    }
  ],
  "coverageMetrics": {
    "apiEndpointsCovered": ["GET /booking", "POST /booking", ...],
    "uiPagesCovered": ["/", "/rooms", "/contact"],
    "flowsCovered": ["book-room", "contact-support"]
  },
  "learningPattern": {
    "successRate": 0.87,
    "averageStepsToDiscover": 12,
    "mostCommonBugType": "validation-missing"
  }
}
```

---

## How Claude Makes Decisions

The agent's system prompt guides it to:

1. **Explorer Mode** - Systematically explore uncovered areas
2. **Regression Mode** - Verify previously-found bugs still exist
3. **Edge Case Mode** - Test error conditions and boundaries
4. **Discovery Mode** - Identify novel test scenarios

Each action includes:
- **confidence** (0-100%): How sure Claude is about this test
- **description**: Why this test matters
- **action**: What to do (click, fill, assert, etc.)

---

## Example: Single Agent Run

```bash
$ npm run agent:enhanced:ui

🤖 ENHANCED AGENT-DRIVEN TESTING STARTING
   Model: claude-opus-4-5-20251101
   Max steps: 30
   Memory enabled: YES

🌐 Navigated to: https://automationintesting.online

──────────────────────────────────────────────────
   Step 1/30
   Action: assert_visible
   Reason: Verify main hotel branding is displayed on homepage
   Confidence: 95%
   ✅ Success

──────────────────────────────────────────────────
   Step 2/30
   Action: click
   Reason: Click on first room card to explore reservation flow
   Confidence: 88%
   ✅ Success

📌 Discovery recorded: "Room reservation flow requires guest details form"

───────...

✅ Agent completed exploration.

📄 Report: agent/enhanced-report.md
```

---

## Next Steps After Running Agent

### 1. Review the Report

```bash
cat agent/enhanced-report.md
```

Look for:
- 🐛 Bugs discovered
- 📌 New test scenarios
- 📊 Memory insights

### 2. Implement Discovered Tests

Generated specs are in `tests/generated/`. You can:
- Implement them to create permanent regression tests
- Reference them when writing handcrafted tests

### 3. Track Progress

```bash
npm run agent:dashboard:report
```

Shows detailed metrics like:
- Discovery rate (tests per step)
- Bug severity distribution
- Success rate trends

### 4. Iterate

Run the agent again with fresh memory:
```bash
npm run agent:enhanced:reset && npm run agent:enhanced:ui
```

---

## Integration with Playwright MCP

When using Playwright MCP in Claude Code:

1. The agent uses Claude's vision to analyze screenshots
2. Claude generates Playwright locators based on visual inspection
3. Locators are validated in real-time during agent execution
4. Failed locators are reported back to Claude for refinement

This creates a **feedback loop** that improves accuracy across runs.

---

## Troubleshooting

### "ANTHROPIC_API_KEY not set"

```bash
export ANTHROPIC_API_KEY="sk-..."
npm run agent:enhanced
```

### "Memory file not found"

The memory file is created automatically on first run. If you want to reset:

```bash
npm run agent:enhanced:reset
```

### Agent gets stuck on same action

This means the action selector might be wrong. Check:
1. Did the page change unexpectedly?
2. Is Claude retrying due to element not found?
3. Check `agent/screenshots/` to see what Claude saw

---

## Configuration

Edit `enhanced-agent.ts` to change:

```typescript
const MAX_STEPS = 30;           // Max exploration steps per run
const TARGET_URL = '...';       // Application URL
const TARGET_API = '...';       // API base URL
```

---

## Performance Tips

- **First run will be slower** because agent explores from scratch
- **Subsequent runs are faster** because agent learns gaps to fill
- **Use `--reset`** if you want to clear learned patterns and explore everything again
- **Dashboard watch mode** helps visualize progress in real-time

---

## Reports Generated

After each run, check:

1. **enhanced-report.md** - Full execution timeline
2. **metrics-report.md** - Detailed analytics (with `--report` flag)
3. **.memory.json** - Persistent knowledge base
4. **screenshots/** - All captured states

---

## What Makes This Different

| Feature | Basic Agent | Enhanced Agent |
|---------|------------|-----------------|
| Memory | ❌ No | ✅ Persistent across runs |
| Learning | ❌ No | ✅ Learns from patterns |
| Coverage Tracking | ❌ No | ✅ API + UI gaps tracked |
| Spec Generation | ❌ No | ✅ Auto-generates templates |
| Dashboard | ❌ No | ✅ Real-time metrics |
| Feedback Loop | ❌ One-shot | ✅ Iterative refinement |

---

## Next Level: Multi-Agent Orchestration

The project also includes `iniciar/` which provides:
- **orquestrador.ts** - Coordinates pipelines
- **inspetor_llama.ts** - Audits results with local Llama
- **operario_llama.ts** - Generates code with Llama

These can work together with the enhanced agent for maximum automation!

---

**Questions?** Check the main `README.md` or examine the source code in `agent/`.
