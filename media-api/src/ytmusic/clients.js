import { acceptLanguageHeader } from './locale.js';

export const USER_AGENT_WEB = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0';
const TV_USER_AGENT =
    'Mozilla/5.0 (ChromiumStylePlatform) Cobalt/25.lts.30.1034943-gold ' +
    '(unlike Gecko), Unknown_TV_Unknown_0/Unknown (Unknown, Unknown)';

const ORIGIN_WWW = 'https://www.youtube.com';
const ORIGIN_MUSIC = 'https://music.youtube.com';

/**
 * Client identities the extractor can impersonate. Values mirror InnerTubeX v0.11.7
 * (`YouTubeClient.kt`); YouTube changes what each one accepts without notice.
 */
export const CLIENTS = Object.freeze({
    VISIONOS_0_1: {
        id: 'VISIONOS_0_1',
        clientName: 'VISIONOS',
        clientVersion: '0.1',
        clientId: '101',
        userAgent:
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 ' +
            '(KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        osName: 'VISION_OS',
        osVersion: '1.3',
        deviceMake: 'Apple',
        deviceModel: 'RealityDevice14,1',
        platform: 'MOBILE',
        useMusicPlayerEndpoint: true,
    },
    ANDROID_VR_1_43_32: {
        id: 'ANDROID_VR_1_43_32',
        clientName: 'ANDROID_VR',
        clientVersion: '1.43.32',
        clientId: '28',
        userAgent:
            'com.google.android.apps.youtube.vr.oculus/1.43.32 ' +
            '(Linux; U; Android 12; en_US; Quest 3; Build/SQ3A.220605.009.A1; Cronet/107.0.5284.2)',
        osName: 'Android',
        osVersion: '12',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        androidSdkVersion: '32',
        includeUserAgentInContext: true,
        useMusicPlayerEndpoint: true,
    },
    ANDROID_VR_1_61_48: {
        id: 'ANDROID_VR_1_61_48',
        clientName: 'ANDROID_VR',
        clientVersion: '1.61.48',
        clientId: '28',
        userAgent:
            'com.google.android.apps.youtube.vr.oculus/1.61.48 ' +
            '(Linux; U; Android 12; en_US; Quest 3; Build/SQ3A.220605.009.A1; Cronet/132.0.6808.3)',
        osName: 'Android',
        osVersion: '12',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        androidSdkVersion: '32',
        includeUserAgentInContext: true,
        useMusicPlayerEndpoint: true,
    },
    WEB_REMIX: {
        id: 'WEB_REMIX',
        clientName: 'WEB_REMIX',
        clientVersion: '1.20260707.12.00',
        clientId: '67',
        userAgent: USER_AGENT_WEB,
        useSignatureTimestamp: true,
        useWebPoTokens: true,
    },
    TVHTML5: {
        id: 'TVHTML5',
        clientName: 'TVHTML5',
        clientVersion: '7.20260707.07.00',
        clientId: '7',
        userAgent: TV_USER_AGENT,
        useSignatureTimestamp: true,
        useWebPoTokens: true,
        includeUserAgentInContext: true,
    },
});

/** Clients that work without a PO token or the player cipher, in the order they are tried. */
export const TOKENLESS_ORDER = Object.freeze(['VISIONOS_0_1']);

/** Clients that need a GVS PO token and `n`/signature solving. */
export const WEB_ORDER = Object.freeze(['WEB_REMIX', 'TVHTML5']);

const BOUNDED_RANGE_CLIENTS = new Set(['ANDROID_VR', 'IOS', 'TVHTML5_SIMPLY']);
const CHUNKED_RANGE_CLIENTS = new Set(['ANDROID_VR', 'TVHTML5_SIMPLY']);

export const requiresBoundedRange = (client) => BOUNDED_RANGE_CLIENTS.has(client.clientName);

export const rangeChunkSize = (client) => (CHUNKED_RANGE_CLIENTS.has(client.clientName) ? 512 * 1024 : 1024 * 1024);

export function toContext(client, locale, visitorData) {
    const context = {
        client: {
            clientName: client.clientName,
            clientVersion: client.clientVersion,
            userAgent: client.includeUserAgentInContext ? client.userAgent : undefined,
            osName: client.osName,
            osVersion: client.osVersion,
            deviceMake: client.deviceMake,
            deviceModel: client.deviceModel,
            androidSdkVersion: client.androidSdkVersion,
            platform: client.platform,
            gl: locale.gl || undefined,
            hl: locale.hl,
            visitorData: visitorData ?? undefined,
        },
        request: { internalExperimentFlags: [], useSsl: true },
        user: { lockedSafetyMode: false },
    };
    return context;
}

/** Native-style clients reach the music host for `player` only; WEB_REMIX uses it for every endpoint. */
function endpointOrigin(client, endpoint = 'player') {
    const musicPlayer = endpoint === 'player' && client.useMusicPlayerEndpoint;
    return musicPlayer || client.clientName === 'WEB_REMIX' ? ORIGIN_MUSIC : ORIGIN_WWW;
}

export function apiEndpoint(client, endpoint) {
    return `${endpointOrigin(client, endpoint)}/youtubei/v1/${endpoint}`;
}

export function playerEndpoint(client) {
    return apiEndpoint(client, 'player');
}

export function requestHeaders(client, locale, visitorData) {
    const origin = endpointOrigin(client);
    const headers = {
        'Content-Type': 'application/json',
        'X-Goog-Api-Format-Version': '1',
        'X-YouTube-Client-Name': client.clientId,
        'X-YouTube-Client-Version': client.clientVersion,
        Origin: origin,
        'X-Origin': origin,
        Referer: `${origin}/`,
        'Accept-Language': acceptLanguageHeader(locale),
        'User-Agent': client.userAgent,
    };
    if (visitorData) headers['X-Goog-Visitor-Id'] = visitorData;
    return headers;
}

/**
 * Headers for the media request itself. Native-style clients send none of their own;
 * web clients must look like the page that minted the URL.
 */
export function mediaHeaders(client, locale) {
    if (['ANDROID_VR', 'VISIONOS', 'TVHTML5_SIMPLY'].includes(client.clientName)) return {};
    const headers = {
        'User-Agent': client.userAgent,
        Accept: '*/*',
        'Accept-Language': acceptLanguageHeader(locale),
    };
    if (client.clientName === 'WEB_REMIX') {
        headers.Referer = `${ORIGIN_MUSIC}/`;
        headers.Origin = ORIGIN_MUSIC;
    }
    return headers;
}
