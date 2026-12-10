import {
  type EventDataMap,
  type EventWithData,
  type EventWithoutData,
} from 'app/analyticsEvents'
import { Card } from 'components/card'
import { ExternalLink } from 'components/externalLink'
import { ArrowDownLeftIcon } from 'components/icons/arrowDownLeftIcon'
import { Image } from 'components/image'
import { useUmami } from 'hooks/useUmami'

type Tracking =
  | { event: EventWithoutData; eventData?: never }
  | {
      [E in EventWithData]: { event: E; eventData: EventDataMap[E] }
    }[EventWithData]

type Props = Tracking & {
  category: string
  href: string
  logo: string
  name: string
}

export const AppCard = function ({
  category,
  event,
  eventData,
  href,
  logo,
  name,
}: Props) {
  const { enabled, track } = useUmami()

  return (
    <Card>
      <ExternalLink
        className="group/app-card flex items-center gap-x-2.5 rounded-xl p-3 transition-colors hover:bg-neutral-50"
        href={href}
        onClick={enabled ? () => track(event, eventData) : undefined}
      >
        <Image alt="" className="size-8 rounded-md" src={logo} />
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium text-neutral-950">{name}</span>
          <span className="text-xs text-neutral-500">{category}</span>
        </div>
        <ArrowDownLeftIcon className="ml-auto shrink-0 group-hover/app-card:[&>path]:fill-neutral-950" />
      </ExternalLink>
    </Card>
  )
}
