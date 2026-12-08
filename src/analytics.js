// Sends custom events to GA4 (G-9YDL8GTKBR, loaded through Google Tag Manager).
// Uses the gtag command format on the shared dataLayer, so no GTM changes are needed.
// send_to is required: the Google tag is configured inside GTM, so an event
// without an explicit target is queued but never sent.
// Never send names, departments or other personal data here.
const GA_ID = 'G-9YDL8GTKBR';

export function track(eventName, params = {}) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  const gtag = function () { window.dataLayer.push(arguments); };
  gtag('event', eventName, { ...params, send_to: GA_ID });
}
