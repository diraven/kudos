// How much sync gives away. The size of one collection is MAX_BYTES in src/secret.js, and how many saves
// a minute it gets is in wrangler.jsonc. Cloudflare's free database allows 100,000 rows written a day, and a save writes up to four.
export default {
  // one collection, a day
  saves: 300,
  // one network (an IPv4 address or an IPv6 /64), a day
  newPerNetwork: 20,
  savesPerNetwork: 2_000,
  // the whole site, a day
  siteSaves: 20_000,
  siteNew: 500,
  siteBytes: 40 * 1024 * 1024,
  // a collection nobody opened for this long is deleted; the sync dialog says two years
  keepMonths: 24,
};
