import useSWRInfinite from "swr/infinite";
import { useLocale } from "next-intl";
import { fetchGifs, GifPage } from "../gifs";

export type { Gif } from "../gifs";

/**
 * Trending GIFs for an empty query, search results otherwise, a page at a time.
 * Pass `enabled: false` to avoid fetching until the picker is opened (KLIPY test keys are rate limited).
 */
export function useGifs(query: string, enabled = true) {
    const locale = useLocale()
    const { data, error, isLoading, isValidating, size, setSize } = useSWRInfinite<GifPage>(
        (index, previous: GifPage | null) => {
            if (!enabled || (previous && !previous.hasNext)) return null
            return ['gifs', query.trim(), index + 1, locale]
        },
        ([, q, page, l]: [string, string, number, string]) => fetchGifs(q, page, l),
        { revalidateOnFocus: false, revalidateFirstPage: false },
    )

    return {
        gifs: data?.flatMap((page) => page.gifs) ?? [],
        hasMore: data?.[data.length - 1]?.hasNext ?? false,
        loadMore: () => setSize(size + 1),
        isLoading,
        isLoadingMore: isValidating && !!data && data.length < size,
        error,
    }
}
