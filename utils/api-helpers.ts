import { APIRequestContext } from '@playwright/test';

export interface Booking {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: {
    checkin: string;
    checkout: string;
  };
  additionalneeds?: string;
}

export interface BookingResponse extends Booking {
  bookingid: number;
}

export async function getAuthToken(request: APIRequestContext): Promise<string> {
  const response = await request.post('/auth', {
    data: {
      username: 'admin',
      password: 'password123',
    },
  });

  const body = await response.json();
  const token = body.token as string;

  if (!token || token === 'Bad credentials') {
    throw new Error(`Auth failed: token="${token}". Check credentials or server availability.`);
  }

  return token;
}

export function createBookingPayload(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: 'John',
    lastname: 'Doe',
    totalprice: 150,
    depositpaid: true,
    bookingdates: {
      checkin: '2025-03-01',
      checkout: '2025-03-05',
    },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}
