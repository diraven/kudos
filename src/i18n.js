// UI strings in English, Czech and Ukrainian. Badge text itself is never translated.
// Names go after a colon or a fixed phrase, so they stay in the form people typed them
// (no vocative, no gendered past tense).

export const LANGS = { en: 'English', cs: 'Čeština', uk: 'Українська' };
const LOCALES = { en: 'en-GB', cs: 'cs-CZ', uk: 'uk-UA' };
const STORE = 'kudos-lang';

const STRINGS = {
  en: {
    whyLink: 'Why?', whyTitle: 'Why', close: 'Close',
    kicker: 'Achievement unlocked!',
    unlocked: 'Achievement unlocked',
    'tier.common': 'Common', 'tier.uncommon': 'Uncommon', 'tier.rare': 'Rare', 'tier.epic': 'Epic', 'tier.legendary': 'Legendary', 'tier.unique': 'Unique',
    'label.common': 'Common achievement', 'label.uncommon': 'Uncommon achievement', 'label.rare': 'Rare achievement', 'label.epic': 'Epic achievement', 'label.legendary': 'Legendary achievement', 'label.unique': 'Unique achievement',
    unlockedBy: 'Unlocked by {name}', from: 'from {name}', fromStart: 'From {name}', signedBy: '✓ Signed by {name}',
    docTitle: 'Achievement: {title} · Kudos', builderTitle: 'Kudos · Make an achievement',
    tagline: 'Make a game-style achievement for yourself or someone who earned it, and share it as a link.',
    defaultTitle: 'First Steps', defaultDesc: 'Open kudos and make your first achievement.',
    'field.t': 'Title', 'field.d': 'Description', 'field.i': 'Icon', 'field.r': 'Rarity', 'field.to': 'Unlocked by', 'field.by': 'From', 'field.on': 'When', 'field.k': 'Key',
    descHint: 'What they did, in a line or two.', pickIcon: 'Pick an icon', iconHint: 'One emoji, or up to two letters.',
    locked: 'Only {owner} can grant these', uniqueNote: 'Unique badges are signed and can only come from {owner}.', siteOwner: 'the site owner',
    theirName: 'Their name', yourName: 'Your name', dateHint: 'Optional: 2026, 2026-12 or 2026-12-13.',
    preview: 'Preview', linkAria: 'Link to the badge',
    copyLink: 'Copy link', copyEmbed: 'Copy embed code', download: 'Download image', open: 'Open', makeOne: 'Make one',
    linkCopied: 'Link copied', embedCopied: 'Embed code copied', copyFailed: "Couldn't copy. Select the text and copy it by hand.",
    footer: 'Badges live only in their links. Nothing is stored or tracked.', coffee: '☕ Buy me a coffee', source: 'Source', language: 'Language',
    cantOpen: 'This badge won’t open', readFailed: 'Something went wrong reading this link.', failed: 'Something went wrong.',
    'err.broken_link': 'Broken link.', 'err.too_big': 'This badge is too big.', 'err.broken_badge': 'Broken badge.',
    'err.not_text': 'Field "{field}" must be text.', 'err.no_title': 'The badge needs a title.', 'err.too_long': 'Field "{field}" is longer than {max} characters.',
    'err.bad_icon': 'The icon is one emoji or up to two letters.', 'err.bad_tier': 'Unknown rarity "{tier}".', 'err.bad_date': 'The date must look like 2026, 2026-12 or 2026-12-13.',
    'err.bad_key_id': 'Broken key id.', 'err.link_too_long': 'This link is too long.', 'err.newer_version': 'This badge was made by a newer version of kudos.',
    'err.unsigned': "This badge isn't signed, so it isn't real.", 'err.unknown_key': "This badge is signed with a key kudos doesn't know.",
    'err.no_crypto': "This browser can't check signatures yet. Try an up-to-date Chrome, Firefox or Safari.", 'err.bad_signature': "This badge's signature doesn't match. It was changed after signing.",
  },
  cs: {
    whyLink: 'Proč?', whyTitle: 'Proč', close: 'Zavřít',
    kicker: 'Úspěch odemčen!',
    unlocked: 'Úspěch odemčen',
    'tier.common': 'Běžný', 'tier.uncommon': 'Neobvyklý', 'tier.rare': 'Vzácný', 'tier.epic': 'Epický', 'tier.legendary': 'Legendární', 'tier.unique': 'Unikátní',
    'label.common': 'Běžný úspěch', 'label.uncommon': 'Neobvyklý úspěch', 'label.rare': 'Vzácný úspěch', 'label.epic': 'Epický úspěch', 'label.legendary': 'Legendární úspěch', 'label.unique': 'Unikátní úspěch',
    unlockedBy: 'Odemčeno: {name}', from: 'uděluje: {name}', fromStart: 'Uděluje: {name}', signedBy: '✓ Podepsáno: {name}',
    docTitle: 'Úspěch: {title} · Kudos', builderTitle: 'Kudos · Vytvoř úspěch',
    tagline: 'Vytvoř herní úspěch pro sebe nebo pro někoho, kdo si ho zasloužil, a pošli ho jako odkaz.',
    defaultTitle: 'První krůčky', defaultDesc: 'Otevři kudos a vytvoř svůj první úspěch.',
    'field.t': 'Název', 'field.d': 'Popis', 'field.i': 'Ikona', 'field.r': 'Vzácnost', 'field.to': 'Komu', 'field.by': 'Od koho', 'field.on': 'Kdy', 'field.k': 'Klíč',
    descHint: 'Co se povedlo, v jedné dvou větách.', pickIcon: 'Vyber ikonu', iconHint: 'Jeden emoji, nebo až dvě písmena.',
    locked: 'Tyhle může udělit jen {owner}', uniqueNote: 'Unikátní odznaky jsou podepsané a může je udělit jen {owner}.', siteOwner: 'majitel webu',
    theirName: 'Jméno', yourName: 'Tvoje jméno', dateHint: 'Nepovinné: 2026, 2026-12 nebo 2026-12-13.',
    preview: 'Náhled', linkAria: 'Odkaz na odznak',
    copyLink: 'Kopírovat odkaz', copyEmbed: 'Kopírovat kód pro vložení', download: 'Stáhnout obrázek', open: 'Otevřít', makeOne: 'Vytvořit vlastní',
    linkCopied: 'Odkaz zkopírován', embedCopied: 'Kód zkopírován', copyFailed: 'Nepodařilo se zkopírovat. Označ text a zkopíruj ho ručně.',
    footer: 'Odznaky žijí jen ve svých odkazech. Nic se neukládá ani nesleduje.', coffee: '☕ Kup mi kafe', source: 'Zdrojový kód', language: 'Jazyk',
    cantOpen: 'Tenhle odznak nejde otevřít', readFailed: 'Při čtení odkazu se něco pokazilo.', failed: 'Něco se pokazilo.',
    'err.broken_link': 'Poškozený odkaz.', 'err.too_big': 'Tenhle odznak je moc velký.', 'err.broken_badge': 'Poškozený odznak.',
    'err.not_text': 'Pole „{field}“ musí být text.', 'err.no_title': 'Odznak potřebuje název.', 'err.too_long': 'Pole „{field}“ je delší než {max} znaků.',
    'err.bad_icon': 'Ikona je jeden emoji, nebo až dvě písmena.', 'err.bad_tier': 'Neznámá vzácnost „{tier}“.', 'err.bad_date': 'Datum musí vypadat jako 2026, 2026-12 nebo 2026-12-13.',
    'err.bad_key_id': 'Poškozené ID klíče.', 'err.link_too_long': 'Tenhle odkaz je moc dlouhý.', 'err.newer_version': 'Tenhle odznak vznikl v novější verzi kudos.',
    'err.unsigned': 'Tenhle odznak není podepsaný, takže není pravý.', 'err.unknown_key': 'Odznak je podepsaný klíčem, který kudos nezná.',
    'err.no_crypto': 'Tenhle prohlížeč zatím neumí ověřit podpisy. Zkus aktuální Chrome, Firefox nebo Safari.', 'err.bad_signature': 'Podpis odznaku nesedí. Někdo ho po podepsání změnil.',
  },
  uk: {
    whyLink: 'Чому?', whyTitle: 'Чому', close: 'Закрити',
    kicker: 'Досягнення відкрито!',
    unlocked: 'Досягнення відкрито',
    'tier.common': 'Звичайне', 'tier.uncommon': 'Незвичайне', 'tier.rare': 'Рідкісне', 'tier.epic': 'Епічне', 'tier.legendary': 'Легендарне', 'tier.unique': 'Унікальне',
    'label.common': 'Звичайне досягнення', 'label.uncommon': 'Незвичайне досягнення', 'label.rare': 'Рідкісне досягнення', 'label.epic': 'Епічне досягнення', 'label.legendary': 'Легендарне досягнення', 'label.unique': 'Унікальне досягнення',
    unlockedBy: 'Відкрито: {name}', from: 'вручає: {name}', fromStart: 'Вручає: {name}', signedBy: '✓ Підписано: {name}',
    docTitle: 'Досягнення: {title} · Kudos', builderTitle: 'Kudos · Створи досягнення',
    tagline: 'Створи ігрове досягнення для себе чи для того, хто його заслужив, і поділися ним як посиланням.',
    defaultTitle: 'Перші кроки', defaultDesc: 'Відкрий kudos і створи своє перше досягнення.',
    'field.t': 'Назва', 'field.d': 'Опис', 'field.i': 'Іконка', 'field.r': 'Рідкість', 'field.to': 'Кому', 'field.by': 'Від кого', 'field.on': 'Коли', 'field.k': 'Ключ',
    descHint: 'Що вдалося, одним-двома реченнями.', pickIcon: 'Обери іконку', iconHint: 'Один емодзі або до двох літер.',
    locked: 'Такі може вручати лише {owner}', uniqueNote: 'Унікальні значки підписані, і вручати їх може лише {owner}.', siteOwner: 'власник сайту',
    theirName: "Ім'я", yourName: "Твоє ім'я", dateHint: "Необов'язково: 2026, 2026-12 або 2026-12-13.",
    preview: 'Перегляд', linkAria: 'Посилання на значок',
    copyLink: 'Скопіювати посилання', copyEmbed: 'Скопіювати код для вставки', download: 'Завантажити зображення', open: 'Відкрити', makeOne: 'Створити своє',
    linkCopied: 'Посилання скопійовано', embedCopied: 'Код скопійовано', copyFailed: 'Не вдалося скопіювати. Виділи текст і скопіюй вручну.',
    footer: 'Значки живуть лише у своїх посиланнях. Нічого не зберігається і не відстежується.', coffee: '☕ Пригости мене кавою', source: 'Код', language: 'Мова',
    cantOpen: 'Цей значок не відкривається', readFailed: 'Під час читання посилання щось пішло не так.', failed: 'Щось пішло не так.',
    'err.broken_link': 'Пошкоджене посилання.', 'err.too_big': 'Цей значок завеликий.', 'err.broken_badge': 'Пошкоджений значок.',
    'err.not_text': 'Поле «{field}» має бути текстом.', 'err.no_title': 'Значку потрібна назва.', 'err.too_long': 'Поле «{field}» довше за {max} символів.',
    'err.bad_icon': 'Іконка — це один емодзі або до двох літер.', 'err.bad_tier': 'Невідома рідкість «{tier}».', 'err.bad_date': 'Дата має виглядати як 2026, 2026-12 або 2026-12-13.',
    'err.bad_key_id': 'Пошкоджений ідентифікатор ключа.', 'err.link_too_long': 'Це посилання задовге.', 'err.newer_version': 'Цей значок створено новішою версією kudos.',
    'err.unsigned': 'Цей значок не підписаний, тож він не справжній.', 'err.unknown_key': 'Значок підписано ключем, якого kudos не знає.',
    'err.no_crypto': 'Цей браузер поки не вміє перевіряти підписи. Спробуй актуальний Chrome, Firefox або Safari.', 'err.bad_signature': 'Підпис значка не збігається. Його змінили після підписання.',
  },
};

function detect() {
  const asked = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang');
  if (asked in LANGS) return asked;
  try {
    const saved = localStorage.getItem(STORE);
    if (saved in LANGS) return saved;
  } catch { /* storage blocked: fall through */ }
  for (const tag of (typeof navigator !== 'undefined' && navigator.languages) || []) {
    const base = tag.toLowerCase().split('-')[0];
    if (base in LANGS) return base;
  }
  return 'en';
}

let lang = detect();

export const getLang = () => lang;
export const locale = () => LOCALES[lang];

export function setLang(next) {
  if (!(next in LANGS)) return;
  lang = next;
  try { localStorage.setItem(STORE, next); } catch { /* per-viewer nicety only */ }
}

export function t(key, params = {}) {
  const text = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? '');
}

// A BadgeError carries a code and params; show it in the current language.
export function errorText(error) {
  if (!error?.code) return t('failed');
  const params = { ...error.params };
  if (params.field) params.field = t(`field.${params.field}`);
  return t(`err.${error.code}`, params);
}

export function strings(code) {
  return STRINGS[code];
}

// The "Why?" text, paragraph by paragraph; **…** marks bold. English only for now: other languages fall back to it.
const WHY = {
  en: [
    'Kudos is for anyone having a hard time: low days, burnout, depression, or a plain "I did nothing this year" mood.',
    'Your brain has a habit of filing everything you\'ve done under "meh, not a big deal". A daily reminder of what you actually did helps push back: the big wins, the small ones, the ones you\'d never call achievements. Printed certificates never worked for me; my inner critic-accountant threw them out as "not real". A goofy game badge with a pun for a name and a shiny hexagon? Got right past him.',
    'So make some for yourself, keep them, and scroll through them on a grey day. Something like **Touch Grass** 🌿 (go for a walk while the couch was winning), **Inbox Hero** 📬 (answer the email you\'d been dodging for two weeks) or **Real Dinner** 🍳 (cook something instead of eating cereal over the sink).',
    'Or send one to somebody. Your friend, your significant other, your boss or a coworker. The one who finally fixed the office printer, answered the phone call they\'d been dreading all week, or kept the houseplant alive for a whole year. Let\'s spread a bit of happiness.',
  ],
};

// { lang, paragraphs }: the text in `code` if translated, else English.
export const why = (code = lang) => (WHY[code] ? { lang: code, paragraphs: WHY[code] } : { lang: 'en', paragraphs: WHY.en });
export const whyLangs = () => Object.keys(WHY);
