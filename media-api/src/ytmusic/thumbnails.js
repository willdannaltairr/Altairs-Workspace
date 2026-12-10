const GOOGLE_IMAGE_DOMAINS = ['googleusercontent.com', 'ggpht.com'];
// Tokens of the "=w120-h120-l90-rj" / "=s48-c-k-no" suffix that carry the requested size.
const SIZE_TOKEN = /^[whs]\d+$/;

function isGoogleImageHost(hostname) {
    return GOOGLE_IMAGE_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

/**
 * Rewrites the size suffix of a Google image URL to a square of `size` pixels, keeping every
 * other option of the suffix (crop, quality). URLs of other hosts, or without such a suffix,
 * come back unchanged.
 */
export function resizeThumbnail(url, size) {
    const pixels = Math.round(size);
    if (typeof url !== 'string' || !Number.isFinite(pixels) || pixels <= 0) return url;
    let parsed;
    try {
        parsed = new URL(url);
    } catch {
        return url;
    }
    const cut = url.lastIndexOf('=');
    if (!isGoogleImageHost(parsed.hostname) || parsed.search !== '' || parsed.hash !== '' || cut < 0) return url;

    const tokens = url.slice(cut + 1).split('-');
    if (!tokens.some((token) => SIZE_TOKEN.test(token))) return url;
    const resized = tokens.map((token) => (SIZE_TOKEN.test(token) ? `${token[0]}${pixels}` : token));
    return `${url.slice(0, cut + 1)}${resized.join('-')}`;
}

/** The smallest thumbnail at least `size` pixels wide, or the largest one when none is. */
export function pickThumbnail(thumbnails, size) {
    if (!Array.isArray(thumbnails) || thumbnails.length === 0) return null;
    const ascending = [...thumbnails].sort((a, b) => a.width - b.width);
    return ascending.find((thumbnail) => thumbnail.width >= size) ?? ascending.at(-1);
}
