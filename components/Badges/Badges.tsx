'use client'
import { useState } from "react"
import { useTranslations } from "next-intl"
import { Award, Cog, Compass, Footprints, Ghost, Hammer, Map as MapIcon, MessageSquare, Palette, Puzzle, Star, Swords, Tent, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { IBadge } from "@/app/api/types"
import { useCreator } from "@/app/api/hooks/users"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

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

/** Ore tiers by level: copper, iron, gold, diamond, netherite */
const TIERS = [
    { color: "#E07C4E", bg: "rgba(224,124,78,0.18)" },
    { color: "#D8DEE6", bg: "rgba(216,222,230,0.14)" },
    { color: "#F5C242", bg: "rgba(245,194,66,0.18)" },
    { color: "#4AEDD9", bg: "rgba(74,237,217,0.16)" },
    { color: "#B07CFF", bg: "rgba(176,124,255,0.2)" },
]

function tierFor(level: number) {
    return TIERS[Math.min(Math.max(level, 1), TIERS.length) - 1]
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
export function roman(level: number) {
    return ROMAN[level - 1] ?? String(level)
}

const SIZES = {
    sm: { box: 18, icon: 11 },
    md: { box: 24, icon: 14 },
    lg: { box: 40, icon: 22 },
}
type BadgeSize = keyof typeof SIZES

/** Badge name with a fallback for ids this build has no strings for yet */
function useBadgeText() {
    const t = useTranslations('Components.Badges')
    return {
        t,
        name: (badge: IBadge) => t.has(`list.${badge.id}.name`) ? t(`list.${badge.id}.name`) : badge.id,
        stat: (badge: IBadge) => t.has(`list.${badge.id}.stat`) ? t(`list.${badge.id}.stat`, { count: badge.value }) : String(badge.value),
    }
}

function BadgeTile({ badge, size }: { badge: IBadge, size: BadgeSize }) {
    const Icon = BADGE_ICONS[badge.icon] ?? Award
    const tier = tierFor(badge.level)
    const { box, icon } = SIZES[size]
    return (
        <span className="relative inline-grid place-items-center shrink-0 border-2 border-gray-950"
            style={{ width: box, height: box, background: tier.bg, borderBottomColor: tier.color }}>
            <Icon style={{ width: icon, height: icon, color: tier.color }} strokeWidth={2.5} />
            {size !== "sm" && (
                <span className="absolute -bottom-1.5 -right-1.5 bg-gray-950 px-0.5 text-[9px] leading-[11px] font-extrabold tabular-nums" style={{ color: tier.color }}>
                    {roman(badge.level)}
                </span>
            )}
        </span>
    )
}

function ProgressBar({ badge }: { badge: IBadge }) {
    const pct = badge.next ? Math.min(100, Math.round((badge.value / badge.next) * 100)) : 100
    return (
        <div className="h-2 bg-black/30 border-2 border-gray-950 box-content">
            <div className="h-full" style={{ width: `${pct}%`, background: tierFor(badge.level).color }} />
        </div>
    )
}

/** Name, level and progress towards the next level */
function BadgeDetails({ badge }: { badge: IBadge }) {
    const { t, name, stat } = useBadgeText()
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
                <BadgeTile badge={badge} size="md" />
                <div className="min-w-0">
                    <p className="font-bold leading-tight">{name(badge)} {roman(badge.level)}</p>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">{t('level_of', { level: badge.level, max: badge.maxLevel })}</p>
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
    const { t, name, stat } = useBadgeText()
    const list = ranked(badges ?? [])
    return (
        <div className={className}>
            <h2 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground mb-2">{t('title')}</h2>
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
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground whitespace-nowrap">{t('level_of', { level: badge.level, max: badge.maxLevel })}</span>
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
