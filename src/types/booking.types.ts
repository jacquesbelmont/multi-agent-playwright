/** Tipos compartilhados entre testes de UI e API */

export interface BookingDates {
  checkin: string;  // formato ISO: YYYY-MM-DD
  checkout: string;
}

export interface Booking {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds?: string;
}

export interface BookingResponse {
  bookingid: number;
  booking: Booking;
}

export interface AuthResponse {
  token?: string;
  reason?: string;
}
