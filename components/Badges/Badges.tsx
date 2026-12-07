'use client'
import { useState } from "react"
import { useTranslations } from "next-intl"
import { ArrowRight, Award, Cog, Lock, Compass, Footprints, Ghost, Hammer, Map as MapIcon, MessageSquare, Palette, Puzzle, Star, Swords, Tent, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { IBadge } from "@/app/api/types"
import { useCreator } from "@/app/api/hooks/users"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Link } from "@/i18n/navigation"

/**
 * Icons for the `icon` names in the API's badge registry (Scaffolding: src/badges/registry.ts).
 * Unknown names fall back to a generic award icon, so a new badge shows up before it has one here.
 */
export const BADGE_ICONS: Record<string, LucideIcon> = {
    "message-square": MessageSquare,
    "star": Star,
    "compass": Compass,
    "hammer": Hammer,
    "map": MapIcon,
    "cog": Cog,
    "palette": Palette,
    "footprints": Footprints,
    "puzzle": Puzzle,
    "swords": Swords,
    "tent": Tent,
    "ghost": Ghost,
}

/**
 * Where to go to work on each badge. Badges without one just don't get a link.
 */
export const BADGE_LINKS: Record<string, string> = {
    "commenter": "/maps",
    "critic": "/maps",
    "explorer": "/maps",
    "creator": "/create",
    "mapper": "/maps",
    "tinkerer": "/datapacks",
    "decorator": "/resourcepacks",
    "parkour": "/maps?includeTags=parkour",
    "puzzler": "/maps?includeTags=puzzle",
    "adventurer": "/maps?includeTags=adventure",
    "survivalist": "/maps?includeTags=survival",
    "horror": "/maps?includeTags=horror",
}

/** Ore tiers by level; `id` is the name's key in Components.Badges.tiers */
export const TIERS = [
    { id: "copper", color: "#E07C4E", bg: "rgba(224,124,78,0.18)" },
    { id: "iron", color: "#D8DEE6", bg: "rgba(216,222,230,0.14)" },
    { id: "gold", color: "#F5C242", bg: "rgba(245,194,66,0.18)" },
    { id: "diamond", color: "#4AEDD9", bg: "rgba(74,237,217,0.16)" },
    { id: "netherite", color: "#B07CFF", bg: "rgba(176,124,255,0.2)" },
]

/** Not earned yet */
const LOCKED = { id: "locked", color: "#6B7280", bg: "rgba(107,114,128,0.12)" }

export function tierFor(level: number) {
    if (level < 1) return LOCKED
    return TIERS[Math.min(level, TIERS.length) - 1]
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
export function roman(level: number) {
    return ROMAN[level - 1] ?? String(level)
}

const SIZES = {
    sm: { box: 18, icon: 11 },
    md: { box: 24, icon: 14 },
    lg: { box: 40, icon: 22 },
    xl: { box: 64, icon: 36 },
    xxl: { box: 112, icon: 64 },
}
export type BadgeSize = keyof typeof SIZES

/** Badge strings with fallbacks for ids this build has no strings for yet */
export function useBadgeText() {
    const t = useTranslations('Components.Badges')
    return {
        t,
        name: (badge: Pick<IBadge, "id">) => t.has(`list.${badge.id}.name`) ? t(`list.${badge.id}.name`) : badge.id,
        stat: (badge: Pick<IBadge, "id" | "value">) => t.has(`list.${badge.id}.stat`) ? t(`list.${badge.id}.stat`, { count: badge.value }) : String(badge.value),
        /** How to earn it, e.g. "Download puzzle maps" */
        hint: (badge: Pick<IBadge, "id">) => t.has(`list.${badge.id}.hint`) ? t(`list.${badge.id}.hint`) : "",
        tier: (level: number) => t(`tiers.${tierFor(level).id}`),
    }
}

/** The badge art: its icon on its tier's colour, greyed out with a lock at level 0 */
export function BadgeTile({ badge, size, className }: { badge: Pick<IBadge, "icon" | "level">, size: BadgeSize, className?: string }) {
    const Icon = BADGE_ICONS[badge.icon] ?? Award
    const tier = tierFor(badge.level)
    const { box, icon } = SIZES[size]
    const locked = badge.level < 1
    return (
        <span className={cn("relative inline-grid place-items-center shrink-0 border-2 border-gray-950", className)}
            style={{ width: box, height: box, background: tier.bg }}>
            <Icon style={{ width: icon, height: icon, color: tier.color, opacity: locked ? 0.45 : 1 }} strokeWidth={2.5} />
            {locked && size !== "sm" && (
                <span className="absolute -bottom-1.5 -right-1.5 bg-gray-950 p-0.5 text-muted-foreground">
                    <Lock style={{ width: Math.max(8, icon / 3), height: Math.max(8, icon / 3) }} strokeWidth={3} />
                </span>
            )}
            {!locked && size !== "sm" && (
                <span className={cn("absolute -bottom-1.5 -right-1.5 bg-gray-950 px-0.5 font-extrabold tabular-nums", size === "xxl" ? "text-base px-1.5 leading-6" : size === "xl" ? "text-xs leading-4" : "text-[9px] leading-[11px]")} style={{ color: tier.color }}>
                    {roman(badge.level)}
                </span>
            )}
        </span>
    )
}

/**
 * How far along the current level is, from 0 to 1. Counts from the last level's threshold when
 * `thresholds` is known (so a fresh level starts empty), otherwise from zero.
 */
export function levelProgress(badge: IBadge, thresholds?: number[]) {
    if (!badge.next) return 1
    const from = thresholds && badge.level > 0 ? thresholds[badge.level - 1] ?? 0 : 0
    return Math.min(1, Math.max(0, (badge.value - from) / Math.max(1, badge.next - from)))
}

export function ProgressBar({ badge, thresholds, className }: { badge: IBadge, thresholds?: number[], className?: string }) {
    const pct = Math.round(levelProgress(badge, thresholds) * 100)
    // Colour it as the tier being worked towards, so the bar previews what's next
    const color = tierFor(badge.next ? badge.level + 1 : badge.level).color
    return (
        <div className={cn("h-2 bg-black/30 border-2 border-gray-950 box-content", className)}>
            <div className="h-full transition-[width] duration-700" style={{ width: `${pct}%`, background: color }} />
        </div>
    )
}

/** Name, level and progress towards the next level */
function BadgeDetails({ badge }: { badge: IBadge }) {
    const { t, name, stat, tier } = useBadgeText()
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
                <BadgeTile badge={badge} size="md" />
                <div className="min-w-0">
                    <p className="font-bold leading-tight">{name(badge)} {roman(badge.level)}</p>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{tier(badge.level)} · {t('level_of', { level: badge.level, max: badge.maxLevel })}</p>
                </div>
            </div>
            <p className="text-sm">{stat(badge)}</p>
            <ProgressBar badge={badge} />
            <p className="text-xs text-muted-foreground tabular-nums">
                {badge.next ? t('progress', { value: badge.value, next: badge.next, level: roman(badge.level + 1) }) : t('max_level')}
            </p>
        </div>
    )
}

/** Opens on hover or focus, and on tap for touch screens */
function HoverPopover({ trigger, label, children }: { trigger: React.ReactNode, label: string, children: React.ReactNode }) {
    const [open, setOpen] = useState(false)
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button type="button" aria-label={label} className="inline-flex cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
                    onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true) }}>
                    {trigger}
                </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-60 p-3 bg-card border-gray-950 pointer-events-none" onOpenAutoFocus={(e) => e.preventDefault()}>
                {children}
            </PopoverContent>
        </Popover>
    )
}

/** One badge with a tooltip showing its name, level and progress */
export function BadgeIcon({ badge, size = "sm" }: { badge: IBadge, size?: BadgeSize }) {
    const { name } = useBadgeText()
    return (
        <HoverPopover label={`${name(badge)} ${roman(badge.level)}`} trigger={<BadgeTile badge={badge} size={size} />}>
            <BadgeDetails badge={badge} />
        </HoverPopover>
    )
}

/** Highest level first, then the registry order the API sent them in */
function ranked(badges: IBadge[]) {
    return badges.map((b, i) => [b, i] as const).sort(([a, ai], [b, bi]) => (b.level - a.level) || (ai - bi)).map(([b]) => b)
}

/**
 * A user's badges, for next to their name. Pass `badges` when you already have them (comments
 * and profiles from the API include them); otherwise pass `handle` and they're looked up (shared
 * with any other component showing the same creator, e.g. their avatar).
 */
export function Badges({ badges, handle, max = 3, size = "sm", className }: { badges?: IBadge[], handle?: string, max?: number, size?: BadgeSize, className?: string }) {
    const { creator } = useCreator(badges ? undefined : handle || undefined)
    const { t } = useBadgeText()
    const list = ranked(badges ?? creator?.badges ?? [])
    if (list.length === 0) return null
    const shown = list.slice(0, max)
    const rest = list.slice(max)
    return (
        <span className={cn("inline-flex items-center gap-1 align-middle", className)}>
            {shown.map((badge) => <BadgeIcon key={badge.id} badge={badge} size={size} />)}
            {rest.length > 0 && (
                <HoverPopover label={t('more', { count: rest.length })} trigger={
                    <span className="inline-grid place-items-center border-2 border-gray-950 bg-black/40 px-1 text-[10px] font-extrabold tabular-nums text-muted-foreground"
                        style={{ height: SIZES[size].box }}>+{rest.length}</span>
                }>
                    <div className="flex flex-col gap-3">
                        {rest.map((badge) => <BadgeDetails key={badge.id} badge={badge} />)}
                    </div>
                </HoverPopover>
            )}
        </span>
    )
}

/** Every badge with its progress, for profile pages */
export function BadgeShowcase({ badges, className }: { badges?: IBadge[], className?: string }) {
    const { t, name, stat, tier } = useBadgeText()
    const list = ranked(badges ?? [])
    return (
        <div className={className}>
            <div className="flex items-baseline justify-between gap-2 mb-2">
                <h2 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{t('title')}</h2>
                <Link href="/badges" className="text-xs text-muted-foreground hover:text-foreground hover:underline inline-flex items-center gap-1">
                    {t('see_all')} <ArrowRight className="w-3 h-3" />
                </Link>
            </div>
            {list.length === 0
                ? <p className="text-sm text-muted-foreground">{t('none')}</p>
                : (
                    <ul className="flex flex-col gap-2">
                        {list.map((badge) => (
                            <li key={badge.id} className="bg-black/30 border-2 border-gray-950 p-2 flex items-center gap-3">
                                <BadgeIcon badge={badge} size="lg" />
                                <div className="min-w-0 flex-1 flex flex-col gap-1">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="font-bold text-sm truncate">{name(badge)} {roman(badge.level)}</span>
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap" style={{ color: tierFor(badge.level).color }}>{tier(badge.level)}</span>
                                    </div>
                                    <ProgressBar badge={badge} />
                                    <span className="text-xs text-muted-foreground truncate">{stat(badge)}{badge.next ? ` · ${badge.value}/${badge.next}` : ""}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
        </div>
    )
}
