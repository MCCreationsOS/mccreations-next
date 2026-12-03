'use client'
/**
 * Styled building blocks for the Community section, matching the site's blocky look:
 * bg-card panels with a dark 2px border (like Card.tsx / button-shadow), dark icon chips and
 * solid uppercase labels, blue stars like Rating.tsx.
 */
import { useEffect, useState } from "react"
import { Bug, EyeOff, HelpCircle, Lightbulb, MessageSquare, Sparkles, Star, ThumbsUp } from "lucide-react"
import { useFormatter, useNow, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { likeComment } from "@/app/api/community"
import { useCreator, useToken } from "@/app/api/hooks/users"
import { CommentKind } from "@/app/api/types"

/** Raised panel: light top-left edge, dark bottom-right edge */
export const PANEL = "relative bg-card border-2 border-gray-950 shadow-[inset_2px_2px_0_0_rgba(255,255,255,0.08),inset_-2px_-2px_0_0_rgba(0,0,0,0.3)]"
/** Sunken well, like an inventory slot: for replies, inputs and quotes */
export const WELL = "bg-black/30 border-2 border-gray-950"
/** Small raised block, used for reactions and tabs */
export const BLOCK = "border-2 border-gray-950 bg-secondary"

export const KIND_STYLE: Record<CommentKind, { icon: typeof Bug, color: string }> = {
    chat:   { icon: MessageSquare, color: "text-sky-300" },
    moment: { icon: Sparkles,      color: "text-amber-300" },
    help:   { icon: HelpCircle,    color: "text-violet-300" },
    bug:    { icon: Bug,           color: "text-orange-300" },
    idea:   { icon: Lightbulb,     color: "text-emerald-300" },
}

/** Square avatar: the user's icon if they have an account, otherwise their initial on a colour */
export function McAvatar({ name, handle, size = 40, creator }: { name: string, handle?: string, size?: number, creator?: boolean }) {
    const { creator: user } = useCreator(handle || undefined)
    const hue = [...(name || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
    return (
        <div aria-hidden className={cn("shrink-0 grid place-items-center font-brand text-black/70 border-2 overflow-hidden", creator ? "border-primary" : "border-gray-950")}
            style={{ width: size, height: size, fontSize: size * 0.45, background: `hsl(${hue} 45% 58%)` }}>
            {user?.iconURL
                ? <img src={user.iconURL} alt="" className="w-full h-full object-cover" />
                : (name || "?")[0]?.toUpperCase()}
        </div>
    )
}

/** Dark chip with an icon, like the marketplace's content-type chips */
export function Chip({ children, className, title }: { children: React.ReactNode, className?: string, title?: string }) {
    return <span title={title} className={cn("inline-flex items-center gap-1 bg-black/40 px-1.5 py-0.5 text-xs whitespace-nowrap", className)}>{children}</span>
}

/** Solid uppercase label, like the marketplace's sale tags */
export function Label({ children, tone }: { children: React.ReactNode, tone: "blue" | "green" | "gold" | "grey" }) {
    const tones = {
        blue: "bg-primary text-white",
        green: "bg-[#5DA130] text-black",
        gold: "bg-[#F5C242] text-black",
        grey: "bg-white/15 text-white",
    }
    return <span className={cn("inline-flex items-center gap-1 px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap", tones[tone])}>{children}</span>
}

export function KindChip({ kind }: { kind?: CommentKind }) {
    const t = useTranslations('Components.Creations.Page.Community')
    if (!kind || kind === "chat") return null
    const { icon: Icon, color } = KIND_STYLE[kind]
    return <Chip><Icon className={cn("w-3.5 h-3.5", color)} />{t(`Kinds.${kind}`)}</Chip>
}

export function BlueStars({ value, size = 14 }: { value: number, size?: number }) {
    return (
        <span className="inline-flex gap-px" aria-label={`${value}/5`}>
            {[1, 2, 3, 4, 5].map((i) => <Star key={i} style={{ width: size, height: size }} className={i <= value ? "fill-primary text-primary" : "text-white/25"} />)}
        </span>
    )
}

export function McSpoiler({ children, label }: { children: React.ReactNode, label?: string }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const [open, setOpen] = useState(false)
    if (open) return <>{children}</>
    return (
        <button type="button" onClick={() => setOpen(true)}
            className={cn(WELL, "w-full h-full text-left flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-white cursor-pointer bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.03)_0_8px,transparent_8px_16px)]")}>
            <EyeOff className="w-4 h-4" /> {label ?? t('spoiler_reveal')}
        </button>
    )
}

/** "5 minutes ago" style times. next-intl needs an explicit `now`; this one refreshes every minute */
export function useTimeAgo() {
    const format = useFormatter()
    const now = useNow({ updateInterval: 60_000 })
    return (date: number) => format.relativeTime(date, now)
}

const LIKED_KEY = "liked_comments"

function readLiked(): string[] {
    try { return JSON.parse(localStorage.getItem(LIKED_KEY) ?? "[]") } catch { return [] }
}

/**
 * The API only counts likes (there's no unlike), so remember liked comments in this browser
 * to stop the same person liking twice.
 */
export function LikeButton({ id, likes }: { id?: string, likes?: number }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const { token } = useToken()
    const [count, setCount] = useState(likes ?? 0)
    const [liked, setLiked] = useState(false)
    // Read after mount so the server and first client render match
    useEffect(() => { if (id && readLiked().includes(id)) setLiked(true) }, [id])
    const like = async () => {
        if (!id || liked) return
        setLiked(true)
        setCount((c) => c + 1)
        try { localStorage.setItem(LIKED_KEY, JSON.stringify([...readLiked(), id])) } catch { /* storage unavailable */ }
        if (!(await likeComment(id, token))) {
            setLiked(false)
            setCount((c) => c - 1)
        }
    }
    return (
        <button type="button" onClick={like} disabled={!id} aria-pressed={liked} aria-label={t('like')}
            className={cn(BLOCK, "inline-flex items-center gap-1.5 text-xs px-2 py-0.5 cursor-pointer hover:brightness-125", liked && "bg-primary/40 border-primary cursor-default")}>
            <ThumbsUp className="w-3.5 h-3.5" />{count > 0 && <span className="tabular-nums font-semibold">{count}</span>}
        </button>
    )
}
