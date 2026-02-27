# AI Test Engineer — QA Automation Suite

**Aplicações testadas:** [Restful Booker Platform (Shady Meadows)](https://automationintesting.online) (UI) + [Restful Booker API](https://restful-booker.herokuapp.com) (REST API)

**Stack:** Playwright · TypeScript · Page Object Model · BVA · Equivalence Partitioning

---

## Visão Geral

Este repositório é uma suite de automação de QA que cobre **58 cenários de teste** organizados em duas camadas:

| Camada | Ficheiros | Cenários |
|--------|-----------|----------|
| UI (Playwright + Chrome) | `login`, `contact-form`, `booking-flow` | 28 |
| API (Playwright request) | `auth`, `booking-crud`, `booking-edge-cases`, `booking-schema` | 30 |

---

## Arquitectura e Decisões

### Por que Page Object Model (POM)?
Os seletores de UI estão centralizados em `src/pages/`. Quando a equipa renames `#doLogin` para `#adminSubmit`, só o ficheiro `LoginPage.ts` muda — os 8 testes de login não precisam de ser tocados. Isso reduz o custo de manutenção em equipas que iteram rápido.

### Por que Playwright para API?
Evita adicionar uma segunda ferramenta (axios, supertest). O fixture `request` do Playwright faz chamadas HTTP com o mesmo `baseURL` configurado no `playwright.config.ts`, e os resultados aparecem no mesmo relatório HTML.

**Trade-off:** o fixture `request` não tem helpers de schema validation built-in. Optei por `toMatchObject()` com `expect.any(Type)` em vez de `ajv/zod` — suficiente para este contexto, mas em produção avaliaria JSON Schema com `ajv`.

### Por que testes em série (workers: 1)?
A API Restful Booker é um ambiente público partilhado. Testes paralelos criariam condições de corrida (race conditions) em IDs de reservas. Em ambiente isolado (Docker local), activaria `fullyParallel: true`.

---

## Técnicas de Teste Aplicadas

### 1. Boundary Value Analysis (BVA)
Aplicada no formulário de contacto para cada campo com limite numérico:

```
Campo Phone (11–21 dígitos):
  10 dígitos → FAIL (min-1)
  11 dígitos → PASS (min)
  21 dígitos → PASS (max)
  22 dígitos → FAIL (max+1)

Campo Subject (5–100 chars):
  4 chars  → FAIL (min-1)
  5 chars  → PASS (min)
  100 chars → PASS (max)
  101 chars → FAIL (max+1)

Campo Message (20–2000 chars):
  19 chars   → FAIL (min-1)
  20 chars   → PASS (min)
  2000 chars → PASS (max)
  2001 chars → FAIL (max+1)
```

### 2. Equivalence Partitioning
Agrupei entradas em classes válidas e inválidas:
- Email: `{ sem @ }`, `{ com @ mas domínio inválido }`, `{ formato válido }`
- Phone: `{ letras }`, `{ menos de 11 dígitos }`, `{ 11–21 dígitos }`, `{ mais de 21 }`

### 3. Testes de Estado (State Conflict)
`booking-edge-cases.spec.ts` testa a dupla reserva nas mesmas datas para verificar se a API detecta conflito de disponibilidade — um bug de negócio crítico que a maioria dos testes básicos ignora.

### 4. Segurança Básica
- XSS em campos de texto (UI e API): verifico que nenhum `<script>` é executado e que o output está escapado.
- SQL Injection no formulário de login: verifico que a app não retorna HTTP 500 (crash).

### 5. Type Mismatch (API)
Testo `totalprice: "cem"` (string em campo numérico) para verificar se a API tem validação de tipos — um dos erros mais comuns em APIs sem schema validation no servidor.

---

## Como Correr

```bash
# Instalar dependências
npm install
npx playwright install chromium

# Copiar e configurar variáveis de ambiente
cp .env.example .env

# Correr todos os testes
npm test

# Só testes de UI
npm run test:ui

# Só testes de API
npm run test:api

# Ver relatório HTML interactivo
npm run test:report
```

---

## Uso de IA (Co-piloto, não Orquestrador)

```bash
# Gera 10 cenários de edge case para um endpoint específico
npx ts-node scripts/generate-test-ideas.ts "POST /booking — cria reservas de hotel com datas"
```

**Abordagem:** em vez de pedir à IA que escreva testes, pergunto *"que cenários complexos estou a perder?"*. A lista gerada serve de checklist para o engenheiro decidir quais implementar. Isso mantém o controlo humano sobre a qualidade e evita testes gerados sem raciocínio crítico.

---

## Estrutura do Projecto

```
ai-test-engineer/
├── src/
│   ├── pages/          # Page Object Model (UI)
│   │   ├── BasePage.ts
│   │   ├── LoginPage.ts
│   │   ├── ContactPage.ts
│   │   └── BookingPage.ts
│   ├── helpers/
│   │   ├── test-data.ts    # Geradores de dados + payloads de segurança
│   │   └── auth.ts         # Obter token da API
│   └── types/
│       └── booking.types.ts
├── tests/
│   ├── ui/
│   │   ├── login.spec.ts           # 8 testes: happy path, negativo, SQL/XSS
│   │   ├── contact-form.spec.ts    # 20 testes: BVA, segurança, equivalence
│   │   └── booking-flow.spec.ts    # 5 testes: fluxo, edge cases de datas
│   └── api/
│       ├── auth.spec.ts            # 4 testes: token, 403, body ausente
│       ├── booking-crud.spec.ts    # 11 testes: GET/POST/PUT/PATCH/DELETE
│       ├── booking-edge-cases.spec.ts  # 13 testes: datas, tipos, estado, segurança
│       └── booking-schema.spec.ts  # 4 testes: contrato da API
├── scripts/
│   └── generate-test-ideas.ts  # IA como co-piloto de QA
└── playwright.config.ts
```

---

## Limitações Conhecidas (Trade-offs Documentados)

1. **Sem Docker local:** os testes correm contra a instância pública do RBP. Um ambiente isolado (Docker Compose) tornaria os testes de estado mais fiáveis.

2. **Calendar selectors:** o BookingPage usa seletores baseados em texto dos dias do calendário. Se o componente mudar de implementação, os testes de booking-flow precisarão de ser ajustados em `src/pages/BookingPage.ts`.

3. **Sem limpeza de dados 100% garantida:** a API pública reseta a cada 10 minutos. O `afterEach` tenta eliminar as reservas criadas, mas não é garantido em caso de timeout de rede.

4. **API permissiva por design:** o Restful Booker aceita muitos inputs inválidos (datas passadas, preço negativo). Os testes de edge case documentam este comportamento em vez de falhar — porque o objectivo é mapear o comportamento real, não assumir o que deveria ser.
