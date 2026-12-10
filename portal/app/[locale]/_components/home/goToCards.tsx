import { Card } from 'components/card'
import { Chevron } from 'components/icons/chevron'
import { EcosystemIcon } from 'components/icons/ecosystemIcon'
import { SparkleIcon } from 'components/icons/sparkleIcon'
import { TunnelIcon } from 'components/icons/tunnelIcon'
import { Link } from 'components/link'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

const destinations = [
  {
    href: '/hemi-stake',
    icon: <SparkleIcon className="text-neutral-400" />,
    id: 'earn',
  },
  { href: '/tunnel', icon: <TunnelIcon className="size-3" />, id: 'tunnel' },
  {
    href: '/explore',
    icon: <EcosystemIcon className="size-3.5" />,
    id: 'explore',
  },
] as const

const GoToCard = ({
  description,
  href,
  icon,
  title,
}: {
  description: string
  href: string
  icon: ReactNode
  title: string
}) => (
  <Card>
    <Link
      className="group/go-to-card flex items-center gap-x-3 rounded-xl p-4 transition-colors hover:bg-neutral-50"
      href={href}
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 [&_svg>path]:transition-colors group-hover/go-to-card:[&_svg>path]:fill-neutral-950">
        {icon}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-y-0.5">
        <span className="text-sm font-semibold text-neutral-950">{title}</span>
        <span className="body-text-medium text-neutral-500">{description}</span>
      </div>
      <Chevron.Right className="shrink-0 group-hover/go-to-card:[&>path]:fill-neutral-950" />
    </Link>
  </Card>
)

export const GoToCards = function () {
  const t = useTranslations('home.go-to')

  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
      {destinations.map(({ href, icon, id }) => (
        <li key={id}>
          <GoToCard
            description={t(`${id}.description`)}
            href={href}
            icon={icon}
            title={t(`${id}.title`)}
          />
        </li>
      ))}
    </ul>
  )
}
