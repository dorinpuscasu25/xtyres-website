<?php

return [
    // Change this together with the frontend notice and archive the previous text.
    'notice_version' => '2026-11-27.2',
    'controller_name' => env('PRIVACY_CONTROLLER_NAME', 'CODRU CREATIV S.R.L.'),
    'controller_idno' => env('PRIVACY_CONTROLLER_IDNO', '1011600019122'),
    'controller_address' => env('PRIVACY_CONTROLLER_ADDRESS', 'MD-6801, Republica Moldova, or. Ialoveni, str. Fructelor 49'),
    'contact_email' => env('PRIVACY_CONTACT_EMAIL', 'info@xtyres.md'),
    // Enable only after processor / international transfer review. Consent is also required.
    'analytics_enabled' => env('PRIVACY_ANALYTICS_ENABLED', false),
    'advertising_enabled' => env('PRIVACY_ADVERTISING_ENABLED', false),
    'tag_manager_id' => 'GTM-KG69WBS',
    'maps_enabled' => env('PRIVACY_MAPS_ENABLED', false),
    'analytics_id' => 'G-MMQS953ZLE',
    'preference_days' => 180,
    'marketing_days' => 730,
    'evidence_days' => 730,
];
