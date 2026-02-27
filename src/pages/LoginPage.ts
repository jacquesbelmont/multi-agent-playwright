import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * LoginPage — painel de administração do Restful Booker Platform.
 * URL: /admin
 *
 * Decisão de design: encapsula todos os seletores aqui.
 * Se a equipa renomear os IDs (#username → #adminUser), só este ficheiro muda.
 */
export class LoginPage extends BasePage {
  private readonly usernameInput: Locator;
  private readonly passwordInput: Locator;
  private readonly submitButton: Locator;
  private readonly logoutButton: Locator;

  constructor(page: Page) {
    super(page);
    this.usernameInput = page.locator('#username');
    this.passwordInput = page.locator('#password');
    this.submitButton = page.locator('#doLogin');
    // Site atualizou: botão já não tem id="doLogout"
    this.logoutButton = page.getByRole('button', { name: 'Logout' });
  }

  async goto() {
    await this.navigate('/admin');
  }

  async login(username: string, password: string) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async expectDashboardVisible() {
    await expect(this.logoutButton).toBeVisible({ timeout: 10_000 });
  }

  async expectLoginFormVisible() {
    await expect(this.submitButton).toBeVisible();
  }

  /** Retorna o texto visível de qualquer alerta/erro na página de login */
  async getAlertText(): Promise<string> {
    const alert = this.page.locator('.alert, .invalid-feedback, p.text-danger').first();
    return (await alert.textContent()) ?? '';
  }
}
