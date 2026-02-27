import { test, expect } from '@playwright/test';
import { getAuthToken } from '../../src/helpers/auth';

/**
 * Suite: API — Edge Cases de Negócio & Segurança
 *
 * Contexto: Restful Booker API (https://restful-booker.herokuapp.com)
 *
 * Metodologia aplicada: raciocínio destrutivo sobre regras de negócio.
 * Cada teste que "falha" porque a API aceitou um payload inválido é um
 * bug real documentado — não um teste mal escrito.
 *
 * TC-EDGE-001: Type Juggling em totalprice
 * TC-EDGE-002: depositpaid ausente (campo obrigatório de billing)
 * TC-EDGE-003: Ghost booking — GET imediato após DELETE
 * TC-EDGE-004: PUT em ID fantasma — upsert implícito não documentado
 */

// ─── Helper local ──────────────────────────────────────────────────────────────
/** Cria uma reserva válida base e retorna o bookingid. Isolamento de dados por teste. */
async function seedBooking(
  request: Parameters<typeof getAuthToken>[0],
  overrides: Record<string, unknown> = {},
): Promise<number> {
  const res = await request.post('/booking', {
    data: {
      firstname: 'Edge',
      lastname: 'Tester',
      totalprice: 100,
      depositpaid: true,
      bookingdates: { checkin: '2025-09-01', checkout: '2025-09-05' },
      additionalneeds: 'seed',
      ...overrides,
    },
  });
  const body = await res.json();
  return body.bookingid as number;
}

// ─────────────────────────────────────────────────────────────────────────────
test.describe('API — Edge Cases de Negócio & Segurança', () => {
  // ─── TC-EDGE-001 ──────────────────────────────────────────────────────────

  /**
   * 🎯 OBJETIVO: Verificar se a API aceita `totalprice` como string numérica
   *    ("999.99") em vez de Number, fazendo coerção silenciosa de tipo.
   *    Uma API com validação de schema robusta deve rejeitar com 400 Bad Request.
   *
   * ⚠️ RISCO DE NEGÓCIO: Se `totalprice` for armazenado como string no banco,
   *    queries SQL de agregação financeira (SELECT SUM(totalprice) FROM bookings)
   *    retornam 0 ou lançam exceção de tipo em produção.
   *    Em sistemas hoteleiros integrados com ERPs (SAP, Oracle Financials) ou
   *    plataformas de revenue management: os relatórios de receita mostram valores
   *    incorretos. Para um banco com sistema de empréstimos: o portfólio total
   *    calculado seria zero — impacto direto em decisões de crédito e auditoria.
   *
   * 🛠️ TÉCNICA DE QA APLICADA: Type Juggling / Boundary Value Analysis —
   *    envia tipo incorreto num campo numérico crítico e verifica se a API
   *    faz coerção silenciosa (BUG) ou rejeita corretamente (PASS).
   */
  test('TC-EDGE-001 — totalprice como string: coerção silenciosa corrompe relatórios financeiros?', async ({
    request,
  }) => {
    // Payload com tipo errado — TypeScript bypass intencional para simular cliente malformado
    const payload = {
      firstname: 'Type',
      lastname: 'Juggler',
      totalprice: '999.99' as unknown as number, // STRING em vez de Number
      depositpaid: true,
      bookingdates: { checkin: '2025-10-01', checkout: '2025-10-05' },
      additionalneeds: 'TC-EDGE-001 type juggling',
    };

    const res = await request.post('/booking', { data: payload });

    // BUG CONFIRMADO: A API aceita totalprice como string em vez de rejeitar com 400.
    // O teste está correto ao esperar um 4xx Bad Request.
    // Isso prova que a API não valida o schema de entrada — falha real de produção.
    if (res.status() === 200) {
      const body = await res.json();
      const bookingid: number = body.bookingid;

      // Verifica como o valor foi persistido (string ou número?)
      const getRes = await request.get(`/booking/${bookingid}`);
      const stored = await getRes.json();

      // Teardown antes de falhar — nunca deixar dados sujos
      const token = await getAuthToken(request);
      await request.delete(`/booking/${bookingid}`, {
        headers: { Cookie: `token=${token}` },
      });

      throw new Error(
        `[TC-EDGE-001 BUG] A API aceitou totalprice como string '999.99' (HTTP 200). ` +
          `Valor persistido: ${JSON.stringify(stored.totalprice)} ` +
          `(typeof: ${typeof stored.totalprice}). ` +
          `Queries SUM(totalprice) em SQL retornarão resultados incorretos. ` +
          `Risco financeiro em sistemas de revenue management e ERPs.`,
      );
    }

    // Comportamento correto: rejeição do tipo inválido
    expect(
      res.status(),
      `API deve rejeitar string em campo numérico com 4xx, retornou ${res.status()}`,
    ).toBeGreaterThanOrEqual(400);
  });

  // ─── TC-EDGE-002 ──────────────────────────────────────────────────────────

  /**
   * 🎯 OBJETIVO: Verificar o comportamento da API quando o campo `depositpaid`
   *    (booleano obrigatório que controla o estado financeiro da reserva)
   *    é completamente omitido do payload de criação.
   *
   * ⚠️ RISCO DE NEGÓCIO: `depositpaid` determina se o hotel recebeu o depósito
   *    de segurança do hóspede. Se a API aceitar a criação sem este campo e assumir
   *    `false` por defeito silencioso:
   *    (1) O sistema de billing regista todas essas reservas como "depósito não pago".
   *    (2) Na data de check-in, o sistema tenta cobrar depósito novamente → double-charge.
   *    (3) Em sistemas POS integrados: gera chargeback no cartão → multa da operadora.
   *    (4) Relatórios de caixa divergem da realidade → falha em auditorias fiscais.
   *    Para um ERP hospitalar com faturação automática: impacto direto em conformidade GDPR
   *    e PCI-DSS (dados de pagamento associados a estado financeiro incorreto).
   *
   * 🛠️ TÉCNICA DE QA APLICADA: Missing Required Field / Negative Testing —
   *    valida que campos obrigatórios são rejeitados quando ausentes, não substituídos
   *    por defaults silenciosos que violam a lógica de negócio.
   */
  test('TC-EDGE-002 — depositpaid ausente: default silencioso causa double-charge de depósitos?', async ({
    request,
  }) => {
    // Campo depositpaid OMITIDO INTENCIONALMENTE — não é undefined, está ausente do objeto
    const payloadSemDeposit: Record<string, unknown> = {
      firstname: 'Deposit',
      lastname: 'Ghost',
      totalprice: 250,
      // depositpaid: <AUSENTE>
      bookingdates: { checkin: '2025-11-01', checkout: '2025-11-04' },
      additionalneeds: 'TC-EDGE-002 missing depositpaid',
    };

    const res = await request.post('/booking', { data: payloadSemDeposit });

    if (res.status() === 200) {
      const body = await res.json();
      const bookingid: number = body.bookingid;

      // Verifica o valor assumido pela API
      const getRes = await request.get(`/booking/${bookingid}`);
      const stored = await getRes.json();

      // Teardown imediato
      const token = await getAuthToken(request);
      await request.delete(`/booking/${bookingid}`, {
        headers: { Cookie: `token=${token}` },
      });

      throw new Error(
        `[TC-EDGE-002 BUG] API aceitou reserva sem campo 'depositpaid' (HTTP 200). ` +
          `Valor assumido por defeito: ${JSON.stringify(stored.depositpaid)} ` +
          `(typeof: ${typeof stored.depositpaid}). ` +
          `Reservas sem estado de depósito definido corrompem o sistema de billing ` +
          `e podem gerar tentativas de double-charge no check-in.`,
      );
    }

    // Comportamento correto: 400 Bad Request (campo obrigatório ausente)
    expect(
      res.status(),
      `API deve rejeitar payload sem 'depositpaid' com 4xx, retornou ${res.status()}`,
    ).toBeGreaterThanOrEqual(400);
  });

  // ─── TC-EDGE-003 ──────────────────────────────────────────────────────────

  /**
   * 🎯 OBJETIVO: Verificar a consistência do estado imediatamente após um DELETE —
   *    um GET no mesmo booking ID deve retornar 404, não um recurso "fantasma".
   *    Testa a transição de estado: ATIVO → ELIMINADO → [GET imediato].
   *
   * ⚠️ RISCO DE NEGÓCIO: Em sistemas de reservas hoteleiras, um "ghost booking"
   *    (recurso eliminado que ainda responde a GET) tem consequências em cascata:
   *    (1) Channel managers (Booking.com, Expedia, Airbnb) sincronizam via API —
   *        o quarto "eliminado" ainda aparece como ocupado → hóspedes externos não
   *        conseguem reservar → perda de receita por quarto vago não comercializado.
   *    (2) O software de housekeeping gera ordens de serviço para quartos "vazios".
   *    (3) Em ERPs com sync bidirecional: o registo ressurge no próximo ciclo de
   *        sincronização, criando um loop infinito de create-delete.
   *    Para um sistema hospitalar: um processo clínico "eliminado" que continua
   *    acessível é uma violação GDPR/HIPAA — dado pessoal que persiste após remoção.
   *
   * 🛠️ TÉCNICA DE QA APLICADA: State Transition Testing (STT) —
   *    valida a transição CREATED → DELETED e que o estado DELETED é imediatamente
   *    consistente, sem "eventual consistency" não documentada.
   */
  test('TC-EDGE-003 — ghost booking: GET imediatamente após DELETE retorna 404?', async ({
    request,
  }) => {
    // Setup: cria reserva isolada para este teste
    const bookingid = await seedBooking(request, {
      firstname: 'Ghost',
      lastname: 'BookingState',
      additionalneeds: 'TC-EDGE-003 state transition',
    });

    // Ação: DELETE autenticado
    const token = await getAuthToken(request);
    const deleteRes = await request.delete(`/booking/${bookingid}`, {
      headers: { Cookie: `token=${token}` },
    });

    expect(
      deleteRes.status(),
      `DELETE /booking/${bookingid} deve retornar 2xx`,
    ).toBeGreaterThanOrEqual(200);
    expect(deleteRes.status()).toBeLessThan(300);

    // Asserção crítica: GET imediato ao mesmo ID
    const ghostCheck = await request.get(`/booking/${bookingid}`);

    if (ghostCheck.status() === 200) {
      let ghostBody = '';
      try {
        ghostBody = JSON.stringify(await ghostCheck.json());
      } catch {
        ghostBody = await ghostCheck.text();
      }

      throw new Error(
        `[TC-EDGE-003 BUG] Ghost booking detectado! ` +
          `Booking ${bookingid} foi DELETEd mas GET retornou HTTP 200. ` +
          `Body: ${ghostBody}. ` +
          `Channel managers externos podem sincronizar este quarto como OCUPADO ` +
          `após ser eliminado do sistema, bloqueando novas reservas.`,
      );
    }

    // Comportamento correto: recurso eliminado não existe
    expect(
      ghostCheck.status(),
      `GET /booking/${bookingid} após DELETE deve retornar 404`,
    ).toBe(404);
  });

  // ─── TC-EDGE-004 ──────────────────────────────────────────────────────────

  /**
   * 🎯 OBJETIVO: Verificar o que acontece quando um PUT autenticado é enviado
   *    para um booking ID que nunca existiu (999999999 — fora de qualquer sequência real).
   *    Uma API robusta deve retornar 404; nunca criar o recurso implicitamente (upsert).
   *
   * ⚠️ RISCO DE NEGÓCIO: Se a API fizer upsert implícito (criar se não existe),
   *    um atacante com token válido pode:
   *    (1) Injetar reservas com IDs arbitrários que colidem com IDs futuros da sequência
   *        do banco (quando o auto-increment alcançar esse número, a INSERT falha).
   *    (2) Criar registos "fantasma" que parecem válidos em JOINs com tabelas de pagamento
   *        — linhas de faturação ligadas a booking IDs não auditáveis.
   *    (3) Em sistemas com integer overflow (IDs ciclam de INT_MAX para 1):
   *        sobrescrever reservas reais de outros hóspedes — violação de dados pessoais.
   *    Para um ERP financeiro: um upsert não documentado é uma backdoor de escrita
   *    que bypassa todos os workflows de aprovação e auditoria.
   *
   * 🛠️ TÉCNICA DE QA APLICADA: Referential Integrity Testing / Negative State Testing —
   *    verifica que o sistema não permite criação implícita via PUT em recursos inexistentes
   *    (anti-pattern de upsert não declarado).
   */
  test('TC-EDGE-004 — PUT em ID fantasma: cria recurso implicitamente ou rejeita?', async ({
    request,
  }) => {
    const PHANTOM_ID = 999_999_999;
    const token = await getAuthToken(request);

    const putRes = await request.put(`/booking/${PHANTOM_ID}`, {
      headers: {
        Cookie: `token=${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      data: {
        firstname: 'Phantom',
        lastname: 'Resource',
        totalprice: 9999,
        depositpaid: true,
        bookingdates: { checkin: '2026-01-01', checkout: '2026-01-05' },
        additionalneeds: 'TC-EDGE-004 phantom PUT',
      },
    });

    if (putRes.status() === 200) {
      // Verifica se o recurso foi realmente criado (pior cenário: upsert implícito)
      const verifyRes = await request.get(`/booking/${PHANTOM_ID}`);
      const wasCreated = verifyRes.status() === 200;

      // Cleanup se criado
      if (wasCreated) {
        await request.delete(`/booking/${PHANTOM_ID}`, {
          headers: { Cookie: `token=${token}` },
        });
      }

      throw new Error(
        `[TC-EDGE-004 BUG] PUT em ID inexistente ${PHANTOM_ID} retornou HTTP 200. ` +
          `Recurso foi criado implicitamente: ${wasCreated}. ` +
          `A API está a fazer upsert não documentado — permite injeção de registos ` +
          `com IDs arbitrários, corrompendo integridade referencial em tabelas de faturação.`,
      );
    }

    // Comportamento correto: 404 (recurso não existe) ou 405 (método não permitido sem recurso)
    expect(
      putRes.status(),
      `PUT em ID inexistente deve retornar 4xx, retornou ${putRes.status()}`,
    ).toBeGreaterThanOrEqual(400);
  });
});
