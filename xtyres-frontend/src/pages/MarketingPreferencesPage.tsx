import { useEffect, useState } from 'react';
import { storefrontApi } from '../lib/api';
import { useTranslation } from '../lib/i18n';
import { useStorefront } from '../lib/storefront';
import { MarketingChannel } from '../lib/privacy';

export function readMarketingTokens(): Partial<Record<MarketingChannel, string>> {
  try { return JSON.parse(sessionStorage.getItem('xtyres.marketing.tokens') || '{}'); } catch { return {}; }
}

export function MarketingPreferencesPage() {
  const { locale } = useTranslation();
  const ru = locale === 'ru';
  const { bootstrap } = useStorefront();
  const email = bootstrap?.settings.privacy?.email || 'info@xtyres.md';
  const [tokens] = useState(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Capability links stay out of history, referer headers, analytics and server logs.
    return token && /^[A-Za-z0-9]{64}$/.test(token) ? { link: token } : readMarketingTokens();
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState({}, '', window.location.pathname);
  }, []);
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const withdraw = async (channel: string, token: string) => {
    setBusy(true); setError('');
    try {
      await storefrontApi.withdrawMarketing(token);
      setDone((current) => [...current, channel]);
      const saved = readMarketingTokens();
      delete saved[channel as MarketingChannel];
      try { sessionStorage.setItem('xtyres.marketing.tokens', JSON.stringify(saved)); } catch { /* Not required for revocation. */ }
    } catch {
      setError(ru ? `Не удалось подтвердить отказ. Повторите попытку или напишите на ${email}.` : `Retragerea nu a putut fi confirmată. Reîncearcă sau scrie la ${email}.`);
    } finally { setBusy(false); }
  };

  return <main className="flex-grow px-4 py-12"><div className="max-w-3xl mx-auto bg-white rounded-xl p-8 space-y-5 border">
    <h1 className="text-3xl font-bold">{ru ? 'Отказ от маркетинга' : 'Retragere acord marketing'}</h1>
    <p>{ru ? 'Вы можете бесплатно отказаться от рекламы по любому каналу. Это не влияет на ваши заказы.' : 'Poți opri gratuit ofertele pe fiecare canal. Retragerea nu afectează comenzile tale.'}</p>
    {Object.entries(tokens).map(([channel, token]) => <div key={channel} className="border rounded p-4 flex flex-wrap items-center justify-between gap-4">
      <span>{channel === 'link' ? (ru ? 'Канал из полученного сообщения' : 'Canalul din mesajul primit') : channel.toUpperCase()}</span>
      {done.includes(channel) ? <p role="status" className="text-green-700 font-bold">{ru ? 'Согласие отозвано.' : 'Acord retras.'}</p> : <button disabled={busy} onClick={() => void withdraw(channel, token)} className="rounded bg-slate-900 text-white px-5 py-3 disabled:opacity-50">{ru ? 'Отозвать согласие' : 'Retrage acordul'}</button>}
    </div>)}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <p>{ru ? 'Если персональная ссылка недоступна, напишите с указанием номера телефона и каналов, от которых хотите отказаться: ' : 'Dacă nu ai linkul personal, trimite numărul de telefon și canalele pe care dorești oprirea ofertelor la: '}<a className="underline" href={`mailto:${email}?subject=Retragere%20acord%20marketing`}>{email}</a>.</p>
  </div></main>;
}
