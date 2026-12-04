"use client"

import { IContentDoc, CollectionNames, } from "@/app/api/types";
import Image from 'next/image'
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatRating, tagLabel } from "@/app/api/utils";
import { convertToType } from "@/app/api/content";
import { Badge } from "@/components/ui/badge";
import { useTags } from "@/app/api/hooks/creations";
import CreatorCard from "@/components/Creator/CreatorCard";
import Rating, { submitRating } from "@/components/Creations/Page/Rating";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import RecommendedCreations from "./RecommendedCreations";
import Community from "./Community/Community";
import CommunityTeaser from "./Community/CommunityTeaser";
import { toast } from "sonner";
import { useState } from "react";
import DownloadButton from "@/components/ui/client_buttons/DownloadButton";
import CreationOptions from "./CreationOptions";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { watermarkKlipyGifs } from "@/app/api/gifs";

/**
 * The map component represents all the information displayed on a map page
 * @param map The map to display
 * @param privileged If the user is privileged to see the content
 */
export default function Creation({ creation, collectionName }: { creation: IContentDoc, collectionName: CollectionNames }) {
    const t = useTranslations()
    const locale = useLocale();
    const format = useFormatter();
    // Updated after the visitor rates, so the new average shows without a reload
    const [rating, setRating] = useState({ value: creation.rating, count: creation.ratings?.length ?? 0 })
    // A fixed time zone so the server and browser render the same date (avoids hydration mismatches)
    // Older creations store dates in seconds rather than milliseconds
    const formatDate = (date: number) => format.dateTime(new Date(date < 10000000000 ? date * 1000 : date), { dateStyle: "medium", timeZone: "UTC" })

    const onRate = async (value: number) => {
        const result = await submitRating(value, creation)
        if (result === "already_rated") {
            toast(t('Components.Creations.Page.Rating.already_rated'))
        } else if (result === "error") {
            toast.error(t('Components.Creations.Page.Rating.error'))
        } else {
            setRating({ value: result, count: rating.count + 1 })
            toast.success(t('Components.Creations.Page.Rating.thanks'))
        }
    }
    const contentType = convertToType(collectionName);
    const { tags } = useTags(contentType)

    let title = creation.title
    let description = creation.description
    let shortDescription = creation.shortDescription

    if (creation.translations && creation.translations[locale] && creation.translations[locale].approved) {
        title = creation.translations[locale].title
        description = creation.translations[locale].description
        shortDescription = creation.translations[locale].shortDescription
    }

    let videoID = ""
    if (creation.videoUrl && creation.videoUrl.includes("?v=")) {
        videoID = creation.videoUrl.substring(creation.videoUrl.indexOf("?v=") + 3, (creation.videoUrl.lastIndexOf("&") > 0) ? creation.videoUrl.lastIndexOf("&") : creation.videoUrl.length)
    } else if (creation.videoUrl) {
        videoID = creation.videoUrl.substring(creation.videoUrl.lastIndexOf("/") + 1)
    }
    if (!/^[\w-]{6,20}$/.test(videoID)) {
        videoID = ""
    }

    const toIsoDate = (date: number) => new Date(date < 10000000000 ? date * 1000 : date).toISOString()

    let jsonLd = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: title,
        applicationCategory: "Game",
        operatingSystem: "Windows, macOS, Linux",
        description: shortDescription || (description ?? "").substring(0, 160),
        datePublished: toIsoDate(creation.createdDate),
        dateModified: toIsoDate(creation.updatedDate ?? creation.createdDate),
        author: {
            "@type": "Person",
            name: creation.creators && creation.creators.length > 0 ? creation.creators[0].username : "Unknown",
        },
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
        },
        image: creation.images && creation.images.length > 0 ? creation.images[0] : undefined,
        downloadUrl: creation.files?.[0] ? (creation.files[0].url ?? creation.files[0].worldUrl ?? creation.files[0].dataUrl ?? creation.files[0].resourceUrl) : undefined,
    }

    if (creation.rating > 0 && creation.ratings && creation.ratings.length > 0) {
        // @ts-ignore
        jsonLd.aggregateRating = {
            "@type": "AggregateRating",
            ratingValue: formatRating(creation.rating, 1),
            ratingCount: creation.ratings.length,
            bestRating: "5",
            worstRating: "1",
        }
    }

    let minecraftVersion = ""
    if (creation.files && creation.files.length > 0) {
        if (typeof creation.files[0].minecraftVersion === "string") {
            minecraftVersion = creation.files[0].minecraftVersion
        } else if (creation.files[0].minecraftVersion && creation.files[0].minecraftVersion.length > 0) {
            let versions = creation.files[0].minecraftVersion.filter((version: string) => version !== "")
            if (versions.length < 3) {
                minecraftVersion = versions.join(", ")
            } else {
                minecraftVersion = versions[0] + " - " + versions[versions.length - 1]
            }
        } else {
            minecraftVersion = ""
        }
    }

    return (
        <div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
            <div className="w-full max-h-96 relative">
                <div className="w-full max-h-96 object-cover object-center hidden md:block">
                    <Image className="w-full max-h-96 object-cover object-center opacity-20" width={1920} height={1080} src={creation.images && creation.images.length > 0 ? creation.images[0] : '/defaultBanner.png'} alt={t('Components.Creations.Page.logo_alt', { title: title, type: t(creation.type, { count: 1 }) })}></Image>
                </div>
                <div className="w-full h-full object-cover object-center aspect-video z-2 mx-auto md:absolute md:top-5">
                    <Image className="max-w-xl w-full mx-auto object-cover object-center aspect-video" width={1280} height={720} src={creation.images && creation.images.length > 0 ? creation.images[0] : '/defaultBanner.png'} alt={t('Components.Creations.Page.logo_alt', { title: title, type: t(creation.type, { count: 1 }) })} priority></Image>
                </div>
                <div className="w-full h-8 object-cover object-center aspect-video z-2 hidden md:flex md:absolute md:bottom-[-15px] gap-1 justify-center">
                    {minecraftVersion !== "" && <Badge className="text-md">{minecraftVersion}</Badge>}
                    {
                        (creation.type === "map") ? <><Link href={`/${creation.type}s`}><Badge variant="secondary" className="text-md">{t(creation.type, { count: 1 })}</Badge></Link></> :
                            (creation.type === "datapack") ? <><Link href={`/${creation.type}s`}><Badge variant="secondary" className="text-md">{t('datapack', { count: 1 })}</Badge></Link></> :
                                <><Link href={`/${creation.type}s`}><Badge variant="secondary" className="text-md">{t('resourcepack', { count: 1 })}</Badge></Link></>
                    }
                    {creation.tags?.filter(tag => tag).slice(0, 6).map(tag => <Link key={tag} href={{ pathname: `/${creation.type}s`, query: { includeTags: tag } }}><Badge variant="secondary" className="text-md">{tagLabel(t, tag)}</Badge></Link>)}
                </div>
            </div>
            <div className="max-w-5xl mx-auto mt-3 md:mt-10">
                <div className="flex flex-col sm:flex-row gap-4 mb-2 items-center">

                    <div className="flex flex-row gap-2 items-start">

                    </div>
                </div>
                <div className="flex flex-col md:flex-row gap-15">
                    <div className="lg:text-lg flex-1 list-disc">
                        <h1 className="text-4xl font-extrabold sm:text-left text-center mb-5">{title}</h1>
                        {videoID && videoID.length > 0 && <div className="aspect-video mb-5">
                            <iframe src={`https://www.youtube.com/embed/${videoID}?autoplay=0&amp;rel=0&amp;origin=https://mccreations.net`} title={t('Components.Creations.Page.video_title', { title, creator: creation.creators?.[0]?.username ?? "" })} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" className="w-full h-full"></iframe>
                        </div>}
                        <div dangerouslySetInnerHTML={{ __html: watermarkKlipyGifs(closeSpoilers(description)) }}>

                        </div>
                        {creation.images && creation.images.length > 1 && <div className="mt- max-w-5xl">
                            <Carousel plugins={[Autoplay({ delay: 4000 })]}>
                                <CarouselContent>
                                    {creation.images.slice(1, creation.images.length).map(image => <CarouselItem key={image}>
                                        <Image className="aspect-video object-cover object-center" width={1920} height={1080} src={image} alt={t('Components.Creations.Page.images_alt', { index: creation.images.indexOf(image) + 1, total: creation.images.length, title: title })}></Image>
                                    </CarouselItem>) ?? <CarouselItem><div className="aspect-video object-cover object-center"></div></CarouselItem>}
                                </CarouselContent>
                                <CarouselNext />
                                <CarouselPrevious />
                            </Carousel>
                        </div>}
                    </div>
                    <div className="flex flex-col gap-6 w-full md:w-[400px] flex-shrink-0">
                        {/* Download and Options */}
                        <div className="flex flex-col gap-1 items-start justify-center md:justify-start">
                            {creation.files && creation.files.length > 0 && <DownloadButton slug={creation.slug} file={creation.files[0]} contentType={contentType} className="px-6 py-5 w-full" />}
                            <CreationOptions creation={creation} />
                        </div>

                        {/* Info Card */}
                        <div className="bg-card border-gray-950 border-2 p-5 w-full">
                            <div className="flex flex-col gap-2">
                                {(creation.creators ?? []).map(creator => <CreatorCard creator={creator} key={creator.username} />)}
                            </div>
                            <hr className="my-2"></hr>
                            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                                <div>
                                    <Rating value={rating.value} currentRating={rating.value} ratings={Array(rating.count).fill(0)} showCount={true} onRate={onRate} />
                                </div>
                                <div className="flex flex-row">
                                    <span className="flex-1">{t('Components.Creations.Page.Sidebar.downloads')}</span>
                                    <span>{creation.downloads}</span>
                                </div>
                                <div className="flex flex-row">
                                    <span className="flex-1">{t('Components.Creations.Page.Sidebar.created_date')}</span>
                                    <span>{formatDate(creation.createdDate)}</span>
                                </div>
                                {creation.updatedDate && <div className="flex flex-row">
                                    <span className="flex-1">{t('Components.Creations.Page.Sidebar.updated_date')}</span>
                                    <span>{formatDate(creation.updatedDate)}</span>
                                </div>}
                                <div className="flex flex-row">
                                    <span className="flex-1">{t('Components.Creations.Page.Sidebar.content_version')}</span>
                                    <span>{creation.files?.[0]?.contentVersion}</span>
                                </div>
                            </div>
                        </div>

                        {/* Keeps the conversation visible above the fold; the full section is below */}
                        <CommunityTeaser creation={creation} collection={collectionName} />
                    </div>
                </div>
                <Community creation={creation} collection={collectionName} />
                <div>
                    {creation.tags && creation.tags.length > 0 && <RecommendedCreations creation={creation} />}
                </div>
                <div>

                </div>
            </div>
        </div>
    )
}

/** Strips the open attribute from spoiler <details> so they render collapsed (older descriptions saved open="true"/"false") */
function closeSpoilers(html: string) {
    return html?.replace(/<details\b([^>]*?)\s+open(?:=(?:"[^"]*"|'[^']*'|[^\s>]*))?/gi, '<details$1')
}
