import { getTranslations } from "next-intl/server"
import BadgeCatalog from "@/components/Badges/BadgeCatalog"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params
    const t = await getTranslations({ locale, namespace: 'Components.Badges.page' })
    return {
        title: t('metadata_title'),
        description: t('description'),
    }
}

export default function BadgesPage() {
    return <BadgeCatalog />
}
