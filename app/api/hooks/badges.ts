import useSWR from "swr"
import { fetchBadgeCatalog } from "../badges"
import { useToken } from "./users"

/** The badge catalog, with the signed-in user's progress when there's a token */
export const useBadgeCatalog = () => {
    const { token } = useToken()
    // The token is part of the key so one account's progress never shows for another
    const { data, isLoading, mutate } = useSWR(['badges', token], ([, token]) => fetchBadgeCatalog(token || undefined))
    return { catalog: data, isLoading, refresh: () => mutate() }
}
