import { Page } from '@playwright/test';

/**
 * BasePage — classe base do padrão Page Object Model (POM).
 * Centraliza comportamentos comuns a todas as páginas (navegação, scroll, title).
 * Evita duplicação e facilita manutenção quando a UI muda.
 */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  async navigate(path = '/') {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  async getTitle(): Promise<string> {
    return this.page.title();
  }

  async scrollToBottom() {
    await this.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  }
}
