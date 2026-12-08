'use client'
import { useRef, useState } from "react"
import { ChevronDown, EyeOff, MessageSquare, MoreHorizontalIcon, Star } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import RichText from "@/components/RichText/RichText"
import { submitRating } from "@/components/Creations/Page/Rating"
import { deleteComment, postComment, postReply } from "@/app/api/community"
import { useComments } from "@/app/api/hooks/comments"
import { useToken, useUser } from "@/app/api/hooks/users"
import { COMMENT_KINDS, CollectionNames, CommentKind, IComment, IContentDoc, SortOptions, UserTypes } from "@/app/api/types"
import { cn } from "@/lib/utils"
import { BLOCK, BlueStars, Chip, KIND_STYLE, KindChip, Label, LikeButton, McAvatar, McSpoiler, PANEL, WELL, useTimeAgo } from "./styles"
import { creatorHandles, firstImage, isCreator, plainText } from "./utils"
import { Badges } from "@/components/Badges/Badges"
import { reportBadgeActivity } from "@/lib/badgeActivity"
import { watermarkKlipyGifs } from "@/app/api/gifs"
import { renderVideoEmbeds } from "@/lib/videoEmbeds"

type Tab = "discussion" | "moments" | "help" | "feedback"

const TAB_KINDS: Record<Tab, CommentKind[] | undefined> = {
    discussion: undefined,
    moments: ["moment"],
    help: ["help"],
    feedback: ["bug", "idea"],
}
const TAB_ICON: Record<Tab, CommentKind> = { discussion: "chat", moments: "moment", help: "help", feedback: "bug" }
const TAB_DEFAULT_KIND: Record<Tab, CommentKind> = { discussion: "chat", moments: "moment", help: "help", feedback: "bug" }

type CommentList = ReturnType<typeof useComments>

export default function Community({ creation, collection }: { creation: IContentDoc, collection: CollectionNames }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const tSort = useTranslations('Components.Creations.Search.Sort')
    const ago = useTimeAgo()
    const [tab, setTab] = useState<Tab>("discussion")
    const [sort, setSort] = useState(SortOptions.Newest)

    const lists: Record<Tab, CommentList> = {
        discussion: useComments(creation.slug, collection, sort),
        moments: useComments(creation.slug, collection, SortOptions.Newest, TAB_KINDS.moments),
        help: useComments(creation.slug, collection, sort, TAB_KINDS.help),
        feedback: useComments(creation.slug, collection, sort, TAB_KINDS.feedback),
    }
    const discussion = lists.discussion
    const handles = creatorHandles(creation)
    const latest = discussion.comments?.[0]
    const people = new Set((discussion.comments ?? []).flatMap((c) => [c.username, ...(c.replies ?? []).map((r) => r.username)])).size
    const momentsWithImages = (lists.moments.comments ?? []).filter((m) => firstImage(m.comment)).slice(0, 3)

    /** Put a new comment at the top of every list it belongs to */
    const onPosted = (comment: IComment) => {
        const kind = comment.kind ?? "chat"
        ;(Object.keys(lists) as Tab[]).forEach((key) => {
            const kinds = TAB_KINDS[key]
            if (kinds && !kinds.includes(kind)) return
            const list = lists[key]
            list.setComments([comment, ...(list.comments ?? [])])
        })
    }
    /** Apply a change (new reply, deletion) to the comment everywhere it appears */
    const onChanged = (id: string, next: IComment | null) => {
        Object.values(lists).forEach((list) => {
            if (!list.comments?.some((c) => c._id === id)) return
            list.setComments(next ? list.comments.map((c) => c._id === id ? next : c) : list.comments.filter((c) => c._id !== id))
        })
    }

    const tabs: { id: Tab, count: number }[] = (Object.keys(TAB_KINDS) as Tab[]).map((id) => ({ id, count: lists[id].totalCount }))
    const active = lists[tab]

    return (
        <section id="community" className="mt-14 scroll-mt-20">
            <h2 className="font-bold text-3xl">{t('title')}</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-4 flex flex-wrap gap-x-3 gap-y-1">
                {latest && <>
                    <span>{t.rich('latest', {
                        time: ago(latest.date),
                        username: latest.username,
                        hl: (chunks) => <span className="text-white">{chunks}</span>
                    })}</span>
                    <span className="text-white/20">|</span>
                </>}
                <span>{t('threads', { count: discussion.totalCount })}</span>
                {people > 0 && <>
                    <span className="text-white/20">|</span>
                    <span>{t('people', { count: people })}</span>
                </>}
            </p>

            <div className="flex gap-1 mt-6 overflow-x-auto overflow-y-hidden px-1 -mb-[2px] relative z-10" role="tablist">
                {tabs.map(({ id, count }) => {
                    const { icon: Icon, color } = KIND_STYLE[TAB_ICON[id]]
                    const on = tab === id
                    return (
                        <button key={id} type="button" role="tab" aria-selected={on} onClick={() => setTab(id)}
                            className={cn("shrink-0 flex items-center gap-2 px-4 border-2 border-gray-950 border-b-0 cursor-pointer text-sm font-semibold",
                                "shadow-[inset_2px_2px_0_0_rgba(255,255,255,0.08)]",
                                on ? "bg-card text-white pt-2.5 pb-3" : "bg-secondary text-muted-foreground hover:text-white mt-1.5 pt-2 pb-2")}>
                            <Icon className={cn("w-4 h-4", on ? color : "")} />
                            {t(`Tabs.${id}`)}
                            <span className={cn("text-xs px-1.5 bg-black/40", on ? "text-white" : "text-muted-foreground")}>{count}</span>
                        </button>
                    )
                })}
            </div>

            <div className={cn(PANEL, "p-4 md:p-5")} role="tabpanel">
                {tab !== "discussion" && <p className="text-sm text-muted-foreground mb-4">{t(`Intros.${tab}`)}</p>}

                <div className={cn(tab === "discussion" && momentsWithImages.length > 0 && "grid lg:grid-cols-[1fr_260px] gap-6")}>
                    <div className={cn("flex flex-col gap-3 min-w-0", tab !== "discussion" && tab !== "moments" && "max-w-3xl")}>
                        <Composer key={tab} creation={creation} collection={collection} defaultKind={TAB_DEFAULT_KIND[tab]} allowRating={tab === "discussion"} onPosted={onPosted} />

                        {tab === "discussion" && (discussion.comments?.length ?? 0) > 1 && (
                            <div className="flex justify-end">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="sm" className="text-muted-foreground"><span>{tSort(sort)}</span><ChevronDown /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <div className="flex flex-col gap-2 border-2 border-white/15 p-1">
                                            <DropdownMenuItem onClick={() => setSort(SortOptions.Newest)}>{tSort('newest')}</DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => setSort(SortOptions.Oldest)}>{tSort('oldest')}</DropdownMenuItem>
                                        </div>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        )}

                        {tab === "moments"
                            ? <MomentGrid comments={active.comments ?? []} handles={handles} />
                            : (active.comments ?? []).map((c) => <Thread key={c._id} comment={c} handles={handles} onChanged={onChanged} />)}

                        {!active.isLoading && (active.comments?.length ?? 0) === 0 && (
                            <p className="text-sm text-muted-foreground text-center py-6">{t(`Empty.${tab}`)}</p>
                        )}
                        {active.hasMore && (
                            <Button type="button" variant="secondary" className="w-fit mx-auto" disabled={active.isLoadingMore} onClick={() => active.loadMore()}>
                                <span>{t('load_more')}</span>
                            </Button>
                        )}
                    </div>

                    {tab === "discussion" && momentsWithImages.length > 0 && (
                        <aside className="hidden lg:flex flex-col gap-3">
                            <h3 className="font-bold text-lg">{t('latest_moments')}</h3>
                            {momentsWithImages.map((m) => (
                                <button key={m._id} type="button" onClick={() => setTab("moments")}
                                    className="text-left group cursor-pointer bg-secondary border-2 border-gray-950 card-shadow relative pb-2 hover:bg-card-hover">
                                    <div className="aspect-video overflow-hidden border-b-2 border-gray-950">
                                        {m.spoiler
                                            ? <div className="w-full h-full grid place-items-center text-xs text-muted-foreground bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.04)_0_8px,transparent_8px_16px)]"><span className="flex items-center gap-1"><EyeOff className="w-3.5 h-3.5" />{t('moment_spoiler')}</span></div>
                                            : <img src={firstImage(m.comment)} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />}
                                    </div>
                                    <div className="p-2 pb-1"><p className="text-xs line-clamp-2 text-muted-foreground"><span className="text-white font-semibold">{m.username}</span> {m.spoiler ? "" : plainText(m.comment)}</p></div>
                                </button>
                            ))}
                        </aside>
                    )}
                </div>
            </div>
        </section>
    )
}

function MomentGrid({ comments, handles }: { comments: IComment[], handles: string[] }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const ago = useTimeAgo()
    if (comments.length === 0) return null
    return (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {comments.map((m) => {
                const image = firstImage(m.comment)
                const text = plainText(m.comment)
                return (
                    <figure key={m._id} className="bg-secondary border-2 border-gray-950 card-shadow relative pb-2 flex flex-col">
                        {image && (
                            <div className="aspect-video overflow-hidden border-b-2 border-gray-950">
                                {m.spoiler
                                    ? <McSpoiler label={t('moment_spoiler_reveal')}><img src={image} alt="" className="w-full h-full object-cover" /></McSpoiler>
                                    : <img src={image} alt="" className="w-full h-full object-cover" />}
                            </div>
                        )}
                        <figcaption className="p-3 text-sm flex-1 flex flex-col">
                            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                <McAvatar name={m.username} handle={m.handle} size={24} creator={isCreator(m, handles)} />
                                <span className="font-bold">{m.username}</span>
                                <Badges badges={m.badges} handle={m.handle} max={2} />
                                <span className="text-xs text-muted-foreground">{ago(m.date)}</span>
                            </div>
                            {text && (m.spoiler && !image ? <McSpoiler><p>{text}</p></McSpoiler> : <p className="line-clamp-4">{text}</p>)}
                            <div className="mt-auto pt-2"><LikeButton id={m._id} likes={m.likes} /></div>
                        </figcaption>
                    </figure>
                )
            })}
        </div>
    )
}

export function Thread({ comment: c, handles, onChanged, allowInteraction = true }: { comment: IComment, handles: string[], onChanged: (id: string, next: IComment | null) => void, allowInteraction?: boolean }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const tc = useTranslations('Components.Creations.Page.Comments')
    const ago = useTimeAgo()
    const { user } = useUser()
    const { token } = useToken()
    const [open, setOpen] = useState(true)
    const [replying, setReplying] = useState(false)
    const replies = c.replies ?? []
    const canDelete = !!user && ((!!c.handle && user.handle === c.handle) || user.type === UserTypes.Admin)

    const copyLink = () => {
        navigator.clipboard.writeText(`${window.location.origin}/comments/${c._id}`)
        toast.success(tc('permalink_copied'))
    }
    const remove = () => {
        deleteComment(c._id!, token).then(() => {
            toast.success(tc('deleted'))
            onChanged(c._id!, null)
        }).catch(() => toast.error(tc('delete_error')))
    }

    return (
        <article className="bg-secondary border-2 border-gray-950 card-shadow relative p-3 pb-4">
            <div className="flex gap-3">
                <McAvatar name={c.username} handle={c.handle} size={40} creator={isCreator(c, handles)} />
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold">{c.username}</span>
                        <Badges badges={c.badges} handle={c.handle} />
                        {isCreator(c, handles) && <Label tone="blue">{t('creator')}</Label>}
                        {!c.handle && <span className="text-xs text-muted-foreground">({t('guest')})</span>}
                        <span className="text-xs text-muted-foreground">{ago(c.date)}</span>
                        <div className="ml-auto">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="w-7 h-7" aria-label={t('options')}><MoreHorizontalIcon /></Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    <div className="flex flex-col gap-2 border-2 border-white/15 p-1">
                                        <DropdownMenuItem onClick={copyLink}>{tc('permalink')}</DropdownMenuItem>
                                        {canDelete && <DropdownMenuItem onClick={remove}>{tc('delete')}</DropdownMenuItem>}
                                    </div>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                    {(c.kind && c.kind !== "chat" || (c.rating ?? 0) > 0) && (
                        <div className="flex items-center gap-1 flex-wrap mt-1">
                            <KindChip kind={c.kind} />
                            {(c.rating ?? 0) > 0 && <Chip><BlueStars value={c.rating! * 5} size={12} /></Chip>}
                        </div>
                    )}
                    <div className="mt-2">
                        {c.spoiler ? <McSpoiler><CommentBody html={c.comment} /></McSpoiler> : <CommentBody html={c.comment} />}
                    </div>
                    <div className="flex items-center gap-3 mt-2.5">
                        {allowInteraction && <LikeButton id={c._id} likes={c.likes} />}
                        {allowInteraction && (
                        <button type="button" onClick={() => setReplying(!replying)} className="text-xs font-semibold text-muted-foreground hover:text-white cursor-pointer flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5" />{tc('reply')}
                        </button>
                        )}
                        {replies.length > 0 && (
                            <button type="button" onClick={() => setOpen(!open)} className="text-xs text-muted-foreground hover:text-white cursor-pointer flex items-center gap-1 ml-auto">
                                <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", !open && "-rotate-90")} />
                                {tc('replies', { count: replies.length })}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {replying && (
                <div className="mt-3 sm:ml-[52px]">
                    <ReplyComposer comment={c} onPosted={(reply) => { onChanged(c._id!, { ...c, replies: [...replies, reply] }); setReplying(false); setOpen(true) }} onCancel={() => setReplying(false)} />
                </div>
            )}

            {open && replies.length > 0 && (
                <div className={cn(WELL, "mt-3 ml-0 sm:ml-[52px] p-2 flex flex-col gap-1")}>
                    {replies.map((r) => {
                        const fromCreator = isCreator(r, handles)
                        return (
                            <div key={r._id} className={cn("flex gap-2.5 p-2", fromCreator && "bg-primary/15 border-l-4 border-primary")}>
                                <McAvatar name={r.username} handle={r.handle} size={28} creator={fromCreator} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-bold text-sm">{r.username}</span>
                                        <Badges badges={r.badges} handle={r.handle} max={2} />
                                        {fromCreator && <Label tone="blue">{t('creator')}</Label>}
                                        <span className="text-xs text-muted-foreground">{ago(r.date)}</span>
                                    </div>
                                    <div className="mt-0.5 text-sm">
                                        {r.spoiler
                                            ? <div className="mt-1.5"><McSpoiler label={t('answer_reveal')}><CommentBody html={r.comment} small /></McSpoiler></div>
                                            : <CommentBody html={r.comment} small />}
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </article>
    )
}

function CommentBody({ html, small }: { html: string, small?: boolean }) {
    return <div className={cn("leading-relaxed break-words [&_img]:mt-2 [&_img]:max-w-full [&_img]:h-auto [&_img:not([width])]:max-w-md [&_img:not([width])]:w-full [&_img]:border-2 [&_img]:border-gray-950 [&_a]:text-primary [&_a]:underline", small ? "text-sm" : "text-[15px]")}
        dangerouslySetInnerHTML={{ __html: renderVideoEmbeds(watermarkKlipyGifs(html)) }} />
}

/** Shared fields and checks for new comments and replies */
function useAuthorFields() {
    const tc = useTranslations('Components.Creations.Page.Comments')
    const { user } = useUser()
    const { token } = useToken()
    const signedIn = !!user?.username
    const [guestName, setGuestName] = useState("")
    const username = signedIn ? user!.username : guestName.trim()
    const validate = (html: string) => {
        if (!signedIn && username.length < 3) return tc(username ? 'username_too_short' : 'username_required')
        if (!html) return tc('comment_required')
        if (html.length < 10) return tc('comment_too_short')
        return undefined
    }
    const nameField = signedIn
        ? <p className="text-xs text-muted-foreground">{tc('posting_as', { username: user!.username })}</p>
        : <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder={tc('username_placeholder')} className="max-w-xs" />
    return { user, token, username, validate, nameField }
}

function Composer({ creation, collection, defaultKind, allowRating, onPosted }: {
    creation: IContentDoc, collection: CollectionNames, defaultKind: CommentKind, allowRating: boolean, onPosted: (c: IComment) => void
}) {
    const t = useTranslations('Components.Creations.Page.Community')
    const tc = useTranslations('Components.Creations.Page.Comments')
    const { user, token, username, validate, nameField } = useAuthorFields()
    const [kind, setKind] = useState<CommentKind>(defaultKind)
    const [spoiler, setSpoiler] = useState(defaultKind === "help")
    const [rating, setRating] = useState(0)
    const [html, setHtml] = useState("")
    const [error, setError] = useState<string>()
    const [sending, setSending] = useState(false)
    const resetRef = useRef<{ reset: () => void }>(null)

    const submit = async () => {
        const problem = validate(html)
        setError(problem)
        if (problem) return
        setSending(true)
        const created = await postComment(creation.slug, collection, username, html, user?.handle || '', rating, token, { kind, spoiler })
        setSending(false)
        if (!created) { toast.error(tc('post_error')); return }
        toast.success(tc('posted'))
        if (token) reportBadgeActivity()
        // Quick fix for outdated API responses
        onPosted({ ...created, kind: created.kind ?? kind, spoiler: created.spoiler ?? spoiler })
        if (rating > 0) await submitRating(rating, creation)
        resetRef.current?.reset()
        setHtml("")
        setRating(0)
        setSpoiler(defaultKind === "help")
    }

    return (
        <div className="flex gap-3">
            <div className="hidden sm:block"><McAvatar name={username || "?"} handle={user?.handle} size={40} /></div>
            <div className="flex-1 min-w-0 flex flex-col gap-2">
                {nameField}
                <RichText sendOnChange={setHtml} resetRef={resetRef} enabledTools={{undo: false, redo: false, list: false, style: false, color: false, fill: false, align: false, link: false}} placeholder={t(`Prompts.${kind}`)}/>
                {error && <em role="alert" className="text-red-500 text-sm">{error}</em>}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('kind_picker_label')}>
                        {COMMENT_KINDS.map((k) => {
                            const { icon: Icon, color } = KIND_STYLE[k]
                            const on = kind === k
                            return (
                                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setKind(k)}
                                    className={cn("flex items-center gap-1 text-xs px-2 py-1 cursor-pointer border-2",
                                        on ? cn(BLOCK, "text-white") : "border-transparent text-muted-foreground hover:text-white")}>
                                    <Icon className={cn("w-3.5 h-3.5", on && color)} />{t(`Kinds.${k}`)}
                                </button>
                            )
                        })}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                        {allowRating && <RatingPicker value={rating} onChange={setRating} />}
                        <SpoilerToggle on={spoiler} onChange={setSpoiler} />
                        <Button className="ml-1 px-5" onClick={submit} disabled={sending}><span>{t('post')}</span></Button>
                    </div>
                </div>
            </div>
        </div>
    )
}

function ReplyComposer({ comment, onPosted, onCancel }: { comment: IComment, onPosted: (r: IComment) => void, onCancel: () => void }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const tc = useTranslations('Components.Creations.Page.Comments')
    const { user, token, username, validate, nameField } = useAuthorFields()
    // Default replies to help comments to spoilers, otherwise not
    const [spoiler, setSpoiler] = useState(comment.kind === "help")
    const [html, setHtml] = useState("")
    const [error, setError] = useState<string>()
    const [sending, setSending] = useState(false)

    const submit = async () => {
        const problem = validate(html)
        setError(problem)
        if (problem) return
        setSending(true)
        const reply = await postReply(comment._id!, username, html, user?.handle || '', token, spoiler)
        setSending(false)
        if (!reply) { toast.error(tc('post_error')); return }
        if (token) reportBadgeActivity()
        onPosted({ ...reply, spoiler: reply.spoiler ?? spoiler })
    }

    return (
        <div className={cn(WELL, "p-3 flex flex-col gap-2")}>
            {nameField}
            <RichText sendOnChange={setHtml} enabledTools={{undo: false, redo: false, list: false, style: false, color: false, fill: false, align: false, link: false, video: false}}/>
            {error && <em role="alert" className="text-red-500 text-sm">{error}</em>}
            <div className="flex items-center justify-end gap-1">
                <SpoilerToggle on={spoiler} onChange={setSpoiler} />
                <Button variant="ghost" size="sm" onClick={onCancel}>{t('cancel')}</Button>
                <Button size="sm" className="px-4" onClick={submit} disabled={sending}><span>{tc('reply')}</span></Button>
            </div>
        </div>
    )
}

function SpoilerToggle({ on, onChange }: { on: boolean, onChange: (v: boolean) => void }) {
    const t = useTranslations('Components.Creations.Page.Community')
    return (
        <button type="button" title={t('spoiler_toggle')} aria-pressed={on} onClick={() => onChange(!on)}
            className={cn("p-2 flex items-center gap-1 text-xs cursor-pointer", on ? "text-violet-300" : "text-muted-foreground hover:text-white")}>
            <EyeOff className="w-4 h-4" />{on ? t('spoiler') : <span className="sr-only">{t('spoiler_toggle')}</span>}
        </button>
    )
}

function RatingPicker({ value, onChange }: { value: number, onChange: (v: number) => void }) {
    const t = useTranslations('Components.Creations.Page.Community')
    const [open, setOpen] = useState(false)
    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted-foreground hover:text-white cursor-pointer flex items-center gap-1 px-2">
                <Star className="w-3.5 h-3.5" />{t('add_rating')}
            </button>
        )
    }
    return (
        <div className="flex items-center gap-0.5 px-2" role="radiogroup" aria-label={t('add_rating')}>
            {[1, 2, 3, 4, 5].map((i) => {
                // Ratings are stored 0-1 (0.2 per star), the same scale as the creation rating
                const stars = Math.round(value * 5)
                return (
                <button key={i} type="button" role="radio" aria-checked={stars === i} aria-label={`${i}/5`} onClick={() => onChange(stars === i ? 0 : i/5)} className="cursor-pointer">
                    <Star className={cn("w-4 h-4", i <= stars ? "fill-primary text-primary" : "text-white/30")} />
                </button>
                )
            })}
        </div>
    )
}
