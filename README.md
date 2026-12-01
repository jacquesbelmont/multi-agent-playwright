# AI-Assisted Playwright QA Automation

**End-to-end UI and REST API testing with TypeScript, Playwright and human-reviewed AI test design.**

![Playwright](https://img.shields.io/badge/Playwright-E2E%20testing-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

## Overview

A QA engineering portfolio project targeting the public [Restful Booker Platform](https://automationintesting.online) and [Restful Booker API](https://restful-booker.herokuapp.com). The original documentation records a suite of 58 scenarios across UI and API testing; this is a documented scope, not a newly verified passing count.

## Engineering design

| Technique | Purpose |
|---|---|
| Page Object Model | Centralize browser selectors and interactions |
| Playwright request fixtures | Use the same framework for browser and API tests |
| Boundary value analysis | Exercise numeric and length constraints |
| Equivalence partitioning | Group valid and invalid inputs |
| State and contract checks | Test booking conflicts, authentication and type mismatches |
| Basic security regression checks | Inspect handling of unexpected and potentially unsafe inputs |

Tests run sequentially against the shared public booking API to reduce state conflicts. Isolated environments would permit more reliable parallel runs.

## Getting started

```bash
npm install
npx playwright install chromium
cp .env.example .env
npm test
npm run test:ui
npm run test:api
npm run test:report
```

Review the target URLs and configuration in `playwright.config.ts`. Only run automated security-oriented checks against systems where you have authorization.

## AI-assisted test design

```bash
npx ts-node scripts/generate-test-ideas.ts "POST /booking - hotel reservation date constraints"
```

The AI acts as a test-design copilot: generated edge cases inform the engineer's checklist. Human review remains responsible for the test assertions and coverage decisions. The repository name does not establish autonomous agent orchestration or self-healing capability.

## Repository map

- `src/pages/` — page objects.
- `src/helpers/` and `src/types/` — test data, authentication and types.
- `tests/ui/` and `tests/api/` — browser and API tests.
- `scripts/`, `agent/` — supporting automation and experiments.
- `playwright.config.ts` — test configuration.
- [Agent report](agent-report.md) — additional project notes.

## Limitations

Public shared systems can change or become unavailable. Existing security checks are regression scenarios, not a penetration test or security certification. Current pass counts, Docker execution and autonomous recovery require separate validation.

No repository-wide license has been confirmed.

[Author: Jacques Belmont](https://github.com/jacquesbelmont)
