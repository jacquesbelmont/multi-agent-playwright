import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * BookingPage — fluxo de reserva na homepage do Shady Meadows.
 *
 * Decisão de design: o calendário é um componente React complexo (date range picker).
 * A estratégia de seleção de datas usa os aria-labels dos botões de dia,
 * que o RBP expõe de forma consistente: format "Day Month Year".
 *
 * Trade-off: isso acopla os testes ao formato de data do componente.
 * Alternativa seria usar data-testid se a equipa os expuser futuramente.
 */
export class BookingPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async goto() {
    await this.navigate('/');
  }

  /** Clica em "Book this room" do primeiro quarto disponível */
  async openBookingForm() {
    const bookButton = this.page.getByRole('button', { name: /book this room/i }).first();
    await bookButton.scrollIntoViewIfNeeded();
    await bookButton.click();
  }

  /**
   * Seleciona um intervalo de datas no calendário do RBP.
   * O calendário exige: clicar no dia de check-in → arrastar (ou clicar) no check-out.
   */
  async selectDates(checkinDay: number, checkoutDay: number) {
    // Aguarda o calendário renderizar
    const calendar = this.page.locator('.rbc-calendar, .react-calendar, [class*="calendar"]').first();
    await expect(calendar).toBeVisible({ timeout: 8_000 });

    // Clica no dia de check-in e arrasta até check-out
    const checkinCell = this.page
      .locator(`td[class*="day"]:not([class*="disabled"])`)
      .filter({ hasText: String(checkinDay) })
      .first();

    const checkoutCell = this.page
      .locator(`td[class*="day"]:not([class*="disabled"])`)
      .filter({ hasText: String(checkoutDay) })
      .first();

    await checkinCell.click();
    await checkoutCell.click();
  }

  async fillGuestDetails({
    firstname,
    lastname,
    email,
    phone,
  }: {
    firstname: string;
    lastname: string;
    email: string;
    phone: string;
  }) {
    await this.page.getByPlaceholder('Firstname').fill(firstname);
    await this.page.getByPlaceholder('Lastname').fill(lastname);
    await this.page.getByPlaceholder('Email').fill(email);
    await this.page.getByPlaceholder('Phone').fill(phone);
  }

  async confirmBooking() {
    await this.page.getByRole('button', { name: /^book$/i }).click();
  }

  async expectBookingSuccess() {
    await expect(
      this.page.getByText(/booking successful|congratulations|has been booked/i)
    ).toBeVisible({ timeout: 10_000 });
  }

  async expectBookingError(partialMessage?: string) {
    const errorLocator = partialMessage
      ? this.page.locator('.alert, p.text-danger').filter({ hasText: partialMessage })
      : this.page.locator('.alert, p.text-danger');
    await expect(errorLocator.first()).toBeVisible({ timeout: 5_000 });
  }
}
