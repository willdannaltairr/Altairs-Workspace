import { playerEndpoint, requestHeaders, toContext } from './clients.js';
import { HttpError, combineSignals, readTextBounded } from './http.js';
import { assertVideoId } from './url.js';

const PLAYER_RESPONSE_MAX_BYTES = 8 * 1024 * 1024;
const PLAYER_TIMEOUT_MS = 12_000;

export function buildPlayerBody({ client, locale, videoId, visitorData, signatureTimestamp, poToken }) {
    const needsPlaybackContext = client.useSignatureTimestamp || client.isEmbedded;
    return {
        context: toContext(client, locale, visitorData),
        videoId,
        playbackContext: needsPlaybackContext
            ? {
                  contentPlaybackContext: {
                      html5Preference: client.useMusicPlayerEndpoint ? undefined : 'HTML5_PREF_WANTS',
                      signatureTimestamp: client.useSignatureTimestamp ? signatureTimestamp : undefined,
                  },
              }
            : undefined,
        serviceIntegrityDimensions: poToken ? { poToken } : undefined,
        contentCheckOk: true,
        racyCheckOk: true,
        videoCheckOk: client.useMusicPlayerEndpoint ? undefined : true,
    };
}

/** POST /youtubei/v1/player as the given client and return the parsed JSON response. */
export async function requestPlayer({
    fetch: fetchImpl,
    client,
    locale,
    videoId,
    visitorData,
    signatureTimestamp,
    poToken,
    signal,
}) {
    assertVideoId(videoId);
    const body = buildPlayerBody({ client, locale, videoId, visitorData, signatureTimestamp, poToken });
    const response = await fetchImpl(`${playerEndpoint(client)}?prettyPrint=false`, {
        method: 'POST',
        headers: requestHeaders(client, locale, visitorData),
        body: JSON.stringify(body),
        redirect: 'error',
        signal: combineSignals(signal, PLAYER_TIMEOUT_MS),
    });
    if (!response.ok) {
        await response.body?.cancel();
        throw new HttpError(`player:${client.clientName}`, response.status);
    }
    return JSON.parse(await readTextBounded(response, PLAYER_RESPONSE_MAX_BYTES));
}

const AGE_REASONS = ['confirm your age', 'age-restricted', 'age restricted', 'age verification'];
const UNAVAILABLE_REASONS = ['video unavailable', 'not available', 'private video', 'has been removed'];
const UNAVAILABLE_STATUSES = new Set(['ERROR', 'UNPLAYABLE', 'VIDEO_UNAVAILABLE', 'LIVE_STREAM_OFFLINE']);

/** Maps a `playabilityStatus` to a terminal failure kind, or null when the response is playable. */
export function classifyPlayability(playabilityStatus) {
    const status = String(playabilityStatus?.status ?? '').toUpperCase();
    if (status === 'OK') return null;
    const reason = String(playabilityStatus?.reason ?? '').toLowerCase();
    const ageGate =
        status === 'AGE_CHECK_REQUIRED' ||
        status === 'AGE_VERIFICATION_REQUIRED' ||
        status === 'CONTENT_CHECK_REQUIRED' ||
        AGE_REASONS.some((text) => reason.includes(text));
    if (ageGate) return 'AGE_RESTRICTED';
    if (UNAVAILABLE_STATUSES.has(status) || UNAVAILABLE_REASONS.some((text) => reason.includes(text))) {
        return 'UNAVAILABLE';
    }
    return 'NO_PLAYABLE_STREAM';
}
