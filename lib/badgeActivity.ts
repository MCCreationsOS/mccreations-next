/**
 * Badge progress happens on the API after a download, rating or comment, without the response
 * saying so. Call this after one of those (signed in) so the BadgeWatcher checks for a new badge
 * a moment later, instead of waiting for the next page load or focus.
 */
export const BADGE_ACTIVITY_EVENT = "mcc:badge-activity"

export function reportBadgeActivity() {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(BADGE_ACTIVITY_EVENT))
}
