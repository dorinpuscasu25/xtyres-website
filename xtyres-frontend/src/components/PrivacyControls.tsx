import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { LegalLink } from './LegalLink';
import { storefrontApi } from '../lib/api';
import { useStorefront } from '../lib/storefront';
import { useTranslation } from '../lib/i18n';
import { clearOptionalCookies, DENIED, PREFERENCE_LIFETIME, PRIVACY_STORAGE_KEY, PRIVACY_VERSION,
  PrivacyPreferences, readPrivacyChoice, SavedPrivacyChoice } from '../lib/privacy';

const PrivacyContext = createContext<{ preferences: PrivacyPreferences; openSettings: () => void }>({ preferences: DENIED, openSettings: () => undefined });
export const usePrivacy = () => useContext(PrivacyContext);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { locale } = useTranslation();
  const ru = locale === 'ru';
  const { bootstrap } = useStorefront();
  const config = bootstrap?.settings.privacy;
  const [choice, setChoice] = useState<SavedPrivacyChoice | null>(readPrivacyChoice);
  const [open, setOpen] = useState(!choice);
  const [draft, setDraft] = useState<PrivacyPreferences>(choice || DENIED);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  const preferences = {
    analytics: Boolean(choice?.analytics && config?.analyticsEnabled && config.version === PRIVACY_VERSION),
    advertising: Boolean(choice?.advertising && config?.advertisingEnabled && config.version === PRIVACY_VERSION),
    maps: Boolean(choice?.maps && config?.mapsEnabled && config.version === PRIVACY_VERSION),
  };
  const openSettings = () => { setDraft(choice || DENIED); setOpen(true); };

  useEffect(() => {
    clearOptionalCookies({
      analytics: !choice?.analytics || Boolean(config && !config.analyticsEnabled),
      advertising: !choice?.advertising || Boolean(config && !config.advertisingEnabled),
    });
  }, [choice?.analytics, choice?.advertising, config]);

  useEffect(() => {
    const refresh = () => {
      const current = readPrivacyChoice();
      if ((choice?.analytics && !current?.analytics) || (choice?.maps && !current?.maps) || (choice?.advertising && !current?.advertising)) {
        clearOptionalCookies();
        window.location.reload(); // Stop already-running third-party code in every tab.
        return;
      }
      setChoice(current);
      if (!current) { setDraft(DENIED); setOpen(true); }
    };
    const storage = (event: StorageEvent) => { if (event.key === PRIVACY_STORAGE_KEY || event.key === null) refresh(); };
    const visible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', visible);
    const timer = choice ? window.setTimeout(refresh,
      Math.min(Math.max(0, choice.savedAt + PREFERENCE_LIFETIME - Date.now()), 2147483647)) : undefined;
    return () => {
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', visible);
      window.clearTimeout(timer);
    };
  }, [choice]);

  useEffect(() => { if (open) panel.current?.focus(); }, [open]);

  const save = async (requested: PrivacyPreferences) => {
    const next = {
      analytics: requested.analytics && Boolean(config?.analyticsEnabled),
      advertising: requested.advertising && Boolean(config?.advertisingEnabled),
      maps: requested.maps && Boolean(config?.mapsEnabled),
    };
    const revoking = (preferences.analytics && !next.analytics) || (preferences.maps && !next.maps) || (preferences.advertising && !next.advertising);
    const store = (value: SavedPrivacyChoice) => {
      try { localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(value)); } catch { /* Session-only choice. */ }
      setChoice(value);
    };
    setSaving(true); setError('');
    if (revoking || (!next.analytics && !next.maps && !next.advertising)) {
      if (config?.analyticsId) {
        (window as unknown as Record<string, unknown>)[`ga-disable-${config.analyticsId}`] = true;
      }
      const tracking = window as unknown as { fbq?: (...args: unknown[]) => void };
      tracking.fbq?.('consent', 'revoke');
      store({ ...DENIED, version: PRIVACY_VERSION, savedAt: Date.now(), receipt: null });
      clearOptionalCookies();
      if (!next.analytics && !next.maps && !next.advertising) setOpen(false);
    }
    try {
      const receipt = await storefrontApi.savePrivacyChoice({ ...next, locale, notice_version: PRIVACY_VERSION });
      store({ analytics: receipt.analytics, maps: receipt.maps, advertising: receipt.advertising, version: PRIVACY_VERSION, savedAt: Date.now(), receipt: receipt.id });
      setOpen(false);
    } catch {
      if (!next.analytics && !next.maps && !next.advertising) setOpen(false);
      else setError(ru ? 'Не удалось сохранить согласие. Дополнительные сервисы не включены. Попробуйте ещё раз.' : 'Acordul nu a putut fi salvat. Serviciile opționale nu au fost activate. Încercați din nou.');
    } finally {
      setSaving(false);
      if (revoking) window.location.reload();
    }
  };

  return <PrivacyContext.Provider value={{ preferences, openSettings }}>
    {children}
    {open && <section ref={panel} tabIndex={-1} aria-labelledby="privacy-title"
      className="fixed bottom-0 inset-x-0 z-[100] border-t-4 border-amber-500 bg-white shadow-2xl p-5 max-h-[85dvh] overflow-auto outline-none">
      <div className="max-w-5xl mx-auto space-y-4">
        <h2 id="privacy-title" className="text-xl font-bold text-slate-900">{ru ? 'Ваши настройки конфиденциальности' : 'Preferințele tale de confidențialitate'}</h2>
        <p className="text-sm text-slate-700">{ru
          ? 'Магазин работает без аналитики, персонализированной рекламы и внешней карты. Эти сервисы подключаются только с вашего согласия. Выбор можно изменить внизу любой страницы. Согласие на рекламу на сайте отдельно от согласия на SMS, звонки и сообщения.'
          : 'Magazinul funcționează fără statistici, publicitate personalizată și hartă externă. Aceste servicii se încarcă doar cu acordul tău. Poți schimba alegerea din subsolul oricărei pagini. Acordul pentru reclame pe site este separat de acordurile pentru SMS, apeluri și mesagerie.'}</p>
        <div className="flex flex-wrap gap-5 text-sm">
          <span>{ru ? 'Необходимые: всегда активны' : 'Strict necesare: întotdeauna active'}</span>
          {config?.analyticsEnabled && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.analytics} onChange={(e) => setDraft({ ...draft, analytics: e.target.checked })} />Google Analytics — {ru ? 'статистика посещений' : 'statistici de vizitare'}</label>}
          {config?.advertisingEnabled && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.advertising} onChange={(e) => setDraft({ ...draft, advertising: e.target.checked })} />Google Ads / Meta Pixel — {ru ? 'персонализированная реклама и измерение конверсий' : 'reclame personalizate și măsurarea conversiilor'}</label>}
          {config?.mapsEnabled && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.maps} onChange={(e) => setDraft({ ...draft, maps: e.target.checked })} />Google Maps — {ru ? 'внешняя карта' : 'hartă externă'}</label>}
        </div>
        <p className="text-sm text-slate-600">{ru ? 'Google и Meta могут обрабатывать идентификаторы и сведения о посещениях за рубежом. ' : 'Google și Meta pot prelucra identificatori și date despre vizite în alte state. '}
          <LegalLink href="/confidentialitate">{ru ? 'Конфиденциальность' : 'Confidențialitate'}</LegalLink> · <LegalLink href="/cookies">Cookie-uri</LegalLink>
        </p>
        {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button disabled={saving} onClick={() => void save(DENIED)} className="px-4 py-3 rounded border-2 border-slate-900 font-bold disabled:opacity-50">{ru ? 'Отклонить дополнительные' : 'Refuză opționalele'}</button>
          <button disabled={saving} onClick={() => void save(draft)} className="px-4 py-3 rounded border-2 border-slate-900 font-bold disabled:opacity-50">{ru ? 'Сохранить выбор' : 'Salvează selecția'}</button>
          {(config?.analyticsEnabled || config?.mapsEnabled || config?.advertisingEnabled) && <button disabled={saving} onClick={() => void save({ analytics: true, maps: true, advertising: true })} className="px-4 py-3 rounded border-2 border-slate-900 font-bold disabled:opacity-50">{ru ? 'Принять дополнительные' : 'Acceptă opționalele'}</button>}
          {choice && <button disabled={saving} onClick={() => setOpen(false)} className="px-4 py-3 underline">{ru ? 'Закрыть' : 'Închide'}</button>}
        </div>
      </div>
    </section>}
  </PrivacyContext.Provider>;
}

type TrackingWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  xtyresConsent?: Record<string, string>;
  xtyresConsentInitialized?: boolean;
};

export function ConsentedAnalytics({ path }: { path: string }) {
  const { preferences } = usePrivacy();
  const { bootstrap } = useStorefront();
  const config = bootstrap?.settings.privacy;
  const id = config?.analyticsId;
  const container = config?.tagManagerId;
  useEffect(() => {
    if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;
    const target = window as TrackingWindow;
    const flags = window as unknown as Record<string, unknown>;
    flags[`ga-disable-${id}`] = !preferences.analytics;
    flags['ga-disable-UA-181995852-1'] = true;
    target.dataLayer = target.dataLayer || [];
    if (!target.gtag) {
      // The official Google queue uses an Arguments object.
      // eslint-disable-next-line prefer-rest-params
      target.gtag = function () { target.dataLayer?.push(arguments); };
    }
    if (!target.xtyresConsentInitialized) {
      target.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
      target.gtag('set', 'ads_data_redaction', true);
      target.gtag('set', 'url_passthrough', false);
      target.xtyresConsentInitialized = true;
    }
    const granted = (value: boolean) => value ? 'granted' : 'denied';
    target.xtyresConsent = {
      analytics_storage: granted(preferences.analytics),
      ad_storage: granted(preferences.advertising),
      ad_user_data: granted(preferences.advertising),
      ad_personalization: granted(preferences.advertising),
    };
    // gtag handles the direct Analytics tag. The GTM template uses the synchronous
    // updateConsentState API, before other container tags run (see deploy/gtm-consent-template.js).
    target.gtag('consent', 'update', target.xtyresConsent);
    target.dataLayer.push({ event: 'xtyres_consent_update' });

    if (preferences.analytics && !document.getElementById('consented-analytics')) {
      target.gtag('js', new Date());
      target.gtag('config', id, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        cookie_expires: 15552000, cookie_update: false,
        page_location: `${location.origin}/`, page_referrer: '', page_title: 'XTyres',
      });
      const script = document.createElement('script');
      script.id = 'consented-analytics'; script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      document.head.appendChild(script);
    }
    if (preferences.advertising && container && /^GTM-[A-Z0-9]+$/.test(container) && !document.getElementById('consented-tag-manager')) {
      // The published container must be reviewed and configured with the supplied
      // consent template and per-tag checks before PRIVACY_ADVERTISING_ENABLED is set.
      target.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = document.createElement('script');
      script.id = 'consented-tag-manager'; script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${container}`;
      document.head.appendChild(script);
    }
    if (preferences.analytics && !['/checkout', '/cart', '/thank-you', '/marketing-preferences'].some((value) => path.startsWith(value))) {
      target.gtag('event', 'page_view', { page_location: `${location.origin}${path.split('?')[0]}`, page_referrer: '', page_title: 'XTyres' });
    }
  }, [preferences.analytics, preferences.advertising, id, container, path]);
  return null;
}
