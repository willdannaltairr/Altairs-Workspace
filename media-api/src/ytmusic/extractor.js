import { CLIENTS, TOKENLESS_ORDER, WEB_ORDER, mediaHeaders, rangeChunkSize, requiresBoundedRange } from './clients.js';
import { fetchPlayerConfig } from './config.js';
import { codecsOf, isAudio, normalizeFormat, selectBestAudioFormat } from './formats.js';
import { contentLengthOf } from './media-http.js';
import { classifyPlayability, requestPlayer } from './player.js';
import { Session } from './session.js';
import { ExtractedStream, StreamResolveError } from './stream.js';
import {
    assertVideoId,
    hasNParameter,
    isAllowedMediaUrl,
    generateClientPlaybackNonce,
    streamExpiry,
    withClientPlaybackNonce,
    withPoToken,
} from './url.js';

const TERMINAL_REASONS = new Set(['UNAVAILABLE', 'AGE_RESTRICTED']);

/**
 * Resolves a video ID to a playable audio stream.
 *
 * Mirrors InnerTubeExtractor: impersonate a client, call /player, choose the best
 * audio format, then make its URL usable (cipher, PO token, nonce). Clients are
 * tried one after another; the first playable one wins.
 */
export class StreamExtractor {
    #fetch;
    #session;
    #tokenProvider;
    #cipher;
    #defaultClients;
    #configs = new Map();

    /** Pass the `session` a MusicCatalog uses to share its visitor ID; `locale` then comes from that session. */
    constructor({ fetch: fetchImpl = globalThis.fetch, locale, session = null, tokenProvider = null, cipher = null, clients } = {}) {
        this.#fetch = fetchImpl;
        this.#session = session ?? new Session({ fetch: fetchImpl, locale });
        this.#tokenProvider = tokenProvider;
        this.#cipher = cipher;
        this.#defaultClients = clients ?? [...TOKENLESS_ORDER, ...(tokenProvider && cipher ? WEB_ORDER : [])];
    }

    async extract(videoId, { audioQuality = 'auto', clients = this.#defaultClients, signal } = {}) {
        assertVideoId(videoId);
        const attempts = [];
        let terminal = null;
        try {
            await this.#session.ensureVisitorData(signal);
        } catch (cause) {
            throw new StreamResolveError('NETWORK', 'Unable to fetch stream data from YouTube.', { attempts, cause });
        }

        for (const id of clients) {
            const client = CLIENTS[id];
            if (!client) throw new RangeError(`Unknown client: ${id}`);
            const skipped = this.#skipReason(client);
            if (skipped) {
                attempts.push({ client: id, outcome: skipped });
                continue;
            }
            try {
                const outcome = await this.#extractWithClient(client, videoId, audioQuality, signal);
                if (outcome.stream) return outcome.stream;
                attempts.push({ client: id, outcome: outcome.failure });
                if (TERMINAL_REASONS.has(outcome.failure)) terminal = outcome.failure;
            } catch (error) {
                if (signal?.aborted) throw error;
                attempts.push({ client: id, outcome: `error: ${error.message}` });
            }
        }

        const allFailed = attempts.length > 0 && attempts.every((attempt) => attempt.outcome.startsWith('error'));
        throw new StreamResolveError(
            terminal ?? (allFailed ? 'NETWORK' : 'NO_PLAYABLE_STREAM'),
            terminal ? 'This track is unavailable.' : 'No playable stream found for this track.',
            { attempts },
        );
    }

    #skipReason(client) {
        if (client.useWebPoTokens && !this.#tokenProvider) return 'skipped: needs a PO token provider';
        if ((client.useSignatureTimestamp || client.useWebPoTokens) && !this.#cipher) return 'skipped: needs a cipher';
        return null;
    }

    async #playerConfig(videoId, signal) {
        if (!this.#configs.has(videoId)) {
            const pending = fetchPlayerConfig({ fetch: this.#fetch, locale: this.#session.locale, videoId, signal });
            this.#configs.set(videoId, pending);
            pending.catch(() => this.#configs.delete(videoId));
        }
        return this.#configs.get(videoId);
    }

    async #extractWithClient(client, videoId, audioQuality, signal) {
        const config = client.useSignatureTimestamp ? await this.#playerConfig(videoId, signal) : null;
        const response = await requestPlayer({
            fetch: this.#fetch,
            client,
            locale: this.#session.locale,
            videoId,
            visitorData: this.#session.visitorData,
            signatureTimestamp: config?.signatureTimestamp,
            signal,
        });

        const failure = classifyPlayability(response.playabilityStatus);
        if (failure) return { failure };
        const streamingData = response.streamingData;
        if (!streamingData) return { failure: 'NO_PLAYABLE_STREAM' };

        const formats = [...(streamingData.formats ?? []), ...(streamingData.adaptiveFormats ?? [])]
            .map(normalizeFormat)
            .filter(isAudio);
        const resolved = await this.#chooseUrl(formats, audioQuality, config?.playerUrl, client, videoId);
        if (!resolved) return { failure: 'NO_PLAYABLE_STREAM' };

        const { format } = resolved;
        const url = withClientPlaybackNonce(resolved.url, generateClientPlaybackNonce());
        if (!isAllowedMediaUrl(url)) return { failure: 'NO_PLAYABLE_STREAM' };

        const headers = mediaHeaders(client, this.#session.locale);
        const boundedRange = requiresBoundedRange(client);
        const contentLength = format.contentLength ?? (await contentLengthOf(this.#fetch, url, headers, signal));
        if (boundedRange && contentLength === null) return { failure: 'NO_PLAYABLE_STREAM' };

        const durationMs = Number(format.approxDurationMs) || Number(response.videoDetails?.lengthSeconds) * 1000 || null;
        return {
            stream: new ExtractedStream({
                videoId,
                url,
                headers,
                loudnessDb: response.playerConfig?.audioConfig?.loudnessDb ?? format.loudnessDb,
                expiresAt: streamExpiry(url, Number(streamingData.expiresInSeconds)),
                contentLength,
                itag: format.itag,
                mimeType: format.mimeType.split(';')[0].trim(),
                codecs: codecsOf(format.mimeType),
                bitrate: format.bitrate,
                sampleRate: format.audioSampleRate,
                durationSeconds: durationMs ? Math.round(durationMs / 1000) : null,
                title: response.videoDetails?.title ?? null,
                author: response.videoDetails?.author ?? null,
                clientName: client.clientName,
                profileId: client.id,
                requireBoundedRange: boundedRange,
                rangeChunkSizeBytes: rangeChunkSize(client),
            }),
        };
    }

    /**
     * Picks the best format whose URL can be made playable. Formats that would need a
     * cipher the host did not provide are dropped (fail closed) rather than returned broken.
     */
    async #chooseUrl(formats, audioQuality, playerUrl, client, videoId) {
        const remaining = [...formats];
        for (;;) {
            const format = selectBestAudioFormat(remaining, audioQuality, { requireUrl: false });
            if (!format) return null;
            remaining.splice(remaining.indexOf(format), 1);
            let url = await this.#directUrl(format, playerUrl);
            if (!url) continue;
            if (client.useWebPoTokens) {
                const token = await this.#tokenProvider.getPoToken({
                    videoId,
                    visitorData: this.#session.visitorData,
                    client: client.id,
                });
                url = withPoToken(url, token);
            }
            return { format, url };
        }
    }

    async #directUrl(format, playerUrl) {
        let url = format.url ?? null;
        const signatureCipher = format.signatureCipher ?? format.cipher;
        if (!url && signatureCipher) {
            url = this.#cipher ? await this.#cipher.deobfuscateSignatureCipher(signatureCipher, { playerUrl }) : null;
        }
        if (url && hasNParameter(url)) {
            url = this.#cipher ? await this.#cipher.transformN(url, { playerUrl }) : null;
        }
        return url;
    }
}
