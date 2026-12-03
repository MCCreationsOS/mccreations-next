'use client'
/** Sidebar card that keeps the conversation visible above the fold and links down to the Community section */
import { MessageSquare } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { useComments } from "@/app/api/hooks/comments"
import { CollectionNames, IContentDoc, SortOptions } from "@/app/api/types"
import { cn } from "@/lib/utils"
import { McAvatar, WELL, useTimeAgo } from "./styles"
import { plainText } from "./utils"

export default function CommunityTeaser({ creation, collection }: { creation: IContentDoc, collection: CollectionNames }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const ago = useTimeAgo()
    // Same key as the Community section's discussion list, so SWR fetches it once
    const { comments, totalCount, isLoading } = useComments(creation.slug, collection, SortOptions.Newest)
    const latest = comments?.[0]
    const others = [...new Map((comments ?? []).slice(1).map((c) => [c.handle || c.username, c])).values()].slice(0, 5)

    return (
        <div className="bg-card border-gray-950 border-2 p-5 w-full flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <h2 className="font-bold text-xl">{t('title')}</h2>
                {totalCount > 0 && <span className="text-xs text-muted-foreground">{t('threads', { count: totalCount })}</span>}
            </div>

            {latest ? (
                <a href="#community" className={cn(WELL, "block p-3 hover:border-white/20")}>
                    <div className="flex items-center gap-2">
                        <McAvatar name={latest.username} handle={latest.handle} size={24} />
                        <span className="font-bold text-sm truncate">{latest.username}</span>
                        <span className="text-xs text-muted-foreground shrink-0">{ago(latest.date)}</span>
                    </div>
                    <p className="text-sm mt-1.5 line-clamp-2 break-words">{latest.spoiler ? t('spoiler_reveal') : plainText(latest.comment)}</p>
                </a>
            ) : !isLoading && (
                <p className="text-sm text-muted-foreground">{t('Empty.discussion')}</p>
            )}

            {others.length > 0 && (
                <div className="flex -space-x-1.5">{others.map((c) => <McAvatar key={c._id} name={c.username} handle={c.handle} size={26} />)}</div>
            )}

            <Button asChild variant="secondary" className="w-full">
                <a href="#community"><span className="flex items-center gap-2 relative"><div className="w-4 h-4"><MessageSquare className="absolute top-2" /></div> {latest ? t('join') : t('start')}</span></a>
            </Button>
        </div>
    )
}
