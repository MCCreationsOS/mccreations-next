import { IComment, IContentDoc } from "@/app/api/types"

/** First image in a comment's HTML, used as the picture for a Moment */
export function firstImage(html: string): string | undefined {
    return html?.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1]
}

/** Comment HTML as plain text, for short previews (the API already sanitizes the HTML) */
export function plainText(html: string): string {
    return (html ?? "")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<\/(p|div|li|h\d)>/gi, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
        .trim()
}

/** Handles of everyone credited on the creation, for the Creator label */
export function creatorHandles(creation: IContentDoc): string[] {
    return [creation.owner, ...(creation.creators ?? []).map((c) => c.handle)].filter((h): h is string => !!h)
}

export function isCreator(comment: Pick<IComment, "handle">, handles: string[]) {
    return !!comment.handle && handles.includes(comment.handle)
}
