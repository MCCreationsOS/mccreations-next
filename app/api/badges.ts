import { IBadgeCatalog } from "./types"

/**
 * Every badge, how rare each level is and, with a token, the caller's progress on all of them
 * (including badges they haven't earned yet).
 */
export async function fetchBadgeCatalog(authorization?: string): Promise<IBadgeCatalog | undefined> {
    try {
        const response = await fetch(`${process.env.DATA_URL}/badges`, {
            headers: authorization ? { 'Authorization': authorization } : undefined,
            cache: 'no-store'
        })
        if (!response.ok) return undefined
        return await response.json()
    } catch (e) {
        console.error("API fetch error! `fetchBadgeCatalog` Is it running?: " + e)
        return undefined
    }
}
