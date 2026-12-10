// language, then optional script (4 letters) and region (2 letters or 3 digits); extensions and variants are ignored.
const LANGUAGE_TAG = /^([a-z]{2,8})(?:[-_][a-z]{4})?(?:[-_]([a-z]{2}|\d{3}))?(?:[-_]|$)/i;

/** Language and region of a BCP-47 tag. Intl.Locale where the runtime has it, else a plain parse. */
export function parseLanguageTag(tag) {
    if (typeof Intl.Locale === 'function') {
        try {
            const locale = new Intl.Locale(tag);
            return { language: locale.language, region: locale.region };
        } catch {
            // Fall through to the manual parse.
        }
    }
    const match = LANGUAGE_TAG.exec(tag);
    if (!match) throw new RangeError(`Incorrect locale information provided: ${tag}`);
    return { language: match[1].toLowerCase(), region: match[2]?.toUpperCase() };
}

/**
 * Content locale. Defaults come from the system locale; nothing is hardcoded.
 * `gl` is empty when the system locale has no region.
 */
export function systemLocale() {
    const tag = Intl.DateTimeFormat().resolvedOptions().locale;
    const { language, region } = parseLanguageTag(tag);
    return { hl: language, gl: region ?? '' };
}

export function acceptLanguageHeader({ hl, gl }) {
    const languageTag = hl.replaceAll('_', '-');
    const regionalTag = languageTag.includes('-') || gl === '' ? languageTag : `${languageTag}-${gl}`;
    const fallback = languageTag.split('-')[0];
    return regionalTag === fallback ? regionalTag : `${regionalTag},${fallback};q=0.9`;
}
