import { test, expect, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { PRIVACY_STORAGE_KEY, PRIVACY_VERSION, PREFERENCE_LIFETIME, parsePrivacyChoice } from '../src/lib/privacy';

const receipt = '12345678-1234-1234-1234-123456789012';
const product = { id: 1, name: 'Anvelopă test', slug: 'test', price: 500, stockQuantity: 10, inStock: true,
  imageUrl: null, attributes: {}, oldPrice: null, badge: null, brand: null, gallery: [], specifications: [], description: '', categoryIds: [], badges: [], currency: 'MDL' };

async function fixture(page: Page, failChoices = false) {
  const external: string[] = [];
  const choices: unknown[] = [];
  const orders: Record<string, unknown>[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      external.push(url.href);
      return route.fulfill({ body: '', contentType: (url.pathname.endsWith('/js') || url.hostname === 'code.jivosite.com') ? 'application/javascript' : 'text/html' });
    }
    if (!url.pathname.startsWith('/api/storefront/')) return route.continue();
    if (url.pathname.endsWith('/bootstrap')) return route.fulfill({ json: {
      locale: 'ro', menu: [], brands: [], settings: { siteName: 'XTyres', emails: ['info@xtyres.md'], phones: ['061116665'], socialLinks: [],
        privacy: { version: PRIVACY_VERSION, controllerName: 'CODRU CREATIV S.R.L.', idno: '1011600019122', address: 'Ialoveni, Fructelor 49',
          email: 'info@xtyres.md', analyticsEnabled: true, mapsEnabled: true, advertisingEnabled: true, tagManagerId: 'GTM-KG69WBS', analyticsId: 'G-MMQS953ZLE',
          marketingNotices: { sms: 'Doresc oferte prin SMS', phone: 'Doresc oferte prin apeluri', whatsapp: 'Doresc oferte prin WhatsApp', viber: 'Doresc oferte prin Viber' } },
      },
    } });
    if (url.pathname.endsWith('/privacy/choices')) {
      const body = route.request().postDataJSON(); choices.push(body);
      return failChoices ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ status: 201, json: { ...body, id: receipt } });
    }
    if (url.pathname.includes('/products/')) return route.fulfill({ json: { product, similarProducts: [] } });
    if (url.pathname.endsWith('/orders')) {
      orders.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { order: { id: 1, orderNumber: 'XT-TEST', total: 500 }, marketingTokens: {} } });
    }
    if (url.pathname.endsWith('/marketing/withdraw')) return route.fulfill({ json: { withdrawn: true } });
    return route.fulfill({ json: { featuredProducts: [], featuredCategories: [], brands: [] } });
  });
  return { external, choices, orders };
}

test('expired, malformed and older-version choices never grant access', () => {
  const valid = { version: PRIVACY_VERSION, savedAt: Date.now(), receipt, analytics: true, maps: false, advertising: false };
  expect(parsePrivacyChoice(JSON.stringify(valid))?.analytics).toBe(true);
  expect(parsePrivacyChoice(JSON.stringify({ ...valid, savedAt: Date.now() - PREFERENCE_LIFETIME }))).toBeNull();
  expect(parsePrivacyChoice(JSON.stringify({ ...valid, version: 'old' }))).toBeNull();
  expect(parsePrivacyChoice(JSON.stringify({ ...valid, receipt: null }))).toBeNull();
  expect(parsePrivacyChoice('{')).toBeNull();
});

test('GTM template applies denied defaults before granting only explicitly selected purposes', () => {
  const code = readFileSync(new URL('../../deploy/gtm-consent-template.js', import.meta.url), 'utf8');
  const calls: Array<[string, Record<string, string>]> = [];
  let succeeded = false;
  runInNewContext(code, {
    require: (name: string) => {
      if (name === 'copyFromWindow') return () => ({ analytics_storage: 'denied', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
      return (state: Record<string, string>) => calls.push([name, JSON.parse(JSON.stringify(state))]);
    },
    data: { gtmOnSuccess: () => { succeeded = true; } },
  });
  expect(calls[0]).toEqual(['setDefaultConsentState', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  expect(calls[1]).toEqual(['updateConsentState', { analytics_storage: 'denied', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' }]);
  expect(succeeded).toBe(true);
});

test('JivoChat loads automatically before choice and after refusal; other third parties stay blocked', async ({ page }) => {
  const { external } = await fixture(page);
  await page.goto('/contacts');
  await expect(page.getByRole('heading', { name: 'Preferințele tale de confidențialitate' })).toBeVisible();
  expect(external).toEqual(['https://code.jivosite.com/widget/ulWIz34J7O']);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chat cu noi', exact: true })).toHaveCount(0);
  await page.evaluate(() => { document.cookie = 'jv_test=chat-session; Path=/'; });
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await expect(page.locator('#privacy-title')).toHaveCount(0);
  expect(await page.evaluate(() => document.cookie)).toContain('jv_test=chat-session');
  await page.reload();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(external).toEqual(['https://code.jivosite.com/widget/ulWIz34J7O', 'https://code.jivosite.com/widget/ulWIz34J7O']);
  expect(await page.evaluate(() => document.cookie)).toContain('jv_test=chat-session');
});

test('analytics is independent from maps and GTM; chat loads independently', async ({ page }) => {
  const { external, choices } = await fixture(page);
  await page.goto('/contacts');
  await page.getByLabel('Google Analytics').check();
  await page.getByRole('button', { name: 'Salvează selecția' }).click();
  await expect(page.locator('#consented-analytics')).toHaveCount(1);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(choices).toEqual([{ analytics: true, maps: false, advertising: false, locale: 'ro', notice_version: PRIVACY_VERSION }]);
  expect(external.some((url) => url.includes('gtag/js'))).toBe(true);
  expect(external.some((url) => /gtm\.js|fonts\.google/.test(url))).toBe(false);
});

test('map consent loads only the map and withdrawal survives reload', async ({ page }) => {
  const { external } = await fixture(page);
  await page.goto('/contacts');
  await page.getByLabel('Google Maps').check();
  await page.getByRole('button', { name: 'Salvează selecția' }).click();
  await expect(page.locator('iframe')).toHaveCount(1);
  expect(external.some((url) => url.includes('googletagmanager'))).toBe(false);
  await page.getByRole('button', { name: 'Setări de confidențialitate', exact: true }).click();
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').maps, PRIVACY_STORAGE_KEY)).toBe(false);
});

test('advertising loads GTM only after its own grant and keeps Analytics denied', async ({ page }) => {
  const { external, choices } = await fixture(page);
  await page.goto('/contacts');
  await expect(page.locator('#consented-tag-manager')).toHaveCount(0);
  await page.getByLabel('Google Ads / Meta Pixel').check();
  await page.getByRole('button', { name: 'Salvează selecția' }).click();
  await expect(page.locator('#consented-tag-manager')).toHaveCount(1);
  await expect(page.locator('#consented-analytics')).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(choices).toEqual([{ analytics: false, maps: false, advertising: true, locale: 'ro', notice_version: PRIVACY_VERSION }]);
  expect(external.some((url) => url.includes('gtm.js?id=GTM-KG69WBS'))).toBe(true);
  const consent = await page.evaluate(() => (window as unknown as { xtyresConsent: Record<string, string> }).xtyresConsent);
  expect(consent).toEqual({ analytics_storage: 'denied', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
  await page.getByRole('button', { name: 'Setări de confidențialitate', exact: true }).click();
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await expect(page.locator('#consented-tag-manager')).toHaveCount(0);
});

test('failed evidence save leaves optional services blocked', async ({ page }) => {
  const { external } = await fixture(page, true);
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Acceptă opționalele' }).click();
  await expect(page.getByRole('alert')).toContainText('Acordul nu a putut fi salvat');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(external.length).toBeGreaterThan(0);
  expect(external.every((url) => url === 'https://code.jivosite.com/widget/ulWIz34J7O')).toBe(true);
});

test('analytics queue excludes order references and customer query parameters', async ({ page }) => {
  await fixture(page);
  await page.goto('/contacts');
  await page.getByLabel('Google Analytics').check();
  await page.getByRole('button', { name: 'Salvează selecția' }).click();
  await expect(page.locator('#consented-analytics')).toHaveCount(1);
  await page.goto('/thank-you?reference=PRIVATE-ORDER-REFERENCE&email=private@example.com');
  await expect(page.locator('#consented-analytics')).toHaveCount(1);
  const queue = await page.evaluate(() => JSON.stringify((window as unknown as { dataLayer: unknown[] }).dataLayer));
  expect(queue).not.toContain('PRIVATE-ORDER-REFERENCE');
  expect(queue).not.toContain('private@example.com');
});

test('checkout has unchecked independent marketing choices and accepts refusal', async ({ page }) => {
  const { orders } = await fixture(page);
  await page.goto('/produs/test');
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await page.getByRole('button', { name: 'Cumpără într-un click' }).click();
  await expect(page.locator('fieldset input[type=checkbox]')).toHaveCount(4);
  await expect(page.locator('fieldset input:checked')).toHaveCount(0);
  await page.locator('#checkout-firstName').fill('Ana');
  await page.locator('#checkout-lastName').fill('Test');
  await page.locator('#checkout-phone').fill('061116665');
  await page.locator('#checkout-city').fill('Chișinău');
  await page.locator('#checkout-street').fill('Test');
  await page.locator('#checkout-streetNumber').fill('1');
  await page.getByRole('button', { name: 'Plasează Comanda' }).click();
  await expect(page).toHaveURL(/thank-you/);
  expect(orders[0].marketing).toEqual({ sms: false, phone: false, whatsapp: false, viber: false });
  expect(orders[0].privacy_notice_version).toBe(PRIVACY_VERSION);
});

test('secret unsubscribe link is removed from address and needs an explicit action', async ({ page }) => {
  await fixture(page);
  let withdrawals = 0;
  page.on('request', (request) => { if (request.url().endsWith('/marketing/withdraw')) withdrawals++; });
  await page.goto(`/marketing-preferences#token=${'a'.repeat(64)}`);
  await expect(page).toHaveURL(/marketing-preferences$/);
  expect(withdrawals).toBe(0);
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await page.getByRole('button', { name: 'Retrage acordul', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Acord retras.');
  expect(withdrawals).toBe(1);
});

test('revocation stops analytics in another open tab', async ({ page, context }) => {
  await fixture(page);
  await page.goto('/contacts');
  await page.getByLabel('Google Analytics').check();
  await page.getByRole('button', { name: 'Salvează selecția' }).click();
  await expect(page.locator('#consented-analytics')).toHaveCount(1);
  const second = await context.newPage();
  await fixture(second);
  await second.goto('/contacts');
  await expect(second.locator('#consented-analytics')).toHaveCount(1);
  await page.getByRole('button', { name: 'Setări de confidențialitate', exact: true }).click();
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await expect(second.locator('#consented-analytics')).toHaveCount(0);
  await second.close();
});

test('privacy pages and mobile controls remain readable in both languages', async ({ page }) => {
  await fixture(page);
  await page.goto('/confidentialitate');
  await page.screenshot({ path: 'test-results/privacy-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Refuză opționalele' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/privacy-mobile.png', fullPage: false });
  await page.getByRole('button', { name: 'Refuză opționalele' }).click();
  await page.getByRole('button', { name: '🇲🇩 ro' }).click();
  await page.getByRole('button', { name: '🇷🇺 Русский' }).click();
  await expect(page.getByRole('heading', { name: 'Политика конфиденциальности', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Настройки конфиденциальности', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Отклонить дополнительные' })).toBeVisible();
});
