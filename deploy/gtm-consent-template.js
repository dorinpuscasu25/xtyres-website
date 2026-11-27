// Google Tag Manager CUSTOM TEMPLATE sandbox code (not a Custom HTML tag).
// Create a template in GTM and paste this into its Code editor.
// Permissions:
//   access_globals: read only, key "xtyresConsent".
//   access_consent: read/write for the four consent types below.
// Triggers on its tag:
//   Consent Initialization - All Pages; and Custom Event "xtyres_consent_update".
// This tag manages consent only. It does not send analytics or advertising events.
const copyFromWindow = require('copyFromWindow');
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');
const types = ['analytics_storage', 'ad_storage', 'ad_user_data', 'ad_personalization'];
const state = copyFromWindow('xtyresConsent') || {};
const defaults = {};
const update = {};
for (let i = 0; i < types.length; i++) {
  const type = types[i];
  defaults[type] = 'denied';
  update[type] = state[type] === 'granted' ? 'granted' : 'denied';
}
setDefaultConsentState(defaults);
updateConsentState(update);
data.gtmOnSuccess();
