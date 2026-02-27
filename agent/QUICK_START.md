# 🚀 Quick Start Guide - Enhanced Agent-Driven Testing

## 📋 Pre-flight Checklist

- [ ] `ANTHROPIC_API_KEY` environment variable is set
  ```bash
  export ANTHROPIC_API_KEY="sk-..."
  ```

- [ ] Dependencies installed
  ```bash
  npm install
  ```

- [ ] You're in the project directory
  ```bash
  pwd  # Should show: /Users/jacques/ai-test-engineer-do-zero
  ```

---

## 🎯 Start Here: 3-Step Quick Start

### Step 1: Run the Enhanced Agent (2-3 minutes)

```bash
npm run agent:enhanced:ui
```

**What it does:**
- Launches Claude-powered autonomous testing
- Explores the Shady Meadows B&B website
- Takes screenshots, makes assertions
- Records discoveries and bugs
- Generates a report

**Output:**
- `agent/enhanced-report.md` — Full test execution log
- `agent/.memory.json` — Persistence file (auto-created)
- `agent/screenshots/ui-step-*.png` — Visual timeline

---

### Step 2: Check Dashboard (Real-Time)

In another terminal while agent is running:

```bash
npm run agent:dashboard:watch
```

**Shows:**
- Live coverage percentages
- Bug count by severity
- Discovery rate
- Learning metrics

Press `Ctrl+C` to stop watching.

---

### Step 3: Review Results

After agent completes:

```bash
# View full report
cat agent/enhanced-report.md

# View metrics summary
npm run agent:dashboard:report

# Check discovered test specs
ls tests/generated/
```

---

## 📊 Understand the Metrics

### Coverage

```
📍 COVERAGE
  API:     [████████░░░░░░░░░░░░] 40%
  UI:      [██████████░░░░░░░░░░] 50%
  Overall: [████████░░░░░░░░░░░░] 45%
```

- **API:** Endpoints tested (GET /booking, POST /booking, etc.)
- **UI:** Pages tested (/, /rooms, /contact)
- **Overall:** Combined coverage

### Bugs Found

```
🐛 BUGS FOUND
  Total:    4
  Open:     2         🔴
  Resolved: 2
  Critical: 1
```

- **Critical:** Blocks core functionality
- **High:** Important features affected
- **Medium:** Minor but observable issues
- **Low:** Edge cases or cosmetic

### Learning Patterns

```
🧠 LEARNING PATTERNS
  Discovery Rate:      0.08 tests/step
  Success Rate:        87.5%
  Avg Steps/Discovery: 12
```

- **Discovery Rate:** How many tests per exploration step
- **Success Rate:** % of actions that succeeded
- **Steps/Discovery:** How many steps before finding a new scenario

---

## 🔄 Advanced Usage

### Run Agent on API Only

```bash
npm run agent:enhanced -- --app api
```

Focuses on Restful Booker API endpoints.

### Start Fresh (Reset Memory)

```bash
npm run agent:enhanced:reset
npm run agent:enhanced:ui
```

Clears previous discoveries and starts from scratch.

### Run Agent + Execute Tests

```bash
npm run agent:enhanced:ui && npm run test:ui
```

Agent explores, then your standard tests validate.

---

## 📁 What Gets Created

### First Run

```
agent/
├── .memory.json              ← NEW (persistent storage)
├── enhanced-report.md        ← Summary of discoveries
├── screenshots/
│   ├── ui-step-001.png       ← What agent saw
│   ├── ui-step-002.png
│   └── ...
└── metrics-report.md         ← Detailed metrics
```

### Subsequent Runs

Agent reads `.memory.json` and:
- Skips already-tested areas
- Focuses on coverage gaps
- Verifies previous bugs
- Discovers new edge cases

---

## 🐛 Common Issues & Solutions

### "ANTHROPIC_API_KEY not set"

```bash
# Set it for current session
export ANTHROPIC_API_KEY="sk-your-key-here"
npm run agent:enhanced:ui

# Or add to ~/.bash_profile for permanent setup
echo 'export ANTHROPIC_API_KEY="sk-..."' >> ~/.bash_profile
```

### "Cannot find module 'tsx'"

```bash
npm install
```

### Agent gets stuck on same step

Check the screenshots:
```bash
ls agent/screenshots/
```

If agent is seeing the wrong element, it might need a better selector. This usually self-corrects in the next run.

### Want to see what agent is thinking

```bash
# Check the report while running (in another terminal)
tail -f agent/enhanced-report.md
```

---

## 🎓 Understanding the Memory

After first run, check:

```bash
cat agent/.memory.json | jq '.testDiscoveries[0]'
```

You'll see something like:

```json
{
  "id": "SC-UI-001",
  "title": "Homepage loads correctly",
  "description": "Verify hotel branding is displayed",
  "status": "passing",
  "confidence": 92,
  "discoveredAt": "2025-02-23T10:15:00Z"
}
```

**Key fields:**
- `id` — Unique identifier for this test
- `confidence` — How sure Claude is (0-100%)
- `status` — passing/failing/flaky/draft
- `discoveredAt` — When this was first found

---

## 📈 Track Progress Over Time

### Session 1
```bash
npm run agent:enhanced:ui
→ 15 discoveries, 3 bugs, 35% coverage
```

### Session 2
```bash
npm run agent:enhanced:ui
→ 8 new discoveries, 2 new bugs, 65% coverage
```

### Session 3
```bash
npm run agent:enhanced:ui
→ 4 new discoveries, 1 new bug, 85% coverage
```

**Notice:** Each run adds new discoveries in previously-uncovered areas.

---

## 🎯 Next Level: Implement Discovered Tests

Agent discovered specs are templates in `tests/generated/`.

Example: `tests/generated/ui/SC-UI-001.spec.ts`

```typescript
test('Homepage loads correctly', async ({ page }) => {
  // TODO: Replace with actual implementation
  test.skip('Awaiting implementation', async () => {
    expect(true).toBe(true);
  });
});
```

**To implement:**

1. Remove `test.skip()`
2. Fill in actual steps
3. Add assertions
4. Move to permanent suite

```typescript
test('Homepage loads correctly', async ({ page }) => {
  // IMPLEMENTATION ✅
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Shady Meadows B&B');
  await expect(page.locator('[data-testid="room-card"]')).toBeVisible();
});
```

---

## 💡 Pro Tips

1. **Run before bed** — Agent can run unattended for hours
2. **Monitor with dashboard** — Get real-time feedback
3. **Multiple sequential runs** — Agent gets smarter
4. **Reset when strategy changes** — Start fresh if app changes
5. **Auto-save generated specs** — Never lose discoveries

---

## 🤖 How to Read the Report

```markdown
# 🤖 Enhanced Agent-Driven Testing Report

**Run Date:** 2025-02-23T10:30:00Z
**Model:** claude-opus-4-5-20251101
**Steps Executed:** 28/30
**Discoveries:** 12
**Bugs Found:** 3

## 🐛 Bugs Discovered

1. 🐛 Form validation missing on contact form (severity: high)
2. 🐛 Calendar widget not showing on mobile (severity: medium)

## 📌 New Test Scenarios Discovered

1. Homepage loads with hotel branding (92% confidence)
2. Room reservation flow requires guest details (88% confidence)

## 📊 Memory & Learning

- Historical steps: 145
- API endpoints covered: 6/8
- Total test discoveries: 23
- Open bugs: 2

## 📋 Execution Log

### Step 1 ✅
`assert_visible` — Verify main hotel branding
Error: None

### Step 2 ✅
`click` — Click on first room card
Error: None

...
```

---

## 🎬 Recording Your Results

```bash
# Screenshot the dashboard for documentation
npm run agent:dashboard > final-metrics.txt

# Export metrics as JSON for analysis
npm run agent:dashboard:report --format json > metrics.json
```

---

## ❓ Questions?

- Check `AGENT_FRAMEWORK.md` for comprehensive docs
- See `enhanced-report.md` for actual execution details
- Review `agent/.memory.json` to understand stored data
- Check `tests/generated/` for discovered test templates

---

## ✅ Checklist Before Submitting

- [ ] Ran agent at least once: `npm run agent:enhanced:ui`
- [ ] Reviewed report: `cat agent/enhanced-report.md`
- [ ] Checked memory: `npm run agent:dashboard:report`
- [ ] Generated specs exist: `ls tests/generated/`
- [ ] No errors in execution

You're ready! 🚀
