/**
 * Hooks the host application supplies. Minting PO tokens needs a real browser
 * environment, so it stays outside this library, exactly as in InnerTubeX.
 *
 * TokenProvider: { getPoToken({ videoId, visitorData, client }) => Promise<string | null> }
 *   Returns the media (GVS) token bound to the video ID; web clients append it as `pot=`.
 *
 * Cipher: {
 *   transformN(url, { playerUrl }) => Promise<string | null>
 *   deobfuscateSignatureCipher(cipher, { playerUrl }) => Promise<string | null>
 * }
 *   Returns a playable URL, or null when the player script is unsupported (fail closed).
 */

/** Token provider backed by a token the caller already holds, e.g. from `YT_PO_TOKEN`. */
export function staticTokenProvider(token) {
    if (typeof token !== 'string' || token.trim() === '') throw new TypeError('PO token must be a non-empty string');
    return { getPoToken: async () => token };
}
