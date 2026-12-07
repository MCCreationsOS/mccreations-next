'use client'
import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowRight, Sparkles, Trophy } from "lucide-react"
import { cn } from "@/lib/utils"
import { IBadge, IBadgeDefinition } from "@/app/api/types"
import { useBadgeCatalog } from "@/app/api/hooks/badges"
import { Link } from "@/i18n/navigation"
import { Button } from "@/components/ui/button"
import { BADGE_LINKS, BadgeTile, ProgressBar, TIERS, levelProgress, roman, tierFor, useBadgeText } from "./Badges"

type Entry = { def: IBadgeDefinition, badge: IBadge }
type Filter = "all" | "earned" | "locked"

const CARD = "bg-black/30 border-2 border-gray-950"
const LABEL = "text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground"

/** Shares under 1% would round to a misleading 0% */
function percent(share: number) {
    if (share <= 0) return "0%"
    if (share < 0.01) return "<1%"
    return `${Math.round(share * 100)}%`
}

/**
 * Every badge there is: what each level needs, how rare it is and, signed in, the user's progress
 * on each, including the ones they haven't started.
 */
export default function BadgeCatalog() {
    const { t } = useBadgeText()
    const { catalog, isLoading } = useBadgeCatalog()
    const earnedParam = useSearchParams().get("earned")
    const [filter, setFilter] = useState<Filter>("all")

    const entries: Entry[] = useMemo(() => {
        if (!catalog) return []
        const progress = new Map((catalog.progress ?? []).map((badge) => [badge.id, badge]))
        return catalog.badges.map((def) => ({
            def,
            badge: progress.get(def.id) ?? { id: def.id, icon: def.icon, level: 0, maxLevel: def.maxLevel, value: 0, next: def.thresholds[0] }
        }))
    }, [catalog])

    // The API only sends progress for a valid token
    const signedIn = !!catalog?.progress

    if (isLoading) {
        return <div className="centered_content">{t('page.loading')}</div>
    }

    if (!catalog) {
        return <div className="max-w-xl mx-auto my-10 px-4"><h1 className="text-2xl font-bold mb-2">{t('page.title')}</h1><p>{t('page.error')}</p></div>
    }

    const shown = entries.filter(({ badge }) => filter === "all" || (filter === "earned" ? badge.level > 0 : badge.level === 0))

    return (
        <div className="max-w-6xl w-full mx-auto px-4 py-6 flex flex-col gap-6">
            <header className="flex flex-col gap-1">
                <h1 className="text-3xl font-bold">{t('page.title')}</h1>
                <p className="text-muted-foreground max-w-2xl">{t('page.description')}</p>
            </header>

            {signedIn ? <Summary entries={entries} /> : <SignInPrompt />}
            {signedIn && <AlmostThere entries={entries} />}

            <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className={LABEL}>{t('page.all_badges', { count: entries.length })}</h2>
                    {signedIn && (
                        <div className="flex gap-1" role="group" aria-label={t('page.filter')}>
                            {(["all", "earned", "locked"] as const).map((f) => (
                                <Button key={f} size="sm" variant={filter === f ? "default" : "secondary"} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                                    <span>{t(`page.filters.${f}`)}</span>
                                </Button>
                            ))}
                        </div>
                    )}
                </div>
                {shown.length === 0
                    ? <p className="text-sm text-muted-foreground">{t(filter === "earned" ? 'page.none_earned' : 'page.none_locked')}</p>
                    : (
                        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {shown.map((entry) => (
                                <BadgeCard key={entry.def.id} entry={entry} members={catalog.members} showProgress={signedIn} highlight={entry.def.id === earnedParam} />
                            ))}
                        </ul>
                    )}
            </section>
        </div>
    )
}

/** Totals across every badge, and how many of each tier they've collected */
function Summary({ entries }: { entries: Entry[] }) {
    const { t, tier } = useBadgeText()
    const earned = entries.filter(({ badge }) => badge.level > 0).length
    const levels = entries.reduce((sum, { badge }) => sum + badge.level, 0)
    const totalLevels = entries.reduce((sum, { def }) => sum + def.maxLevel, 0)
    const byTier = TIERS.map((_, i) => entries.filter(({ badge }) => badge.level === i + 1).length)

    return (
        <section className={cn(CARD, "p-4 flex flex-col md:flex-row gap-4 md:items-center")}>
            <div className="flex items-center gap-3">
                <Trophy className="w-10 h-10 text-[#F5C242] shrink-0" />
                <div>
                    <p className="text-2xl font-bold tabular-nums">{t('page.earned', { earned, total: entries.length })}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">{t('page.levels', { levels, total: totalLevels })}</p>
                </div>
            </div>
            <div className="flex-1 flex flex-col gap-2">
                <div className="h-3 bg-black/30 border-2 border-gray-950 box-content">
                    <div className="h-full bg-primary transition-[width] duration-700" style={{ width: `${Math.round((levels / Math.max(1, totalLevels)) * 100)}%` }} />
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {TIERS.map((tierInfo, i) => (
                        <li key={tierInfo.id} className="flex items-center gap-1.5 text-xs">
                            <span className="w-2.5 h-2.5 border border-gray-950" style={{ background: tierInfo.color }} aria-hidden="true" />
                            <span className="text-muted-foreground">{tier(i + 1)}</span>
                            <span className="font-bold tabular-nums">{byTier[i]}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    )
}

function SignInPrompt() {
    const { t } = useBadgeText()
    return (
        <section className={cn(CARD, "p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between")}>
            <div>
                <p className="font-bold">{t('page.sign_in_title')}</p>
                <p className="text-sm text-muted-foreground">{t('page.sign_in_description')}</p>
            </div>
            <Button asChild className="w-fit"><Link href="/signin?redirect=badges"><span>{t('page.sign_in')}</span></Link></Button>
        </section>
    )
}

/**
 * The badges closest to their next level, so there's always an obvious next thing to do. Someone
 * who hasn't started gets the quickest first badges instead.
 */
function AlmostThere({ entries }: { entries: Entry[] }) {
    const { t } = useBadgeText()
    const inProgress = entries
        .filter(({ badge }) => badge.next && badge.value > 0)
        .sort((a, b) => levelProgress(b.badge, b.def.thresholds) - levelProgress(a.badge, a.def.thresholds))
    const picks = (inProgress.length > 0
        ? inProgress
        : entries.filter(({ badge }) => badge.level === 0).sort((a, b) => a.def.thresholds[0] - b.def.thresholds[0])
    ).slice(0, 3)
    if (picks.length === 0) return null

    return (
        <section className="flex flex-col gap-3">
            <h2 className={cn(LABEL, "flex items-center gap-1.5")}>
                <Sparkles className="w-3.5 h-3.5" /> {inProgress.length > 0 ? t('page.almost_there') : t('page.get_started')}
            </h2>
            <ul className="grid gap-3 md:grid-cols-3">
                {picks.map(({ def, badge }) => <NextUp key={def.id} def={def} badge={badge} />)}
            </ul>
        </section>
    )
}

function NextUp({ def, badge }: Entry) {
    const { t, name, hint, tier } = useBadgeText()
    const remaining = Math.max(1, (badge.next ?? 0) - badge.value)
    const link = BADGE_LINKS[def.id]
    return (
        <li className={cn(CARD, "p-3 flex flex-col gap-2")}>
            <div className="flex items-center gap-3">
                <BadgeTile badge={{ icon: def.icon, level: badge.level + 1 }} size="md" />
                <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{name(badge)} {roman(badge.level + 1)}</p>
                    <p className="text-xs text-muted-foreground">{t('page.remaining', { remaining, tier: tier(badge.level + 1) })}</p>
                </div>
            </div>
            <ProgressBar badge={badge} thresholds={def.thresholds} />
            {link && (
                <Link href={link} className="text-xs font-bold inline-flex items-center gap-1 hover:underline w-fit">
                    {hint(badge) || t('page.go')} <ArrowRight className="w-3 h-3" />
                </Link>
            )}
        </li>
    )
}

function BadgeCard({ entry: { def, badge }, members, showProgress, highlight }: { entry: Entry, members: number, showProgress: boolean, highlight: boolean }) {
    const { t, name, stat, hint, tier } = useBadgeText()
    const ref = useRef<HTMLLIElement>(null)
    const link = BADGE_LINKS[def.id]
    const locked = showProgress && badge.level === 0
    const maxed = !badge.next
    const color = tierFor(badge.level).color

    // Arriving from a "new badge" notification: bring that badge into view
    useEffect(() => {
        if (highlight) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, [highlight])

    // How rare the level they hold is, or level 1 if they don't have it yet
    const rarityLevel = Math.max(1, badge.level)
    const rarity = def.rarity[rarityLevel - 1]

    return (
        <li ref={ref} id={`badge-${def.id}`}
            className={cn(CARD, "p-3 flex flex-col gap-3 scroll-mt-24 transition-shadow", highlight && "ring-2 ring-offset-2 ring-offset-background")}
            style={highlight ? { ["--tw-ring-color" as string]: color, boxShadow: `0 0 24px ${color}55` } : undefined}>
            <div className="flex items-start gap-3">
                <BadgeTile badge={{ icon: def.icon, level: showProgress ? badge.level : def.maxLevel }} size="lg" />
                <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                        <p className="font-bold truncate">{name(badge)}{showProgress && badge.level > 0 ? ` ${roman(badge.level)}` : ""}</p>
                        {showProgress && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap" style={{ color }}>
                                {locked ? t('page.locked') : maxed ? t('page.maxed') : tier(badge.level)}
                            </span>
                        )}
                    </div>
                    {hint(badge) && <p className="text-sm text-muted-foreground">{hint(badge)}</p>}
                </div>
            </div>

            <LevelTrack def={def} level={showProgress ? badge.level : 0} />

            {showProgress && (
                <div className="flex flex-col gap-1">
                    <ProgressBar badge={badge} thresholds={def.thresholds} />
                    <p className="text-xs text-muted-foreground tabular-nums">
                        {stat(badge)}{badge.next ? ` · ${t('page.next_at', { next: badge.next, tier: tier(badge.level + 1) })}` : ""}
                    </p>
                </div>
            )}

            <div className="flex items-center justify-between gap-2 mt-auto text-xs">
                {members > 0 && rarity !== undefined
                    ? <span className="text-muted-foreground" title={t('page.rarity_title', { level: roman(rarityLevel) })}>
                        {t('page.rarity', { percent: percent(rarity), level: roman(rarityLevel) })}
                    </span>
                    : <span />}
                {link && !maxed && (
                    <Link href={link} className="font-bold inline-flex items-center gap-1 hover:underline whitespace-nowrap">
                        {t('page.go')} <ArrowRight className="w-3 h-3" />
                    </Link>
                )}
            </div>
        </li>
    )
}

/** One step per level with what it needs, filled in the tier colour once reached */
function LevelTrack({ def, level }: { def: IBadgeDefinition, level: number }) {
    const { t, tier } = useBadgeText()
    return (
        <ol className="flex gap-1">
            {def.thresholds.map((threshold, i) => {
                const reached = i < level
                const tierInfo = tierFor(i + 1)
                return (
                    <li key={i} className="flex-1 min-w-0 border-2 border-gray-950 px-1 py-0.5 text-center"
                        style={{ background: reached ? tierInfo.bg : "rgba(0,0,0,0.25)" }}
                        title={t('page.level_needs', { tier: tier(i + 1), count: threshold })}>
                        <span className="block text-[10px] font-extrabold leading-tight" style={{ color: reached ? tierInfo.color : undefined }}>{roman(i + 1)}</span>
                        <span className={cn("block text-[10px] tabular-nums leading-tight", !reached && "text-muted-foreground")}>{threshold}</span>
                    </li>
                )
            })}
        </ol>
    )
}
