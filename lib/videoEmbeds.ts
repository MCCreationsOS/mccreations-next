/**
 * Video embeds in rich text.
 *
 * Saved HTML never contains an iframe (the API's sanitizer strips them, and an arbitrary iframe in
 * user content would be unsafe anyway). The editor saves a placeholder instead:
 *
 *   <div class="video-embed" data-video-provider="youtube" data-video-id="dQw4w9WgXcQ" ...>
 *     <a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">...</a>
 *   </div>
 *
 * and `renderVideoEmbeds` turns it into an iframe when the HTML is shown. The iframe's src is built
 * here from an allowlisted provider and a validated id; nothing from the saved HTML goes into it
 * directly. Anywhere that doesn't run it (emails, old clients) still shows a working link.
 */

export type VideoProvider = "youtube" | "vimeo"

export interface VideoRef {
    provider: VideoProvider
    id: string
    /** Start time in seconds */
    start?: number
    /** Vimeo's private hash for unlisted videos */
    hash?: string
    /** YouTube Shorts are 9:16 */
    portrait?: boolean
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/
const VIMEO_ID = /^\d{1,12}$/
const VIMEO_HASH = /^[0-9a-f]{6,24}$/i
const MAX_START = 24 * 60 * 60

export const PROVIDER_NAMES: Record<VideoProvider, string> = { youtube: "YouTube", vimeo: "Vimeo" }

/** "90", "90s", "1m30s", "1h2m3s" → seconds */
function parseTime(value: string | null): number | undefined {
    if (!value) return undefined
    let seconds: number
    if (/^\d+$/.test(value)) {
        seconds = parseInt(value)
    } else {
        const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
        if (!match || !match[0]) return undefined
        seconds = (parseInt(match[1] ?? "0") * 3600) + (parseInt(match[2] ?? "0") * 60) + parseInt(match[3] ?? "0")
    }
    return seconds > 0 && seconds <= MAX_START ? seconds : undefined
}

/** Checks a ref is something we'd embed. Every ref is checked before it becomes an iframe */
export function validVideo(ref: Partial<VideoRef> | null | undefined): ref is VideoRef {
    if (!ref) return false
    if (ref.start !== undefined && !(Number.isInteger(ref.start) && ref.start > 0 && ref.start <= MAX_START)) return false
    if (ref.provider === "youtube") return !!ref.id && YOUTUBE_ID.test(ref.id) && ref.hash === undefined
    if (ref.provider === "vimeo") return !!ref.id && VIMEO_ID.test(ref.id) && (ref.hash === undefined || VIMEO_HASH.test(ref.hash)) && !ref.portrait
    return false
}

/**
 * The video a link points at, from the forms people copy: watch pages, share links, Shorts,
 * embed URLs and Vimeo pages (including unlisted ones). Anything else is null.
 */
export function parseVideoUrl(input: string): VideoRef | null {
    let url: URL
    try {
        const trimmed = input.trim()
        url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    } catch {
        return null
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "")
    const path = url.pathname.split("/").filter(Boolean)

    let ref: Partial<VideoRef> | null = null
    if (host === "youtu.be") {
        ref = { provider: "youtube", id: path[0] }
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
        if (path[0] === "watch") ref = { provider: "youtube", id: url.searchParams.get("v") ?? undefined }
        else if (["shorts", "embed", "live", "v"].includes(path[0] ?? "")) ref = { provider: "youtube", id: path[1], portrait: path[0] === "shorts" || undefined }
    } else if (host === "vimeo.com" || host === "player.vimeo.com") {
        // vimeo.com/123, vimeo.com/123/abcdef (unlisted), vimeo.com/channels/x/123, player.vimeo.com/video/123?h=abcdef
        const index = path.findIndex((part) => VIMEO_ID.test(part))
        if (index >= 0) {
            const hash = url.searchParams.get("h") ?? (VIMEO_HASH.test(path[index + 1] ?? "") ? path[index + 1] : undefined)
            ref = { provider: "vimeo", id: path[index], hash: hash ?? undefined }
        }
    }
    if (!ref) return null

    const start = ref.provider === "youtube"
        ? parseTime(url.searchParams.get("t") ?? url.searchParams.get("start"))
        : parseTime(url.hash.match(/t=([\dhms]+)/)?.[1] ?? null)
    if (start) ref.start = start
    return validVideo(ref) ? ref : null
}

/** The iframe src. Only call with a ref that passed `validVideo` */
export function videoEmbedSrc(ref: VideoRef) {
    if (ref.provider === "youtube") {
        // The privacy-enhanced domain: no tracking cookies until the visitor presses play
        return `https://www.youtube-nocookie.com/embed/${ref.id}${ref.start ? `?start=${ref.start}` : ""}`
    }
    const params = new URLSearchParams({ dnt: "1" })
    if (ref.hash) params.set("h", ref.hash)
    return `https://player.vimeo.com/video/${ref.id}?${params}${ref.start ? `#t=${ref.start}s` : ""}`
}

/** A link to the video on its own site */
export function videoWatchUrl(ref: VideoRef) {
    if (ref.provider === "youtube") {
        return ref.portrait ? `https://www.youtube.com/shorts/${ref.id}` : `https://www.youtube.com/watch?v=${ref.id}${ref.start ? `&t=${ref.start}s` : ""}`
    }
    return `https://vimeo.com/${ref.id}${ref.hash ? `/${ref.hash}` : ""}${ref.start ? `#t=${ref.start}s` : ""}`
}

export type VideoAlign = "left" | "center" | "right"

/** Attributes for the saved placeholder; `videoFromAttributes` reads them back */
export function videoAttributes(ref: VideoRef, align?: VideoAlign): Record<string, string> {
    const attrs: Record<string, string> = {
        "class": "video-embed",
        "data-video-provider": ref.provider,
        "data-video-id": ref.id,
    }
    if (ref.start) attrs["data-video-start"] = String(ref.start)
    if (ref.hash) attrs["data-video-hash"] = ref.hash
    if (ref.portrait) attrs["data-video-portrait"] = "true"
    if (align && align !== "left") attrs["data-video-align"] = align
    return attrs
}

export function videoFromAttributes(get: (name: string) => string | null | undefined): { ref: VideoRef, align?: VideoAlign } | null {
    const start = get("data-video-start")
    const ref: Partial<VideoRef> = {
        provider: get("data-video-provider") as VideoProvider,
        id: get("data-video-id") ?? undefined,
        start: start ? Number(start) : undefined,
        hash: get("data-video-hash") ?? undefined,
        portrait: get("data-video-portrait") === "true" || undefined,
    }
    if (!validVideo(ref)) return null
    const align = get("data-video-align")
    return { ref, align: align === "center" || align === "right" ? align : undefined }
}

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** The iframe markup shown for a video, in saved content and in the editor's preview alike */
export function videoIframeAttributes(ref: VideoRef) {
    return {
        src: videoEmbedSrc(ref),
        title: `${PROVIDER_NAMES[ref.provider]} video`,
        loading: "lazy",
        allow: "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
        allowFullScreen: true,
        // YouTube refuses to play embeds that don't send at least the origin
        referrerPolicy: "strict-origin-when-cross-origin",
        sandbox: "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox",
    } as const
}

function embedHtml(ref: VideoRef, align?: VideoAlign) {
    const iframe = videoIframeAttributes(ref)
    const classes = ["video-embed", ref.portrait && "video-embed--portrait", align && `video-embed--${align}`].filter(Boolean).join(" ")
    return `<div class="${classes}"><iframe src="${escape(iframe.src)}" title="${escape(iframe.title)}" loading="lazy" allow="${iframe.allow}" allowfullscreen referrerpolicy="${iframe.referrerPolicy}" sandbox="${iframe.sandbox}"></iframe></div>`
}

/** One placeholder: an opening div carrying data-video-provider, up to its (non-nested) closing tag */
const PLACEHOLDER = /<div\b([^>]*\bdata-video-provider=[^>]*)>[\s\S]*?<\/div>/gi
const ATTRIBUTE = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

const unescape = (value: string) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")

/**
 * Turns video placeholders in saved HTML into players. Placeholders that don't check out are left
 * alone, so they stay plain links. Works on the server and in the browser (it's string-based).
 */
export function renderVideoEmbeds(html: string) {
    if (!html || !html.includes("data-video-provider")) return html
    return html.replace(PLACEHOLDER, (whole, attributes: string) => {
        const attrs = new Map<string, string>()
        for (const [, name, double, single] of attributes.matchAll(ATTRIBUTE)) attrs.set(name.toLowerCase(), unescape(double ?? single ?? ""))
        const video = videoFromAttributes((name) => attrs.get(name))
        return video ? embedHtml(video.ref, video.align) : whole
    })
}
