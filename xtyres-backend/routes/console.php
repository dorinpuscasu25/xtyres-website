<?php

use App\Support\Importers\WooCommerceProductCsvImporter;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Symfony\Component\Console\Command\Command;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('privacy:prune {--execute : Aplică ștergerea; implicit doar numără}', function () {
    $cutoff = now()->subDays(config('privacy.evidence_days'));
    $choices = DB::table('privacy_choices')->where('created_at', '<', $cutoff);
    $subscriptions = DB::table('marketing_subscriptions')->where(function ($query) use ($cutoff) {
        $query->where('withdrawn_at', '<', $cutoff)
            ->orWhere('expires_at', '<', $cutoff);
    });
    $this->info('Preferințe expirate: '.$choices->count().'; abonamente cu termenul de probă încheiat: '.$subscriptions->count());
    if ($this->option('execute')) {
        $choices->delete();
        $subscriptions->delete();
        DB::table('marketing_consent_events')->where('created_at', '<', now()->subDays(config('privacy.marketing_days') + config('privacy.evidence_days')))->delete();
        // Expired consents may no longer be used to contact the person.
        DB::table('marketing_subscriptions')->where('expires_at', '<=', now())->update(['phone' => null]);
    }
})->purpose('Aplică termenele interne de păstrare pentru preferințe și marketing; nu șterge comenzile contabile.');

Schedule::command('privacy:prune --execute')->daily()->withoutOverlapping();

Artisan::command('catalog:import-woocommerce
    {file : Calea către exportul CSV WooCommerce}
    {--limit= : Numărul maxim de produse de procesat}
    {--dry-run : Parsează fișierul fără să scrie în baza de date}
    {--no-images : Nu descărca imaginile produselor}
    {--refresh-images : Înlocuiește galeria produselor deja importate}
    {--default-stock=100 : Stocul implicit pentru produse marcate în stoc, dar fără cantitate numerică}
', function (WooCommerceProductCsvImporter $importer) {
    $summary = $importer->import(
        filePath: (string) $this->argument('file'),
        options: [
            'limit' => $this->option('limit'),
            'dry_run' => (bool) $this->option('dry-run'),
            'download_images' => ! (bool) $this->option('no-images'),
            'refresh_images' => (bool) $this->option('refresh-images'),
            'default_stock' => (int) $this->option('default-stock'),
            'progress' => fn (string $message) => $this->line($message),
        ],
    );

    $this->newLine();
    $this->table(
        ['Procesate', 'Importate', 'Actualizate', 'Omise', 'Omise non-simple', 'Eșuate'],
        [[
            $summary['processed'],
            $summary['imported'],
            $summary['updated'],
            $summary['skipped'],
            $summary['skipped_non_simple'],
            $summary['failed'],
        ]]
    );

    if ($summary['errors'] !== []) {
        $this->newLine();
        $this->warn('Erori:');

        foreach ($summary['errors'] as $error) {
            $this->line('- '.$error);
        }
    }

    if ($summary['failed'] > 0) {
        return Command::FAILURE;
    }

    return Command::SUCCESS;
})->purpose('Importă produse WooCommerce dintr-un fișier CSV, cu categorii, atribute și imagini.');
