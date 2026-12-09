'use client'

// Usually this would be private, but KLIPY requires requests to be made from the user's browser
const BASE = `https://api.klipy.com/api/v1/${process.env.KLIPY_API_KEY}/gifs`

// Well this is a Minecraft site after all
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

// Transforms the locale to the format KLIPY expects
function klipyLocale(locale: string) {
    return (locale.split('-')[1] ?? locale).toLowerCase()
}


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

export function registerGifShare(slug: string, query: string) {
    fetch(`${BASE}/share/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_id: customerId(), q: query.trim() }),
    }).catch(() => { /* analytics only */ })
}

export function isKlipyUrl(src: string) {
    try {
        const { hostname } = new URL(src)
        return hostname === 'klipy.com' || hostname.endsWith('.klipy.com')
    } catch {
        return false
    }
}

const KLIPY_IMG = /<img\b[^>]*\bsrc="https?:\/\/(?:[\w-]+\.)*klipy\.com\/[^"]*"[^>]*>/gi

// Some trickery to watermark KLIPY GIFs
export function watermarkKlipyGifs(html: string) {
    return html?.replace(KLIPY_IMG, (img) => `<span class="klipy-gif">${img}</span>`)
}
