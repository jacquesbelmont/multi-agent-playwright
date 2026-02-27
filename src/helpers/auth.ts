import { APIRequestContext } from '@playwright/test';
import { ADMIN } from './test-data';

/**
 * Obtém um token de autenticação válido da API do Restful Booker.
 * A API retorna sempre HTTP 200 — se as credenciais forem erradas, o campo "token"
 * não existe e "reason" contém "Bad credentials".
 */
export async function getAuthToken(
  request: APIRequestContext,
  username = ADMIN.username,
  password = ADMIN.password,
): Promise<string> {
  const res = await request.post('/auth', {
    data: { username, password },
  });

  const body = await res.json();

  if (!body.token) {
    throw new Error(
      `Falha ao obter token: ${body.reason ?? 'resposta inesperada'} (credenciais: ${username})`,
    );
  }

  return body.token as string;
}
