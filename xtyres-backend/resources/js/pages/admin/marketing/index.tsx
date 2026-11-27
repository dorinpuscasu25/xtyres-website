import { Head, router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { FlashMessage } from '@/components/admin/flash-message';
import { PageHeader } from '@/components/admin/page-header';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';

type Subscription = {
    id: number | null;
    channel: string;
    status: string;
    active: boolean;
    expires_at: string | null;
    management_url: string | null;
};

export default function MarketingIndex({
    phone,
    subscriptions,
}: {
    phone: string | null;
    subscriptions: Subscription[];
}) {
    const form = useForm({ phone: phone || '' });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/admin/marketing/lookup', { preserveScroll: true });
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Marketing manual', href: '/admin/marketing' },
            ]}
        >
            <Head title="Marketing manual" />
            <div className="space-y-6 p-4">
                <FlashMessage />
                <PageHeader
                    title="Verifică acordul înainte de contactare"
                    description="Pentru SMS, apeluri, WhatsApp și Viber trimise manual."
                />
                <Card className="space-y-3 p-6">
                    <p>
                        Verificați numărul înaintea fiecărei oferte. Contactați
                        persoana doar pe canalele cu acord activ și verificați
                        că numărul aparține clientului. Comenzile și agenda
                        telefonului nu constituie acord pentru marketing.
                    </p>
                    <p>
                        Includeți în fiecare mesaj linkul personal de dezabonare
                        al canalului. Dacă persoana refuză prin răspuns sau la
                        telefon, apăsați imediat „Retrage acordul” și opriți
                        ofertele pe acel canal.
                    </p>
                    <form
                        onSubmit={submit}
                        className="flex flex-wrap items-end gap-3"
                    >
                        <div className="space-y-2">
                            <Label htmlFor="marketing-phone">
                                Număr de telefon
                            </Label>
                            <Input
                                id="marketing-phone"
                                type="tel"
                                required
                                maxLength={60}
                                autoComplete="off"
                                value={form.data.phone}
                                onChange={(event) =>
                                    form.setData('phone', event.target.value)
                                }
                            />
                            <InputError message={form.errors.phone} />
                        </div>
                        <Button type="submit" disabled={form.processing}>
                            Verifică acordurile
                        </Button>
                    </form>
                </Card>
                {phone && (
                    <Card className="space-y-4 p-6">
                        <h2 className="font-semibold">
                            Acorduri pentru {phone}
                        </h2>
                        {subscriptions.map((subscription) => (
                            <div
                                key={subscription.channel}
                                className="flex flex-wrap items-center gap-4 border-t pt-4"
                            >
                                <strong>
                                    {subscription.channel.toUpperCase()}
                                </strong>
                                <span>{subscription.status}</span>
                                {subscription.active && (
                                    <>
                                        <span>
                                            Valabil până la{' '}
                                            {new Date(
                                                subscription.expires_at!,
                                            ).toLocaleDateString('ro-RO')}
                                        </span>
                                        <a
                                            href={subscription.management_url!}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="underline"
                                        >
                                            Link de dezabonare pentru mesaj
                                        </a>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/marketing/${subscription.id}`,
                                                )
                                            }
                                        >
                                            Retrage acordul
                                        </Button>
                                    </>
                                )}
                            </div>
                        ))}
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
