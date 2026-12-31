import { useScrollFades } from 'hooks/useScrollFades'
import { type ReactNode, type RefObject } from 'react'

const ScrollFade = ({
  className,
  fadeRef,
}: {
  className: string
  fadeRef: RefObject<HTMLDivElement | null>
}) => (
  <div
    aria-hidden
    className={`pointer-events-none absolute inset-x-0 h-12 from-white opacity-0 transition-opacity duration-200 motion-reduce:transition-none ${className}`}
    ref={fadeRef}
  />
)

type Props = {
  children: ReactNode
  className?: string
}

export const ScrollFadeArea = function ({ children, className = '' }: Props) {
  const { contentRef, fadeAboveRef, fadeBelowRef, onScroll, scrollRef } =
    useScrollFades()
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        className="flex flex-1 flex-col overflow-y-auto"
        onScroll={onScroll}
        ref={scrollRef}
      >
        <div className={`flex flex-1 flex-col ${className}`} ref={contentRef}>
          {children}
        </div>
      </div>
      <ScrollFade className="top-0 bg-gradient-to-b" fadeRef={fadeAboveRef} />
      <ScrollFade
        className="bottom-0 bg-gradient-to-t"
        fadeRef={fadeBelowRef}
      />
    </div>
  )
}
