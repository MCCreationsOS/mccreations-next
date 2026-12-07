import { getCreator } from "@/app/api/community"
import { renderVideoEmbeds } from "@/lib/videoEmbeds"
import { CollectionNames, ContentTypes, IUser } from "@/app/api/types";
import { Metadata, ResolvingMetadata } from "next"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar, ExternalLink, MapPin, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { searchContent } from "@/app/api/content";
import Grid from "@/components/Creations/Grid";
import SubscribeButton from "@/components/ui/client_buttons/SubscribeButton";
import { Button } from "@/components/ui/button";
import { EditAbout, EditCustomCss, EditProfileImages, EditSocialLinks } from "./creatorEdit";
import CreatorCreationsMore from "./CreatorCreationsMore";
import { watermarkKlipyGifs } from "@/app/api/gifs";
import { BadgeShowcase } from "@/components/Badges/Badges";

// Scope CSS to the creator's profile
function scopeCreatorCss(css?: string) {
    if (!css) return ""
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "")
    if (/["'][^"']*[{}][^"']*["']/.test(stripped)) return ""
    let depth = 0
    for (const char of stripped) {
        if (char === "{") depth++
        if (char === "}" && --depth < 0) return ""
    }
    if (depth !== 0) return ""
    return `@scope (#creator-profile) {\n${stripped.replace(/</g, "\\3c ")}\n}`
}

function normalizeLink(link: string) {
    try {
        const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(link) ? link : `https://${link}`)
        if (url.protocol !== "https:" && url.protocol !== "http:") return undefined
        return url
    } catch {
        return undefined
    }
}

interface CreatorPageProps {
    params: Promise<{ handle: string, locale: string }>
}

export async function generateMetadata(props: CreatorPageProps): Promise<Metadata> {
    const params = await props.params;
    const t = await getTranslations({locale: params.locale})
    try {
        const creator = await getCreator(params.handle)

        if (!creator) {
        return {
            title: t("Pages.Creator.handle.Metadata.title_not_found"),
            description: t("Pages.Creator.handle.Metadata.description_not_found"),
            keywords: [t("Pages.Creator.handle.Metadata.Keywords.minecraft"), t("Pages.Creator.handle.Metadata.Keywords.games"), t("Pages.Creator.handle.Metadata.Keywords.gaming"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_map"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_datapack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_resourcepack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_creations"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_version", {minecraft_version: "1.21.8"})],
            publisher: "MCCreations",
        }
        }

        return {
        title: t("Pages.Creator.handle.Metadata.title", {username: creator.username}),
        description: t("Pages.Creator.handle.Metadata.description", {username: creator.username}),
        alternates: {
            canonical: `/creator/${params.handle}`,
        },
        openGraph: {
            title: t("Pages.Creator.handle.Metadata.title", {username: creator.username}),
            description: t("Pages.Creator.handle.Metadata.description", {username: creator.username}),
            url: `/creator/${params.handle}`,
            type: "profile",
            images: creator.iconURL ? [{ url: creator.iconURL, width: 200, height: 200 }] : undefined,
        },
        keywords: [t("Pages.Creator.handle.Metadata.Keywords.minecraft"), t("Pages.Creator.handle.Metadata.Keywords.games"), t("Pages.Creator.handle.Metadata.Keywords.gaming"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_map"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_datapack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_resourcepack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_creations")],
        publisher: "MCCreations",
        }
    } catch (error) {
        console.error("Error generating metadata:", error)
        return {
        title: t("Pages.Creator.handle.Metadata.title_not_found"),
        description: t("Pages.Creator.handle.Metadata.description_not_found"),
        keywords: [t("Pages.Creator.handle.Metadata.Keywords.minecraft"), t("Pages.Creator.handle.Metadata.Keywords.games"), t("Pages.Creator.handle.Metadata.Keywords.gaming"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_map"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_datapack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_resourcepack"), t("Pages.Creator.handle.Metadata.Keywords.minecraft_creations")],
        publisher: "MCCreations",
        }
    }
}

export default async function CreatorPage(props: CreatorPageProps) {
    const params = await props.params;
    const handle = params.handle

    return (
        <div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-8 pb-16">
            <Suspense fallback={<CreatorProfileSkeleton />}>
                <CreatorProfile handle={handle} locale={params.locale} />
            </Suspense>
        </div>
    )
}

function CreatorProfileSkeleton() {
    return (
        <div className="animate-pulse">
        <div className="relative w-full h-48 bg-gray-200 rounded-lg mb-16"></div>
        <div className="flex flex-col md:flex-row gap-8">
            <div className="md:w-1/3">
            <div className="bg-card rounded-lg shadow p-6 space-y-6">
                <div className="flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-gray-200 mb-4"></div>
                <div className="h-7 w-40 bg-gray-200 rounded mb-2"></div>
                <div className="h-5 w-32 bg-gray-200 rounded mb-4"></div>
                <div className="h-10 w-full bg-gray-200 rounded mb-4"></div>
                <div className="flex space-x-2 mb-4">
                    <div className="h-8 w-8 bg-gray-200 rounded-full"></div>
                    <div className="h-8 w-8 bg-gray-200 rounded-full"></div>
                    <div className="h-8 w-8 bg-gray-200 rounded-full"></div>
                </div>
                </div>
                <div className="space-y-4">
                <div className="h-5 w-full bg-gray-200 rounded"></div>
                <div className="h-5 w-full bg-gray-200 rounded"></div>
                <div className="h-5 w-full bg-gray-200 rounded"></div>
                </div>
            </div>
            </div>
            <div className="md:w-2/3">
            <div className="h-10 w-full bg-gray-200 rounded mb-6"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-200 rounded-lg h-64"></div>
                ))}
            </div>
            </div>
        </div>
        </div>
    )
}

async function CreatorProfile({ handle, locale }: { handle: string, locale: string }) {
    const t = await getTranslations({locale: locale})
        const creator = await getCreator(handle) as IUser | undefined

        if (!creator) {
            notFound()
        }

        const customCss = scopeCreatorCss(creator.customCSS)

        return (
        <div id="creator-profile">
            {customCss && <style>{customCss}</style>}
            <div className="relative">
            {creator.bannerURL ? (
                <div className="relative w-full h-48 overflow-hidden mb-16 border-white/15 border-2">
                    <Image
                        src={creator.bannerURL || "/placeholder.svg"}
                        alt={t("Pages.Creator.handle.banner", {username: creator.username})}
                        fill
                        className="object-cover"
                        priority
                    />
                </div>
            ) : (
                <div className="relative w-full h-48 bg-gradient-to-r from-blue-800 to-blue-600 mb-16"></div>
            )}
            <EditProfileImages params={{handle}} />

            <div className="absolute left-8 bottom-0 transform translate-y-1/2">
                <Avatar className="w-24 h-24 border-4 border-white">
                <AvatarImage
                    src={creator.iconURL || `https://api.dicebear.com/6.x/initials/svg?seed=${creator.username}`}
                    alt={t("Pages.Creator.handle.icon", {username: creator.username})}
                />
                <AvatarFallback>{(creator.username ?? "Unknown").charAt(0)}</AvatarFallback>
                </Avatar>
            </div>
            </div>

            <div className="flex flex-col md:flex-row gap-8">
            <div className="md:w-1/3">
                <div className="bg-card relative card-shadow border-black border-2 p-6 space-y-6">
                <div>
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold">{creator.username}</h1>
                            <p className="text-muted-foreground">@{creator.handle}</p>
                        </div>
                        <SubscribeButton handle={creator.handle ?? handle} />
                    </div>

                </div>

                <div className="space-y-4">
                    <div className="flex items-center text-muted-foreground">
                    <Users className="h-4 w-4 mr-2" />
                    <span>{t("Pages.Creator.handle.followers", {count: creator.followers?.length || 0})}</span>
                    </div>
                </div>


                {creator.about && (
                    <div>
                    <h2 className="font-semibold mb-2">{t("Pages.Creator.handle.about")}</h2>
                    {/* A div, not a p: the about text is paragraphs (and videos) itself */}
                    <div className="text-sm whitespace-pre-line" dangerouslySetInnerHTML={{__html: renderVideoEmbeds(creator.about)}}></div>
                    <EditAbout params={{handle}} />
                    </div>
                )}
                {!creator.about && (
                    <EditAbout params={{handle}} />
                )}

                <div className="mt-4">
                    {creator.socialLinks?.map((link) => {
                        const url = normalizeLink(link.link)
                        if (!url) return null
                        return (
                            <Button asChild variant="ghost" className="w-full justify-start" key={link.link}>
                                <a href={url.href} target="_blank" rel="noopener noreferrer nofollow">
                                    <img src={`https://geticon.io/img?url=${encodeURIComponent(url.origin)}`} alt="" width={20} height={20}/>
                                    <span>{link.name || url.hostname}</span>
                                    <ExternalLink className="h-4 w-4 ml-auto" />
                                </a>
                            </Button>
                        )
                    })}
                    <EditSocialLinks params={{handle}} />
                </div>
                <EditCustomCss params={{handle}} />
                {(creator.badges?.length ?? 0) > 0 && <BadgeShowcase badges={creator.badges} />}
                </div>
            </div>

            <div className="md:w-2/3">
                <Tabs defaultValue="maps">
                    <TabsList className="mb-6">
                        <TabsTrigger value="maps">{t("map", {count: 2})}</TabsTrigger>
                        <TabsTrigger value="datapacks">{t("datapack", {count: 2})}</TabsTrigger>
                        <TabsTrigger value="resourcepacks">{t("resourcepack", {count: 2})}</TabsTrigger>
                    </TabsList>

                    <TabsContent value="maps">
                        <Suspense fallback={<CreatorContentSkeleton />}>
                        <CreatorMaps handle={handle} />
                        </Suspense>
                    </TabsContent>

                    <TabsContent value="datapacks">
                        <Suspense fallback={<CreatorContentSkeleton />}>
                        <CreatorDatapacks handle={handle} />
                        </Suspense>
                    </TabsContent>

                    <TabsContent value="resourcepacks">
                        <Suspense fallback={<CreatorContentSkeleton />}>
                        <CreatorResourcepacks handle={handle} />
                        </Suspense>
                    </TabsContent>
                </Tabs>
            </div>
            </div>
        </div>
        )
}

function CreatorContentSkeleton() {
return (
    <div className="animate-pulse">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-gray-200 h-64"></div>
        ))}
    </div>
    </div>
)
}

async function CreatorMaps({ handle }: { handle: string }) {
    const t = await getTranslations()
    const {documents: maps, totalCount} = await searchContent({creators: [handle], contentType: CollectionNames.Maps, limit: 12, page: 0}, false)

    if (maps.length === 0) {
        return (
        <div className="text-center py-12 bg-muted">
            <p>{t("Pages.Creator.handle.no_creations", {content_type: t("map", {count: 2})})}</p>
        </div>
        )
    }

    return <>
        <Grid content={maps} />
        <CreatorCreationsMore handle={handle} contentType={CollectionNames.Maps} total={totalCount} />
    </>
}

async function CreatorDatapacks({ handle }: { handle: string }) {
    const t = await getTranslations()
    const {documents: datapacks, totalCount} = await searchContent({creators: [handle], contentType: CollectionNames.Datapacks, limit: 12, page: 0}, false)

    if (datapacks.length === 0) {
        return (
        <div className="text-center py-12 bg-muted">
            <p>{t("Pages.Creator.handle.no_creations", {content_type: t("datapack", {count: 2})})}</p>
        </div>
        )
    }

    return <>
        <Grid content={datapacks} />
        <CreatorCreationsMore handle={handle} contentType={CollectionNames.Datapacks} total={totalCount} />
    </>
}

async function CreatorResourcepacks({ handle }: { handle: string }) {
    const t = await getTranslations()
    const {documents: resourcepacks, totalCount} = await searchContent({creators: [handle], contentType: CollectionNames.Resourcepacks, limit: 12, page: 0}, false)

    if (resourcepacks.length === 0) {
        return (
        <div className="text-center py-12 bg-muted">
            <p>{t("Pages.Creator.handle.no_creations", {content_type: t("resourcepack", {count: 2})})}</p>
        </div>
        )
    }

    return <>
        <Grid content={resourcepacks} />
        <CreatorCreationsMore handle={handle} contentType={CollectionNames.Resourcepacks} total={totalCount} />
    </>
}