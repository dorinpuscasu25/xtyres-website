import { FormEvent, useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCart } from '../lib/cart';
import { useStorefront } from '../lib/storefront';
import { LegalLink } from '../components/LegalLink';
import { MARKETING_CHANNELS, MarketingChannel, PRIVACY_VERSION } from '../lib/privacy';
import { readMarketingTokens } from './MarketingPreferencesPage';
import { storefrontApi } from '../lib/api';
import { useTranslation } from '../lib/i18n';
import { NavigateFn } from '../lib/navigation';
interface CheckoutPageProps {
  onNavigate: NavigateFn;
}
export function CheckoutPage({ onNavigate }: CheckoutPageProps) {
  const { t, locale } = useTranslation();
  const { items, totalPrice, clearCart } = useCart();
  const { bootstrap } = useStorefront();
  const privacy = bootstrap?.settings.privacy;
  const [marketing, setMarketing] = useState<Record<MarketingChannel, boolean>>({ sms: false, phone: false, whatsapp: false, viber: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    city: '',
    street: '',
    streetNumber: '',
    postalCode: '',
    paymentMethod: 'cash' as 'cash' | 'transfer' | 'card',
    note: ''
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (privacy?.version !== PRIVACY_VERSION) {
      setSubmitError(locale === 'ru' ? 'Не удалось загрузить актуальную информацию о данных. Обновите страницу.' : 'Informarea actualizată despre date nu a putut fi încărcată. Reîncarcă pagina.');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await storefrontApi.createOrder({
        locale,
        privacy_notice_version: PRIVACY_VERSION,
        marketing,
        customer: {
          first_name: formData.firstName,
          last_name: formData.lastName,
          phone: formData.phone,
          email: formData.email || undefined,
          city: formData.city,
          street: formData.street,
          street_number: formData.streetNumber,
          postal_code: formData.postalCode || undefined
        },
        payment_method: formData.paymentMethod,
        note: formData.note || undefined,
        items: items.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity
        }))
      });
      try { sessionStorage.setItem('xtyres.marketing.tokens', JSON.stringify({ ...readMarketingTokens(), ...response.marketingTokens })); } catch { /* Links remain available to the operator. */ }
      clearCart();
      onNavigate('thank-you', {
        submissionType: 'order',
        reference: response.order.orderNumber,
      }, { replace: true });
    } catch (error) {
      setSubmitError(
        error instanceof Error ?
        error.message :
        'Comanda nu a putut fi trimisă.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };
  if (items.length === 0) {
    return (
      <main className="flex-grow bg-slate-50 py-16 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Coșul este gol</h1>
          <button
            onClick={() => onNavigate('products')}
            className="text-amber-500 font-bold">
            
            Înapoi la produse
          </button>
        </div>
      </main>);

  }
  return (
    <main className="flex-grow bg-slate-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Breadcrumbs */}
        <div className="flex items-center text-sm text-slate-500 mb-8 font-medium">
          <button
            onClick={() => onNavigate('home')}
            className="hover:text-amber-500 transition-colors">
            
            {t('nav.home')}
          </button>
          <ChevronRightIcon className="w-4 h-4 mx-2" />
          <button
            onClick={() => onNavigate('cart')}
            className="hover:text-amber-500 transition-colors">
            
            Coșul tău
          </button>
          <ChevronRightIcon className="w-4 h-4 mx-2" />
          <span className="text-slate-900">Checkout</span>
        </div>

        <h1 className="text-3xl md:text-4xl font-heading font-black text-slate-900 uppercase tracking-wide mb-8">
          Finalizare Comandă
        </h1>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left: Form */}
          <div className="w-full lg:w-2/3">
            <form
              id="checkout-form"
              onSubmit={handleSubmit}
              className="space-y-8">
              {submitError &&
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {submitError}
                </div>
              }
              
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700 space-y-3">
                <p>{locale === 'ru' ? 'Имя, телефон и адрес необходимы для выполнения и доставки заказа. Email, индекс и примечание необязательны. Данные заказа не означают согласие на рекламу.' : 'Numele, telefonul și adresa sunt necesare pentru executarea și livrarea comenzii. E-mailul, codul poștal și nota sunt opționale. Datele comenzii nu reprezintă acord pentru marketing.'}</p>
                <LegalLink href="/confidentialitate">{locale === 'ru' ? 'Кто использует данные, сроки хранения и ваши права' : 'Cine folosește datele, termenele de păstrare și drepturile tale'}</LegalLink>
              </div>
              {/* Date Personale */}
              <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                <h2 className="text-xl font-heading font-bold text-slate-900 uppercase tracking-wider mb-6 pb-4 border-b border-slate-100">
                  1. Date Personale
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="checkout-firstName" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Prenume *
                    </label>
                    <input
                      required
                      type="text"
                      id="checkout-firstName"
                      autoComplete="given-name"
                      maxLength={120}
                      value={formData.firstName}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        firstName: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div>
                    <label htmlFor="checkout-lastName" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Nume *
                    </label>
                    <input
                      required
                      type="text"
                      id="checkout-lastName"
                      autoComplete="family-name"
                      maxLength={120}
                      value={formData.lastName}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        lastName: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Telefon
                    </label>
                    <input
                      required
                      type="tel"
                      id="checkout-phone"
                      autoComplete="tel"
                      maxLength={60}
                      value={formData.phone}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        phone: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Email (opțional)
                    </label>
                    <input
                      type="email"
                      id="checkout-email"
                      autoComplete="email"
                      maxLength={255}
                      value={formData.email}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        email: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                </div>
              </div>

              {/* Adresa */}
              <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                <h2 className="text-xl font-heading font-bold text-slate-900 uppercase tracking-wider mb-6 pb-4 border-b border-slate-100">
                  2. Adresa de Livrare
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label htmlFor="checkout-city" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Oraș / Localitate
                    </label>
                    <input
                      required
                      type="text"
                      id="checkout-city"
                      autoComplete="address-level2"
                      maxLength={120}
                      value={formData.city}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        city: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="checkout-street" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Strada
                    </label>
                    <input
                      required
                      type="text"
                      id="checkout-street"
                      autoComplete="address-line1"
                      maxLength={255}
                      value={formData.street}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        street: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div>
                    <label htmlFor="checkout-streetNumber" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Număr
                    </label>
                    <input
                      required
                      type="text"
                      id="checkout-streetNumber"
                      autoComplete="address-line2"
                      maxLength={60}
                      value={formData.streetNumber}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        streetNumber: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                  <div>
                    <label htmlFor="checkout-postalCode" className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">
                      Cod Poștal (Opțional)
                    </label>
                    <input
                      type="text"
                      id="checkout-postalCode"
                      autoComplete="postal-code"
                      maxLength={60}
                      value={formData.postalCode}
                      onChange={(event) =>
                      setFormData((current) => ({
                        ...current,
                        postalCode: event.target.value
                      }))
                      }
                      className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors" />
                    
                  </div>
                </div>
              </div>

              {/* Metoda Plata */}
              <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                <h2 className="text-xl font-heading font-bold text-slate-900 uppercase tracking-wider mb-6 pb-4 border-b border-slate-100">
                  3. Metoda de Plată
                </h2>
                <div className="space-y-4">
                  <label className="flex items-center p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="cash"
                      checked={formData.paymentMethod === 'cash'}
                      onChange={() =>
                      setFormData((current) => ({
                        ...current,
                        paymentMethod: 'cash'
                      }))
                      }
                      className="w-5 h-5 text-amber-500 focus:ring-amber-500 border-slate-300"
                      />
                    
                    <span className="ml-3 font-bold text-slate-900">
                      Numerar la livrare
                    </span>
                  </label>
                  <label className="flex items-center p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="transfer"
                      checked={formData.paymentMethod === 'transfer'}
                      onChange={() =>
                      setFormData((current) => ({
                        ...current,
                        paymentMethod: 'transfer'
                      }))
                      }
                      className="w-5 h-5 text-amber-500 focus:ring-amber-500 border-slate-300" />
                    
                    <span className="ml-3 font-bold text-slate-900">
                      Transfer bancar
                    </span>
                  </label>
                  <label className="flex items-center p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="card"
                      checked={formData.paymentMethod === 'card'}
                      onChange={() =>
                      setFormData((current) => ({
                        ...current,
                        paymentMethod: 'card'
                      }))
                      }
                      className="w-5 h-5 text-amber-500 focus:ring-amber-500 border-slate-300" />
                    
                    <span className="ml-3 font-bold text-slate-900">
                      Card bancar online
                    </span>
                  </label>
                </div>
              </div>

              {/* Nota */}
              <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                <h2 className="text-xl font-heading font-bold text-slate-900 uppercase tracking-wider mb-6 pb-4 border-b border-slate-100">
                  4. Notă Comandă (Opțional)
                </h2>
                <textarea
                  maxLength={2000}
                  rows={4}
                  value={formData.note}
                  onChange={(event) =>
                  setFormData((current) => ({
                    ...current,
                    note: event.target.value
                  }))
                  }
                  className="w-full px-4 py-3 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 focus:bg-white transition-colors resize-none"
                  placeholder="Detalii suplimentare pentru livrare...">
                </textarea>
              </div>
              <fieldset className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
                <legend className="font-bold px-2">{locale === 'ru' ? 'Рекламные предложения — необязательно' : 'Oferte promoționale — opțional'}</legend>
                <p className="text-sm text-slate-600">{locale === 'ru' ? 'Выберите каналы отдельно. Без отметок вы оформите заказ без новой подписки на рекламу. Согласие действует до 24 месяцев или до отзыва.' : 'Alege separat canalele dorite. Poți comanda fără nicio bifă și fără abonare nouă la marketing. Acordul este valabil până la 24 de luni sau până la retragere.'}</p>
                {MARKETING_CHANNELS.map((channel) => <label key={channel} className="flex items-start gap-3 text-sm text-slate-700">
                  <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={marketing[channel]} disabled={!privacy?.marketingNotices[channel]} onChange={(event) => setMarketing({ ...marketing, [channel]: event.target.checked })} />
                  <span>{privacy?.marketingNotices[channel] || channel.toUpperCase()}</span>
                </label>)}
                <LegalLink href="/marketing-preferences">{locale === 'ru' ? 'Как отозвать согласие' : 'Cum retragi acordul'}</LegalLink>
              </fieldset>
            </form>
          </div>

          {/* Right: Summary */}
          <div className="w-full lg:w-1/3">
            <div className="bg-slate-900 text-white p-6 md:p-8 rounded-2xl shadow-xl sticky top-24">
              <h2 className="text-xl font-heading font-bold uppercase tracking-wider mb-6 pb-4 border-b border-slate-700">
                Sumar Comandă
              </h2>

              <div className="space-y-4 mb-6 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                {items.map((item) =>
                <div
                  key={item.product.id}
                  className="flex justify-between text-sm">
                  
                    <div className="flex-grow pr-4">
                      <span className="text-slate-400">{item.quantity} × </span>
                      <span className="font-medium truncate block">
                        {item.product.name}
                      </span>
                    </div>
                    <div className="font-bold whitespace-nowrap">
                      {item.product.price * item.quantity} MDL
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-6 border-t border-slate-700 mb-6">
                <div className="flex justify-between text-slate-300">
                  <span>Subtotal</span>
                  <span>{totalPrice} MDL</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Livrare</span>
                  <span className="text-amber-500 font-bold">Gratuit</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-slate-700 mb-8">
                <span className="text-lg font-bold uppercase tracking-wider">
                  Total
                </span>
                <span className="text-3xl font-heading font-black text-amber-500">
                  {totalPrice} MDL
                </span>
              </div>

            <motion.button
              whileHover={{
                scale: 1.02
                }}
                whileTap={{
                  scale: 0.98
              }}
              type="submit"
              form="checkout-form"
              disabled={isSubmitting || privacy?.version !== PRIVACY_VERSION}
              className="w-full py-4 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold rounded-md transition-colors uppercase tracking-wider text-sm">
              
              {isSubmitting ? 'Se trimite comanda...' : 'Plasează Comanda'}
            </motion.button>
            </div>
          </div>
        </div>
      </div>
    </main>);

}
