import * as WebBrowser from 'expo-web-browser';

/** Hosted on GitHub Pages from the repo root (privacy.html). */
export const PRIVACY_URL = 'https://dminond.github.io/feeding-tracker/privacy.html';
/** Apple's standard licensed application EULA; fine for both stores until there's a custom one. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export function openLink(url: string) {
  return WebBrowser.openBrowserAsync(url).catch(console.warn);
}
