import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * ContactPage — formulário de contacto na página inicial do Restful Booker Platform.
 * Localizado no rodapé da homepage (automationintesting.online).
 *
 * Regras de validação conhecidas (aplicadas nos testes BVA):
 *  - Name:    obrigatório
 *  - Email:   formato válido, obrigatório
 *  - Phone:   11–21 dígitos, obrigatório
 *  - Subject: 5–100 caracteres, obrigatório
 *  - Message: 20–2000 caracteres, obrigatório
 */
export class ContactPage extends BasePage {
  private readonly nameInput: Locator;
  private readonly emailInput: Locator;
  private readonly phoneInput: Locator;
  private readonly subjectInput: Locator;
  private readonly messageInput: Locator;
  private readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = page.getByTestId('ContactName');
    this.emailInput = page.getByTestId('ContactEmail');
    this.phoneInput = page.getByTestId('ContactPhone');
    this.subjectInput = page.getByTestId('ContactSubject');
    this.messageInput = page.getByTestId('ContactDescription');
    // Site atualizou: botão já não tem id="submitContact" — usa getByRole
    this.submitButton = page.getByRole('button', { name: 'Submit' });
  }

  async goto() {
    await this.navigate('/');
    await this.scrollToBottom();
  }

  async fillForm({
    name = 'Jacques Belmont',
    email = 'jacques@example.com',
    phone = '12345678901',
    subject = 'Feedback on the room',
    message = 'This is a test message for the contact form, checking that submission works correctly.',
  }: Partial<{
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
  }> = {}) {
    await this.nameInput.fill(name);
    await this.emailInput.fill(email);
    await this.phoneInput.fill(phone);
    await this.subjectInput.fill(subject);
    await this.messageInput.fill(message);
  }

  async submit() {
    await this.submitButton.click();
  }

  async expectSuccess() {
    await expect(
      this.page.getByText(/thanks for getting in touch/i)
    ).toBeVisible({ timeout: 10_000 });
  }

  async expectErrors(...partialMessages: string[]) {
    for (const msg of partialMessages) {
      await expect(
        this.page.locator('p.text-danger, .alert-danger').filter({ hasText: msg })
      ).toBeVisible({ timeout: 5_000 });
    }
  }

  async getValidationErrorTexts(): Promise<string[]> {
    const errors = await this.page.locator('p.text-danger').allTextContents();
    return errors.map((t) => t.trim()).filter(Boolean);
  }
}
