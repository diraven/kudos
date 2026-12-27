// UI strings in English, Czech, German, Polish and Ukrainian. Badge text itself is never translated.
// Names go after a colon or a fixed phrase, so they stay in the form people typed them
// (no vocative, no gendered past tense).

export const LANGS = { en: 'English', cs: 'Čeština', de: 'Deutsch', pl: 'Polski', uk: 'Українська' };
const LOCALES = { en: 'en-GB', cs: 'cs-CZ', de: 'de-DE', pl: 'pl-PL', uk: 'uk-UA' };
const STORE = 'kudos-lang';

const STRINGS = {
  en: {
    whyLink: 'Why?', whyTitle: 'Why', close: 'Close',
    kicker: 'Kudos unlocked!',
    'label.common': 'Common kudos', 'label.uncommon': 'Uncommon kudos', 'label.rare': 'Rare kudos', 'label.epic': 'Epic kudos', 'label.legendary': 'Legendary kudos', 'label.unique': 'Unique kudos',
    unlockedBy: 'Unlocked by {name}', from: 'from {name}', fromStart: 'From {name}', signedBy: 'Signed by {name}',
    docTitle: '{title} · Kudos', builderTitle: 'Kudos · Make kudos',
    tagline: 'Make game-style kudos for yourself or someone who earned them, and share them as a link.',
    defaultTitle: 'First Steps', defaultDesc: 'Open the site and make your first kudos.',
    'field.t': 'Title', 'field.d': 'Description', 'field.i': 'Icon', 'field.r': 'Rarity', 'field.to': 'For whom', 'field.by': 'From whom', 'field.on': 'When', 'field.k': 'Key',
    descHint: 'What they did, in a line or two.', pickIcon: 'Pick an icon', iconHint: 'One emoji, or up to two letters.',
    moreEmoji: 'More emoji', searchEmoji: 'Search emoji', noEmoji: 'Nothing found',
    emojiTitle: 'Kudos · Emoji', emojiHeading: 'Emoji', emojiIntro: 'Click an emoji to copy it, then paste it where you need it.', emojiCopied: '{emoji} copied',
    'emoji.g0': 'Smileys & emotion', 'emoji.g1': 'People & body', 'emoji.g3': 'Animals & nature', 'emoji.g4': 'Food & drink', 'emoji.g5': 'Travel & places', 'emoji.g6': 'Activities', 'emoji.g7': 'Objects', 'emoji.g8': 'Symbols', 'emoji.g9': 'Flags',
    editHint: 'Tap any part of the card to change it.',
    linkAria: 'Link to the kudos',
    copyLink: 'Copy link', copyEmbed: 'Copy embed code', download: 'Download image', open: 'Open', makeOne: 'Make one',
    linkCopied: 'Link copied', embedCopied: 'Embed code copied', copyFailed: "Couldn't copy. Select the text and copy it by hand.",
    footer: 'Kudos live only in their links. Nothing is stored or tracked.', donate: '💙💛 Donate to Come Back Alive', whyThanks: "Kudos is free and its source is open. If it made your day, donate to Come Back Alive (Повернись живим), a Ukrainian foundation that helps Ukraine's defenders.", source: 'Source', language: 'Language',
    cantOpen: 'These kudos won’t open', readFailed: 'Something went wrong reading this link.', failed: 'Something went wrong.',
    'err.broken_link': 'Broken link.', 'err.too_big': 'These kudos are too big.', 'err.broken_badge': 'Broken kudos.',
    'err.not_text': 'Field "{field}" must be text.', 'err.no_title': 'The kudos need a title.', 'err.too_long': 'Field "{field}" is longer than {max} characters.',
    'err.bad_icon': 'The icon is one emoji or up to two letters.', 'err.bad_tier': 'Unknown rarity "{tier}".', 'err.bad_date': 'The date must look like 2026, 2026-12 or 2026-12-13.',
    'err.bad_key_id': 'Broken key id.', 'err.link_too_long': 'This link is too long.', 'err.newer_version': 'These kudos were made by a newer version of the site.',
    'err.unsigned': "These kudos aren't signed, so they aren't real.", 'err.unknown_key': "These kudos are signed with a key the site doesn't know.",
    'err.no_crypto': "This browser can't check signatures yet. Try an up-to-date Chrome, Firefox or Safari.", 'err.bad_signature': 'The signature on these kudos is not verified.',
  },
  cs: {
    whyLink: 'Proč?', whyTitle: 'Proč', close: 'Zavřít',
    kicker: 'Kudos odemčeno!',
    'label.common': 'Běžné kudos', 'label.uncommon': 'Neobvyklé kudos', 'label.rare': 'Vzácné kudos', 'label.epic': 'Epické kudos', 'label.legendary': 'Legendární kudos', 'label.unique': 'Unikátní kudos',
    unlockedBy: 'Odemčeno: {name}', from: 'uděluje: {name}', fromStart: 'Uděluje: {name}', signedBy: 'Podepsáno: {name}',
    docTitle: '{title} · Kudos', builderTitle: 'Kudos · Vytvoř kudos',
    tagline: 'Vytvoř herní kudos pro sebe nebo pro někoho, kdo si ho zasloužil, a pošli ho jako odkaz.',
    defaultTitle: 'První krůčky', defaultDesc: 'Otevři stránku a vytvoř svoje první kudos.',
    'field.t': 'Název', 'field.d': 'Popis', 'field.i': 'Ikona', 'field.r': 'Vzácnost', 'field.to': 'Komu', 'field.by': 'Od koho', 'field.on': 'Kdy', 'field.k': 'Klíč',
    descHint: 'Co se povedlo, v jedné dvou větách.', pickIcon: 'Vyber ikonu', iconHint: 'Jeden emoji, nebo až dvě písmena.',
    moreEmoji: 'Další emoji', searchEmoji: 'Hledat emoji', noEmoji: 'Nic nenalezeno',
    emojiTitle: 'Kudos · Emoji', emojiHeading: 'Emoji', emojiIntro: 'Klikni na emoji, zkopíruje se, a vlož ho, kam potřebuješ.', emojiCopied: '{emoji} zkopírováno',
    'emoji.g0': 'Smajlíci a emoce', 'emoji.g1': 'Lidé a tělo', 'emoji.g3': 'Zvířata a příroda', 'emoji.g4': 'Jídlo a pití', 'emoji.g5': 'Cestování a místa', 'emoji.g6': 'Aktivity', 'emoji.g7': 'Předměty', 'emoji.g8': 'Symboly', 'emoji.g9': 'Vlajky',
    editHint: 'Klepni na kteroukoli část karty a změň ji.',
    linkAria: 'Odkaz na kudos',
    copyLink: 'Kopírovat odkaz', copyEmbed: 'Kopírovat kód pro vložení', download: 'Stáhnout obrázek', open: 'Otevřít', makeOne: 'Vytvořit vlastní',
    linkCopied: 'Odkaz zkopírován', embedCopied: 'Kód zkopírován', copyFailed: 'Nepodařilo se zkopírovat. Označ text a zkopíruj ho ručně.',
    footer: 'Kudos žijí jen ve svých odkazech. Nic se neukládá ani nesleduje.', donate: '💙💛 Přispěj na Vrať se živý', whyThanks: 'Kudos je zdarma a jeho zdrojový kód je otevřený. Jestli ti udělal radost, přispěj ukrajinské nadaci Vrať se živý (Повернись живим), která pomáhá obráncům Ukrajiny.', source: 'Zdrojový kód', language: 'Jazyk',
    cantOpen: 'Tohle kudos nejde otevřít', readFailed: 'Při čtení odkazu se něco pokazilo.', failed: 'Něco se pokazilo.',
    'err.broken_link': 'Poškozený odkaz.', 'err.too_big': 'Tohle kudos je moc velké.', 'err.broken_badge': 'Poškozené kudos.',
    'err.not_text': 'Pole „{field}“ musí být text.', 'err.no_title': 'Kudos potřebuje název.', 'err.too_long': 'Pole „{field}“ je delší než {max} znaků.',
    'err.bad_icon': 'Ikona je jeden emoji, nebo až dvě písmena.', 'err.bad_tier': 'Neznámá vzácnost „{tier}“.', 'err.bad_date': 'Datum musí vypadat jako 2026, 2026-12 nebo 2026-12-13.',
    'err.bad_key_id': 'Poškozené ID klíče.', 'err.link_too_long': 'Tenhle odkaz je moc dlouhý.', 'err.newer_version': 'Tohle kudos vzniklo v novější verzi stránky.',
    'err.unsigned': 'Tohle kudos není podepsané, takže není pravé.', 'err.unknown_key': 'Kudos je podepsané klíčem, který stránka nezná.',
    'err.no_crypto': 'Tenhle prohlížeč zatím neumí ověřit podpisy. Zkus aktuální Chrome, Firefox nebo Safari.', 'err.bad_signature': 'Podpis tohoto kudos není ověřený.',
  },
  de: {
    whyLink: 'Warum?', whyTitle: 'Warum', close: 'Schließen',
    kicker: 'Kudos freigeschaltet!',
    'label.common': 'Gewöhnliches Kudos', 'label.uncommon': 'Ungewöhnliches Kudos', 'label.rare': 'Seltenes Kudos', 'label.epic': 'Episches Kudos', 'label.legendary': 'Legendäres Kudos', 'label.unique': 'Einzigartiges Kudos',
    unlockedBy: 'Freigeschaltet von {name}', from: 'von {name}', fromStart: 'Von {name}', signedBy: 'Signiert von {name}',
    docTitle: '{title} · Kudos', builderTitle: 'Kudos · Kudos erstellen',
    tagline: 'Erstelle Kudos wie im Spiel für dich oder für jemanden, der sie verdient hat, und teile sie als Link.',
    defaultTitle: 'Erste Schritte', defaultDesc: 'Öffne die Seite und erstelle deine ersten Kudos.',
    'field.t': 'Titel', 'field.d': 'Beschreibung', 'field.i': 'Symbol', 'field.r': 'Seltenheit', 'field.to': 'Für wen', 'field.by': 'Von wem', 'field.on': 'Wann', 'field.k': 'Schlüssel',
    descHint: 'Was geschafft wurde, in ein, zwei Sätzen.', pickIcon: 'Symbol wählen', iconHint: 'Ein Emoji oder bis zu zwei Buchstaben.',
    moreEmoji: 'Mehr Emojis', searchEmoji: 'Emoji suchen', noEmoji: 'Nichts gefunden',
    emojiTitle: 'Kudos · Emojis', emojiHeading: 'Emojis', emojiIntro: 'Klick auf ein Emoji, um es zu kopieren, und füg es ein, wo du es brauchst.', emojiCopied: '{emoji} kopiert',
    'emoji.g0': 'Smileys & Emotionen', 'emoji.g1': 'Menschen & Körper', 'emoji.g3': 'Tiere & Natur', 'emoji.g4': 'Essen & Trinken', 'emoji.g5': 'Reisen & Orte', 'emoji.g6': 'Aktivitäten', 'emoji.g7': 'Objekte', 'emoji.g8': 'Symbole', 'emoji.g9': 'Flaggen',
    editHint: 'Tippe auf einen Teil der Karte, um ihn zu ändern.',
    linkAria: 'Link zum Kudos',
    copyLink: 'Link kopieren', copyEmbed: 'Einbettungscode kopieren', download: 'Bild herunterladen', open: 'Öffnen', makeOne: 'Eigenen erstellen',
    linkCopied: 'Link kopiert', embedCopied: 'Einbettungscode kopiert', copyFailed: 'Kopieren hat nicht geklappt. Markiere den Text und kopiere ihn von Hand.',
    footer: 'Kudos leben nur in ihren Links. Nichts wird gespeichert oder verfolgt.', donate: '💙💛 Für Come Back Alive spenden', whyThanks: 'Kudos ist kostenlos und der Quellcode offen. Wenn es dir den Tag versüßt hat, spende an Come Back Alive (Повернись живим), eine ukrainische Stiftung, die die Verteidiger der Ukraine unterstützt.', source: 'Quellcode', language: 'Sprache',
    cantOpen: 'Dieses Kudos lässt sich nicht öffnen', readFailed: 'Beim Lesen des Links ist etwas schiefgelaufen.', failed: 'Etwas ist schiefgelaufen.',
    'err.broken_link': 'Kaputter Link.', 'err.too_big': 'Dieses Kudos ist zu groß.', 'err.broken_badge': 'Kaputtes Kudos.',
    'err.not_text': 'Das Feld „{field}“ muss Text sein.', 'err.no_title': 'Das Kudos braucht einen Titel.', 'err.too_long': 'Das Feld „{field}“ ist länger als {max} Zeichen.',
    'err.bad_icon': 'Das Symbol ist ein Emoji oder bis zu zwei Buchstaben.', 'err.bad_tier': 'Unbekannte Seltenheit „{tier}“.', 'err.bad_date': 'Das Datum muss wie 2026, 2026-12 oder 2026-12-13 aussehen.',
    'err.bad_key_id': 'Kaputte Schlüssel-ID.', 'err.link_too_long': 'Dieser Link ist zu lang.', 'err.newer_version': 'Dieses Kudos stammt aus einer neueren Version der Seite.',
    'err.unsigned': 'Dieses Kudos ist nicht signiert, also ist es nicht echt.', 'err.unknown_key': 'Dieses Kudos ist mit einem Schlüssel signiert, den die Seite nicht kennt.',
    'err.no_crypto': 'Dieser Browser kann noch keine Signaturen prüfen. Versuch ein aktuelles Chrome, Firefox oder Safari.', 'err.bad_signature': 'Die Signatur dieses Kudos ist nicht verifiziert.',
  },
  pl: {
    whyLink: 'Dlaczego?', whyTitle: 'Dlaczego', close: 'Zamknij',
    kicker: 'Kudos odblokowany!',
    'label.common': 'Pospolity kudos', 'label.uncommon': 'Niepospolity kudos', 'label.rare': 'Rzadki kudos', 'label.epic': 'Epicki kudos', 'label.legendary': 'Legendarny kudos', 'label.unique': 'Unikatowy kudos',
    unlockedBy: 'Odblokowano: {name}', from: 'przyznaje: {name}', fromStart: 'Przyznaje: {name}', signedBy: 'Podpisano: {name}',
    docTitle: '{title} · Kudos', builderTitle: 'Kudos · Stwórz kudos',
    tagline: 'Stwórz kudos jak z gry dla siebie albo dla kogoś, kto na niego zasłużył, i udostępnij go jako link.',
    defaultTitle: 'Pierwsze kroki', defaultDesc: 'Otwórz stronę i stwórz swój pierwszy kudos.',
    'field.t': 'Tytuł', 'field.d': 'Opis', 'field.i': 'Ikona', 'field.r': 'Rzadkość', 'field.to': 'Komu', 'field.by': 'Od kogo', 'field.on': 'Kiedy', 'field.k': 'Klucz',
    descHint: 'Co się udało, w jednym lub dwóch zdaniach.', pickIcon: 'Wybierz ikonę', iconHint: 'Jedno emoji albo maksymalnie dwie litery.',
    moreEmoji: 'Więcej emoji', searchEmoji: 'Szukaj emoji', noEmoji: 'Nic nie znaleziono',
    emojiTitle: 'Kudos · Emoji', emojiHeading: 'Emoji', emojiIntro: 'Kliknij emoji, żeby je skopiować, i wklej tam, gdzie potrzebujesz.', emojiCopied: '{emoji} skopiowano',
    'emoji.g0': 'Buźki i emocje', 'emoji.g1': 'Ludzie i ciało', 'emoji.g3': 'Zwierzęta i natura', 'emoji.g4': 'Jedzenie i picie', 'emoji.g5': 'Podróże i miejsca', 'emoji.g6': 'Aktywności', 'emoji.g7': 'Przedmioty', 'emoji.g8': 'Symbole', 'emoji.g9': 'Flagi',
    editHint: 'Stuknij dowolną część karty, żeby ją zmienić.',
    linkAria: 'Link do kudosa',
    copyLink: 'Kopiuj link', copyEmbed: 'Kopiuj kod do osadzenia', download: 'Pobierz obrazek', open: 'Otwórz', makeOne: 'Stwórz własne',
    linkCopied: 'Link skopiowany', embedCopied: 'Kod skopiowany', copyFailed: 'Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie.',
    footer: 'Kudosy żyją tylko w swoich linkach. Nic nie jest zapisywane ani śledzone.', donate: '💙💛 Wesprzyj Wróć żywy', whyThanks: 'Kudos jest darmowe, a jego kod jest otwarty. Jeśli poprawiło ci dzień, wesprzyj ukraińską fundację Wróć żywy (Повернись живим), która pomaga obrońcom Ukrainy.', source: 'Kod źródłowy', language: 'Język',
    cantOpen: 'Nie da się otworzyć tego kudosa', readFailed: 'Coś poszło nie tak przy odczycie linku.', failed: 'Coś poszło nie tak.',
    'err.broken_link': 'Uszkodzony link.', 'err.too_big': 'Ten kudos jest za duży.', 'err.broken_badge': 'Uszkodzony kudos.',
    'err.not_text': 'Pole „{field}” musi być tekstem.', 'err.no_title': 'Kudos potrzebuje tytułu.', 'err.too_long': 'Pole „{field}” jest dłuższe niż {max} znaków.',
    'err.bad_icon': 'Ikona to jedno emoji albo maksymalnie dwie litery.', 'err.bad_tier': 'Nieznana rzadkość „{tier}”.', 'err.bad_date': 'Data musi wyglądać jak 2026, 2026-12 lub 2026-12-13.',
    'err.bad_key_id': 'Uszkodzony identyfikator klucza.', 'err.link_too_long': 'Ten link jest za długi.', 'err.newer_version': 'Ten kudos powstał w nowszej wersji strony.',
    'err.unsigned': 'Ten kudos nie jest podpisany, więc nie jest prawdziwy.', 'err.unknown_key': 'Kudos jest podpisany kluczem, którego strona nie zna.',
    'err.no_crypto': 'Ta przeglądarka nie umie jeszcze sprawdzać podpisów. Spróbuj aktualnego Chrome’a, Firefoksa lub Safari.', 'err.bad_signature': 'Podpis tego kudosa nie jest zweryfikowany.',
  },
  uk: {
    whyLink: 'Чому?', whyTitle: 'Чому', close: 'Закрити',
    kicker: 'Кудос відкрито!',
    'label.common': 'Звичайний кудос', 'label.uncommon': 'Незвичайний кудос', 'label.rare': 'Рідкісний кудос', 'label.epic': 'Епічний кудос', 'label.legendary': 'Легендарний кудос', 'label.unique': 'Унікальний кудос',
    unlockedBy: 'Відкрито: {name}', from: 'вручає: {name}', fromStart: 'Вручає: {name}', signedBy: 'Підписано: {name}',
    docTitle: '{title} · Kudos', builderTitle: 'Kudos · Створи кудос',
    tagline: 'Створи ігровий кудос для себе чи для того, хто його заслужив, і поділися ним як посиланням.',
    defaultTitle: 'Перші кроки', defaultDesc: 'Відкрий сайт і створи свій перший кудос.',
    'field.t': 'Назва', 'field.d': 'Опис', 'field.i': 'Іконка', 'field.r': 'Рідкість', 'field.to': 'Кому', 'field.by': 'Від кого', 'field.on': 'Коли', 'field.k': 'Ключ',
    descHint: 'Що вдалося, одним-двома реченнями.', pickIcon: 'Обери іконку', iconHint: 'Один емодзі або до двох літер.',
    moreEmoji: 'Більше емодзі', searchEmoji: 'Шукати емодзі', noEmoji: 'Нічого не знайдено',
    emojiTitle: 'Kudos · Емодзі', emojiHeading: 'Емодзі', emojiIntro: 'Натисни на емодзі, щоб скопіювати, і встав його, куди треба.', emojiCopied: '{emoji} скопійовано',
    'emoji.g0': 'Смайлики та емоції', 'emoji.g1': 'Люди й тіло', 'emoji.g3': 'Тварини й природа', 'emoji.g4': 'Їжа й напої', 'emoji.g5': 'Подорожі й місця', 'emoji.g6': 'Дозвілля', 'emoji.g7': 'Предмети', 'emoji.g8': 'Символи', 'emoji.g9': 'Прапори',
    editHint: 'Торкнися будь-якої частини картки, щоб її змінити.',
    linkAria: 'Посилання на кудос',
    copyLink: 'Скопіювати посилання', copyEmbed: 'Скопіювати код для вставки', download: 'Завантажити зображення', open: 'Відкрити', makeOne: 'Створити своє',
    linkCopied: 'Посилання скопійовано', embedCopied: 'Код скопійовано', copyFailed: 'Не вдалося скопіювати. Виділи текст і скопіюй вручну.',
    footer: 'Кудоси живуть лише у своїх посиланнях. Нічого не зберігається і не відстежується.', donate: '💙💛 Задонатити «Повернись живим»', whyThanks: 'Kudos безкоштовний, а його код відкритий. Якщо він тебе порадував, задонать фонду «Повернись живим», який допомагає захисникам України.', source: 'Код', language: 'Мова',
    cantOpen: 'Цей кудос не відкривається', readFailed: 'Під час читання посилання щось пішло не так.', failed: 'Щось пішло не так.',
    'err.broken_link': 'Пошкоджене посилання.', 'err.too_big': 'Цей кудос завеликий.', 'err.broken_badge': 'Пошкоджений кудос.',
    'err.not_text': 'Поле «{field}» має бути текстом.', 'err.no_title': 'Кудосу потрібна назва.', 'err.too_long': 'Поле «{field}» довше за {max} символів.',
    'err.bad_icon': 'Іконка — це один емодзі або до двох літер.', 'err.bad_tier': 'Невідома рідкість «{tier}».', 'err.bad_date': 'Дата має виглядати як 2026, 2026-12 або 2026-12-13.',
    'err.bad_key_id': 'Пошкоджений ідентифікатор ключа.', 'err.link_too_long': 'Це посилання задовге.', 'err.newer_version': 'Цей кудос створено новішою версією сайту.',
    'err.unsigned': 'Цей кудос не підписаний, тож він не справжній.', 'err.unknown_key': 'Кудос підписано ключем, якого сайт не знає.',
    'err.no_crypto': 'Цей браузер поки не вміє перевіряти підписи. Спробуй актуальний Chrome, Firefox або Safari.', 'err.bad_signature': 'Підпис цього кудоса не підтверджено.',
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
