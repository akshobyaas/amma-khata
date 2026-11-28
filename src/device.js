// A starting name for a phone at setup; the person can type over it.
export function guessDeviceName({ model = '', userAgent = '' } = {}) {
  if (model && model.trim()) return model.trim();
  if (/iPhone/i.test(userAgent)) return 'iPhone';
  if (/Android/i.test(userAgent)) return 'Android phone';
  if (/Windows/i.test(userAgent)) return 'Windows laptop';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return 'Mac';
  return 'This device';
}

// Asks Chrome for the model where it can (Android Chrome only), then guesses.
export async function detectDeviceName() {
  let model = '';
  try {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      ({ model = '' } = await navigator.userAgentData.getHighEntropyValues(['model']));
    }
  } catch {}
  return guessDeviceName({ model, userAgent: navigator.userAgent });
}
