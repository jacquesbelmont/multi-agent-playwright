import { test, expect } from '@playwright/test';
import { HomePage } from '../../pages/HomePage';
import { BookingPage } from '../../pages/BookingPage';
import * as fs from 'fs';
import { analyzeVisualDiffWithAI } from '../../utils/ai-vision'; // ✅ Importado corretamente aqui em cima!

/**
 * Visual Regression Tests
 *
 * These tests capture screenshots of critical UI states and compare them
 * against stored baselines (committed to the repository).
 *
 * Run with baseline update:   npm run test:visual         (updates snapshots)
 * Run in CI comparison mode:  npm run test:visual:check   (fails on diff)
 *
 * Playwright stores baselines in:
 * tests/visual/__snapshots__/<test-name>-<browser>.png
 */

test.describe('Visual Regression – Critical UI Regions', () => {
  // ─────────────────────────────────────────────────────────────────
  // TC-VIS-001  Homepage navbar brand
  // ─────────────────────────────────────────────────────────────────
  test('TC-VIS-001: homepage navbar brand should match baseline', async ({ page }) => {
    const homePage = new HomePage(page);
    await homePage.navigate();

    await expect(homePage.brandLink).toHaveScreenshot('navbar-brand.png', {
      maxDiffPixelRatio: 0.02,
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // TC-VIS-002  Room listing section (first card) com Triagem IA (Self-Healing)
  // ─────────────────────────────────────────────────────────────────
  test('TC-VIS-002: first room card should match baseline', async ({ page }, testInfo) => {
    const homePage = new HomePage(page);
    await homePage.navigate();

    const firstCard = homePage.roomCards.first();
    await firstCard.waitFor({ state: 'visible', timeout: 15000 });

    // Wait for the room-card image to fully download before taking the screenshot.
    // Without this, Playwright retries capture progressively-loading images at
    // different stages, producing a growing pixel diff (15% → 40% → 54%).
    await page.waitForFunction(() => {
      const img = document.querySelector('.room-card img') as HTMLImageElement | null;
      return img !== null && img.complete && img.naturalHeight > 0;
    }, { timeout: 15000 });

    const screenshotName = 'first-room-card.png';

    try {
      // 1. O Músculo Cego (Playwright) tenta validar os pixels.
      // The room photo (img) is masked: it comes from an external server and
      // may vary between runs. Layout, headings, price and badges are still compared.
      await expect(firstCard).toHaveScreenshot(screenshotName, {
        maxDiffPixelRatio: 0.03,
        mask: [firstCard.locator('img')],
        timeout: 5000
      });
    } catch (error) {
      console.log('⚠️ Playwright detectou diferença de pixels. Acionando a Visão do Claude...');
      
      // ❌ A linha que dava erro foi apagada daqui. O código agora vai usar a importação do topo.
      
      // Captura os caminhos absolutos das imagens que o Playwright gerou na falha
      const baselinePath = testInfo.snapshotPath(screenshotName);
      const actualPath = testInfo.outputPath(`first-room-card-actual.png`);
      await firstCard.screenshot({ path: actualPath }); // Salva a foto atual para o Claude ver

      if (fs.existsSync(baselinePath) && fs.existsSync(actualPath)) {
        try {
          // 2. Os Olhos Inteligentes (Claude) avaliam o erro
          const aiAnalysis = await analyzeVisualDiffWithAI(baselinePath, actualPath);
          
          if (aiAnalysis.isBug) {
            throw new Error(`❌ Regressão Visual Confirmada pela IA:\nMotivo: ${aiAnalysis.reason}\n\nErro Original: ${(error as Error).message}`);
          } else {
            console.log(`✅ TESTE SALVO PELA IA: Falso Positivo Ignorado. A estrutura está intacta.\nMotivo da IA: ${aiAnalysis.reason}\n`);
          }
        } catch (aiError) {
          if ((aiError as Error).message.startsWith('❌')) throw aiError;
          console.warn(`⚠️ Triagem IA indisponível. Usando resultado cego do Playwright.`);
          throw error;
        }
      } else {
        throw error;
      }
    }
  });

  // ─────────────────────────────────────────────────────────────────
  // TC-VIS-003  Contact form section
  // ─────────────────────────────────────────────────────────────────
  test('TC-VIS-003: contact form should match baseline', async ({ page }) => {
    const homePage = new HomePage(page);
    await homePage.navigate();

    await homePage.scrollToContact();
    await page.waitForTimeout(500);

    await expect(homePage.contactSection).toHaveScreenshot('contact-form.png', {
      maxDiffPixelRatio: 0.03,
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // TC-VIS-004  Reservation page – calendar visible
  // ─────────────────────────────────────────────────────────────────
  test('TC-VIS-004: reservation page calendar should match baseline', async ({ page }) => {
    const bookingPage = new BookingPage(page);
    await bookingPage.navigate(1, '2030-06-15', '2030-06-17');

    await expect(bookingPage.calendar).toBeVisible({ timeout: 10_000 });

    await expect(bookingPage.calendar).toHaveScreenshot('reservation-calendar.png', {
      maxDiffPixelRatio: 0.05,
    });
  });
});