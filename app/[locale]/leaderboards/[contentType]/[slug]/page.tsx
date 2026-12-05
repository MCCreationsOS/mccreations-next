import { getLeaderboard } from "@/app/api/community"
import { fetchDatapack, fetchMap } from "@/app/api/content"
import Image from "next/image"
import styles from '../../leaderboard.module.css'
import { Link } from "@/i18n/navigation"
import { getFormatter, getTranslations } from "next-intl/server"
import DownloadButton from "@/components/ui/client_buttons/DownloadButton"
import Rating from "@/components/Creations/Page/Rating"
import { ContentTypes } from "@/app/api/types"
import { Badges } from "@/components/Badges/Badges"

export default async function Page(props: {params: Promise<{locale: string, contentType: ContentTypes, slug: string}>}) {
    const params = await props.params;
    const t = await getTranslations({locale: params.locale});
    const formatter = await getFormatter();
    let leaderboard = await getLeaderboard(params.contentType, params.slug)
    let creation = undefined
    let title = ""
    switch (params.contentType) {
        case 'map':
            let res = await fetchMap(params.slug)
            if(res && typeof res === "object" && '_id' in res) {
                creation = res
            }
            break;
        case 'datapack':
            let datapack = await fetchDatapack(params.slug)
            if(datapack && typeof datapack === "object" && '_id' in datapack) {
                creation = datapack
            }
            break;
    }

    if(!creation) {
        let words = params.slug.split("_")
        for(let i = 0; i < words.length; i++) {
            title += words[i].charAt(0).toUpperCase() + words[i].slice(1) + " "
        }
    }

    const formatTime = (time: number) => {
        let hours = Math.floor(time / 60 / 60 / 20)
        let minutes = Math.floor((time / 60 / 20) % 60)
        let seconds = Math.floor((time / 20) % 60)
        let ticks = Math.floor(time % 20)
        return `${hours}h ${minutes}m ${seconds}s ${ticks}t`
    }

    const imageSrc = creation?.images?.[0] ?? "/defaultBanner.png"

    if(!leaderboard) {
        return <div style={{height: "80vh"}}>
        <div className={styles.leaderboard}>
            {(creation) ? <Image priority src={imageSrc} width={1920} height={1080} alt="" className={styles.background_image}></Image> : <div className={styles.background_image}></div>}
            <div className={styles.information}>
                <div className={styles.creation_title}>
                    {creation && <Image priority src={imageSrc} width={1920} height={1080} alt="" className={styles.image}></Image>}
                    <div>
                        <h1 className={styles.title}>{creation?.title ?? title}</h1>
                        <div className='map_download_stack'>
                            {(creation?.files) ? <DownloadButton contentType={creation.type} slug={creation.slug} file={creation.files[0]} />: <></>}
                            {creation && <Rating value={creation.rating} currentRating={creation.rating} ratings={creation.ratings} onRate={() => {}} canChange={false} showCount={false} />}
                        </div>
                    </div>
                </div>
                <div>
                    <h3 className={styles.title}>{t('Pages.Leaderboards.contentType.slug.not_found')}</h3>
                </div>
            </div>

        </div>
    </div>
    }
    return (
        <div style={{height: "80vh"}}>
            <div className={styles.leaderboard}>
                {(creation) ? <Image priority src={imageSrc} width={1920} height={1080} alt="" className={styles.background_image}></Image> : <div className={styles.background_image}></div>}
                <div className={styles.information}>
                    <div className={styles.creation_title}>
                        {creation && <Link className={styles.image} href={(creation) ? `/${creation.type}s/${creation.slug}` : ""}><Image priority src={imageSrc} width={1920} height={1080} alt="" className={styles.image}></Image></Link>}
                        <div>
                        <Link href={(creation) ? `/${creation.type}s/${creation.slug}` : ""}><h1 className={styles.title}>{creation?.title ?? title}</h1></Link>
                            <div className='map_download_stack'>
                                {(creation?.files) ? <DownloadButton contentType={creation.type} slug={creation.slug} file={creation.files[0]} />: <></>}
                                {creation && <Rating value={creation.rating} currentRating={creation.rating} ratings={creation.ratings} onRate={() => {}} canChange={false} showCount={false} />}
                            </div>
                        </div>
                    </div>
                    <table className={styles.leaderboard_table}>
                        <thead>
                            <tr>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.rank')}</th>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.player')}</th>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.time')}</th>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.date')}</th>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.device')}</th>
                                <th className={styles.leaderboard_table_data}>{t('Pages.Leaderboards.contentType.slug.location')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {leaderboard.scores.sort((a, b) => {
                                    if(a.score_type !== "highest_score") return a.score - b.score
                                    return b.score - a.score
                                }).map((entry, index) => (
                                <tr key={`${entry.username}-${entry.date}-${index}`}>
                                    <td className={styles.leaderboard_table_data}>{index + 1}</td>
                                    <td className={styles.leaderboard_table_data}><span className="inline-flex items-center gap-1.5">{entry.username}{entry.handle && <Badges handle={entry.handle} max={2} />}</span></td>
                                    <td className={styles.leaderboard_table_data}>{entry.score_type === "time" ? formatTime(entry.score) : entry.score}</td>
                                    <td className={styles.leaderboard_table_data}>{formatter.dateTime(new Date(entry.date), {
                                        timeStyle: "short",
                                        dateStyle: "medium"
                                    })}</td>
                                    <td className={styles.leaderboard_table_data}>{entry.device}</td>
                                    <td className={styles.leaderboard_table_data}>{entry.location}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </div>
    )
}
