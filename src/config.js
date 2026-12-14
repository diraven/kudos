export default {
  // Where the site lives; links and embed codes are built from it.
  baseUrl: 'https://kudos.diraven.com/',
  source: 'https://github.com/diraven/kudos',
  // Optional donation link shown in the builder's footer; empty hides it.
  // Donation page per UI language; others get `en`. Leave empty to hide the links.
  donate: { en: 'https://savelife.in.ua/en/donate-en/', uk: 'https://savelife.in.ua/donate' },
  // Public keys that may sign badges (Ed25519, raw 32 bytes, base64url); `url` links the owner's name and logo.
  keys: [
    { id: 'diraven-1', owner: 'DiRaven', url: 'https://github.com/diraven', publicKey: 'HR5-jbiztVmOY2_0N7XbQha2Ffk_ikEPd6J-ZAFwwDs' },
  ],
};
