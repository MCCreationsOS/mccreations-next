'use client'
import { useEffect, useMemo, useRef } from "react"
import { useLocalStorage } from "usehooks-ts"
import { mutate } from "swr"
import { useNotifications } from "@/app/api/hooks/notifications"
import { useToken, useUser } from "@/app/api/hooks/users"
import { IBadge, INotification } from "@/app/api/types"
import { BADGE_ACTIVITY_EVENT } from "@/lib/badgeActivity"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { BadgeTile, roman, tierFor, useBadgeText } from "./Badges"

/** Older ones were probably seen some other way (another device, the notifications page) */
const CELEBRATE_WITHIN = 3 * 24 * 60 * 60 * 1000
/** The API counts activity after it responds, so look a moment later, then once more */
const CHECK_AFTER = [2500, 7000]
const REMEMBER = 100

/** The badge a "badge" notification is about, from the options the API puts on it */
export function badgeFromNotification(notification: INotification): IBadge | undefined {
    if (notification.type !== "badge" || typeof notification.title === "string") return undefined
    const o = notification.title.options as Record<string, unknown> | undefined
    if (!o || typeof o.badge !== "string") return undefined
    return {
        id: o.badge,
        icon: String(o.icon ?? ""),
        level: Number(o.level) || 1,
        maxLevel: Number(o.maxLevel) || Number(o.level) || 1,
        value: Number(o.value) || 0,
        next: o.next === undefined || o.next === null ? undefined : Number(o.next),
    }
}

/**
 * Celebrates new badges: when a badge notification arrives that this device hasn't shown yet,
 * pops up a dialog for it. Mounted once, in the root layout.
 */
export default function BadgeWatcher() {
    const { user } = useUser()
    const { token } = useToken()
    const { notifications, refresh } = useNotifications(0)
    const [celebrated, setCelebrated] = useLocalStorage<string[]>("celebrated_badges", [])
    // A new function every render; the listener below shouldn't restart (and drop its timers) for it
    const refreshRef = useRef(refresh)
    refreshRef.current = refresh

    // Check again shortly after anything that might have earned a badge
    useEffect(() => {
        if (!user) return
        let timers: ReturnType<typeof setTimeout>[] = []
        const onActivity = () => {
            timers.forEach(clearTimeout)
            timers = CHECK_AFTER.map((ms) => setTimeout(() => refreshRef.current(), ms))
        }
        window.addEventListener(BADGE_ACTIVITY_EVENT, onActivity)
        return () => {
            window.removeEventListener(BADGE_ACTIVITY_EVENT, onActivity)
            timers.forEach(clearTimeout)
        }
    }, [!!user]) // eslint-disable-line react-hooks/exhaustive-deps

    const current = useMemo(() => {
        const cutoff = Date.now() - CELEBRATE_WITHIN
        // Oldest first, so several new badges play in the order they were earned
        return (notifications ?? [])
            .filter((n) => n.type === "badge" && !n.read && n._id && n.date > cutoff && !celebrated.includes(n._id))
            .sort((a, b) => a.date - b.date)
            .map((n) => ({ id: n._id!, badge: badgeFromNotification(n) }))
            .find((n) => n.badge)
    }, [notifications, celebrated])

    // The new badge belongs next to their name too
    useEffect(() => {
        if (current && token) mutate([token, 'user'])
    }, [current?.id, token]) // eslint-disable-line react-hooks/exhaustive-deps

    if (!user || !current?.badge) return null

    const dismiss = () => setCelebrated((ids) => [...ids, current.id].slice(-REMEMBER))
    return <BadgeCelebration key={current.id} badge={current.badge} onClose={dismiss} />
}

function BadgeCelebration({ badge, onClose }: { badge: IBadge, onClose: () => void }) {
    const { t, name, hint, tier } = useBadgeText()
    const color = tierFor(badge.level).color
    const first = badge.level === 1

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
            <DialogContent className="max-w-sm border-2 border-gray-950 bg-card overflow-hidden text-center">
                <style>{CELEBRATION_CSS}</style>
                {/* Light rays and sparks in the tier's colour, behind the badge */}
                <div className="relative mx-auto mt-2 grid place-items-center" style={{ width: 200, height: 200 }} aria-hidden="true">
                    <div className="badge-rays absolute inset-0 rounded-full" style={{ background: `repeating-conic-gradient(from 0deg, ${color}33 0deg 10deg, transparent 10deg 30deg)` }} />
                    <div className="absolute inset-6 rounded-full blur-2xl" style={{ background: `${color}55` }} />
                    {SPARKS.map((spark, i) => (
                        <span key={i} className="badge-spark absolute w-1.5 h-1.5"
                            style={{ background: color, left: "50%", top: "50%", ["--dx" as string]: `${spark[0]}px`, ["--dy" as string]: `${spark[1]}px`, animationDelay: `${i * 60}ms` }} />
                    ))}
                    <div className="badge-pop relative">
                        <BadgeTile badge={badge} size="xxl" />
                    </div>
                </div>

                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color }}>
                    {first ? t('celebration.unlocked') : t('celebration.level_up')}
                </p>
                <DialogTitle className="text-2xl font-bold -mt-1">{name(badge)} {roman(badge.level)}</DialogTitle>
                <DialogDescription asChild>
                    <div className="flex flex-col gap-1 text-sm">
                        <p>{t('celebration.tier', { tier: tier(badge.level) })}</p>
                        <p className="text-muted-foreground">
                            {badge.next
                                ? t('celebration.next', { remaining: Math.max(1, badge.next - badge.value), level: roman(badge.level + 1), tier: tier(badge.level + 1) }) + (hint(badge) ? ` ${hint(badge)}.` : "")
                                : t('celebration.maxed')}
                        </p>
                    </div>
                </DialogDescription>

                <div className="flex gap-2 justify-center mt-2">
                    <Button asChild variant="secondary" onClick={onClose}>
                        <Link href={`/badges?earned=${encodeURIComponent(badge.id)}`}><span>{t('celebration.see_all')}</span></Link>
                    </Button>
                    <Button onClick={onClose}><span>{t('celebration.close')}</span></Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}

/** Where each spark flies to, from the centre */
const SPARKS = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2
    const distance = 70 + (i % 3) * 14
    return [Math.round(Math.cos(angle) * distance), Math.round(Math.sin(angle) * distance)]
})

const CELEBRATION_CSS = `
@keyframes badge-pop { 0% { transform: scale(0.2) rotate(-12deg); opacity: 0 } 60% { transform: scale(1.15) rotate(3deg); opacity: 1 } 100% { transform: scale(1) rotate(0) } }
@keyframes badge-rays { to { transform: rotate(360deg) } }
@keyframes badge-spark { 0% { transform: translate(-50%, -50%) scale(1); opacity: 1 } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0); opacity: 0 } }
.badge-pop { animation: badge-pop 600ms cubic-bezier(.2,.9,.3,1.3) both }
.badge-rays { animation: badge-rays 18s linear infinite }
.badge-spark { opacity: 0; animation: badge-spark 900ms ease-out 250ms both }
@media (prefers-reduced-motion: reduce) { .badge-pop, .badge-rays, .badge-spark { animation: none } .badge-spark { display: none } }
`
