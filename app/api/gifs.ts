'use client'
/**
 * KLIPY GIF API (https://docs.klipy.com/gifs-api).
 *
 * KLIPY's integration requirements say API requests and media loads must come from the user's browser,
 * not from our servers, so this runs client-side and the app key is public by design (it's passed
 * through `env` in next.config.js). Rate limits and content blocking are managed in the KLIPY Partner Panel.
 */

const BASE = `https://api.klipy.com/api/v1/${process.env.KLIPY_API_KEY}/gifs`

/** Results are filtered for a young audience; KLIPY accepts off, low, medium or high */
const CONTENT_FILTER = 'high'

type GifFile = { url: string, width: number, height: number, size: number }
type GifFormats = { gif: GifFile, webp: GifFile, jpg: GifFile, mp4: GifFile, webm: GifFile }

export type Gif = {
    id: number,
    slug: string,
    title: string,
    file: { hd: GifFormats, md: GifFormats, sm: GifFormats, xs: GifFormats },
    tags: string[],
    type: string,
    blur_preview: string,
}

export type GifPage = { gifs: Gif[], hasNext: boolean }

type KlipyResponse = {
    result: boolean,
    data: { data: Gif[], current_page: number, per_page: number, has_next: boolean }
}

/**
 * A stable, anonymous id for this browser. KLIPY uses it to personalise results and recent GIFs;
 * it carries no personal data.
 */
function customerId() {
    const KEY = 'klipy_customer_id'
    try {
        let id = localStorage.getItem(KEY)
        if (!id) {
            id = crypto.randomUUID()
            localStorage.setItem(KEY, id)
        }
        return id
    } catch {
        return ''
    }
}

/** "en-US" → "us", the country code KLIPY expects */
function klipyLocale(locale: string) {
    return (locale.split('-')[1] ?? locale).toLowerCase()
}

/**
 * Trending GIFs when `query` is empty, otherwise search results. Results must be shown in the order
 * KLIPY returns them.
 */
export async function fetchGifs(query: string, page: number, locale: string): Promise<GifPage> {
    const params = new URLSearchParams({
        page: String(page),
        per_page: '24',
        customer_id: customerId(),
        locale: klipyLocale(locale),
        content_filter: CONTENT_FILTER,
    })
    const q = query.trim()
    if (q) params.set('q', q)

    const response = await fetch(`${BASE}/${q ? 'search' : 'trending'}?${params}`)
    if (!response.ok) throw new Error(`KLIPY request failed (${response.status})`)
    const body = await response.json() as KlipyResponse
    return { gifs: body.data?.data ?? [], hasNext: body.data?.has_next ?? false }
}

/** Tell KLIPY a GIF was used, which improves its ranking and the user's recents. Fire and forget. */
export function registerGifShare(slug: string, query: string) {
    fetch(`${BASE}/share/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_id: customerId(), q: query.trim() }),
    }).catch(() => { /* analytics only */ })
}

/** True for media served by KLIPY, which must show the KLIPY watermark wherever it's displayed */
export function isKlipyUrl(src: string) {
    try {
        const { hostname } = new URL(src)
        return hostname === 'klipy.com' || hostname.endsWith('.klipy.com')
    } catch {
        return false
    }
}

const KLIPY_IMG = /<img\b[^>]*\bsrc="https?:\/\/(?:[\w-]+\.)*klipy\.com\/[^"]*"[^>]*>/gi

/**
 * Wraps every KLIPY GIF in saved rich-text HTML in a `.klipy-gif` span, which overlays the KLIPY
 * watermark (see globals.css). Done when displaying rather than saving, so the stored HTML stays plain.
 */
export function watermarkKlipyGifs(html: string) {
    return html.replace(KLIPY_IMG, (img) => `<span class="klipy-gif">${img}</span>`)
}
