
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react'

import { HERO_SLIDES } from '../../data/heroSlides'

const INTERVAL_MS = 5000
const SWIPE_PX = 50

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function HeroCarousel({ slides = HERO_SLIDES }) {
  const count = slides.length

  const [index, setIndex] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [userPaused, setUserPaused] = useState(reducedMotion)

  const touchX = useRef(null)

  const go = useCallback(
    (nextIndex) => {
      setIndex((nextIndex + count) % count)
    },
    [count]
  )

  const playing = !userPaused && !hovering && count > 1

  useEffect(() => {
    if (!playing) return undefined

    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % count)
    }, INTERVAL_MS)

    return () => clearInterval(timer)
  }, [playing, count])

  if (count === 0) return null

  const handleTouchEnd = (event) => {
    if (touchX.current === null) return

    const difference =
      event.changedTouches[0].clientX - touchX.current

    touchX.current = null

    if (Math.abs(difference) > SWIPE_PX) {
      go(index + (difference < 0 ? 1 : -1))
    }
  }

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      tabIndex={0}
      className="
        relative isolate w-full overflow-hidden
        rounded-2xl bg-gray-950
        shadow-sm
      "
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setHovering(false)
        }
      }}
      onTouchStart={(event) => {
        touchX.current = event.touches[0].clientX
      }}
      onTouchEnd={handleTouchEnd}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') go(index - 1)
        if (event.key === 'ArrowRight') go(index + 1)
      }}
    >
      {/* Slides */}
      <div
        className="
          flex transition-transform duration-700 ease-in-out
          motion-reduce:transition-none
        "
        style={{
          transform: `translateX(-${index * 100}%)`,
        }}
        aria-live={playing ? 'off' : 'polite'}
      >
        {slides.map((slide, i) => (
          <article
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={i !== index}
            className="
              relative flex min-h-[360px] w-full shrink-0
              items-center overflow-hidden
              sm:min-h-[400px]
              lg:min-h-[440px]
            "
          >
            {/* Background image */}
            <img
              src={slide.image}
              alt={slide.imageAlt || ''}
              loading={i === index ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : 'auto'}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                objectPosition: slide.imagePosition || 'center',
              }}
            />

            {/* Readability overlay */}
            <div
              className="
                absolute inset-0
                bg-gradient-to-r
                from-black/80
                via-black/55
                to-black/10
              "
              aria-hidden="true"
            />

            {/* Additional bottom overlay for mobile */}
            <div
              className="
                absolute inset-0
                bg-gradient-to-t
                from-black/30
                via-transparent
                to-transparent
                lg:hidden
              "
              aria-hidden="true"
            />

            {/* Content */}
            <div
              className="
                relative z-10 w-full max-w-2xl
                px-6 py-14 text-white
                sm:px-10
                lg:px-16
              "
            >
              <span
                className="
                  inline-flex items-center gap-2
                  rounded-full border border-white/30
                  bg-white/10 px-3 py-1.5
                  text-xs font-bold uppercase tracking-[0.15em]
                  backdrop-blur-sm
                "
              >
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                {slide.eyebrow}
              </span>

              <h2
                className="
                  mt-5 max-w-xl
                  text-3xl font-extrabold leading-[1.15]
                  tracking-tight
                  sm:text-4xl
                  lg:text-5xl
                  xl:text-6xl
                "
              >
                {slide.title}
              </h2>

              <p
                className="
                  mt-4 max-w-md
                  text-sm leading-7 text-white/85
                  sm:text-base
                  lg:text-lg
                "
              >
                {slide.text}
              </p>

              <Link
                to={slide.to}
                tabIndex={i === index ? 0 : -1}
                className="
                  mt-7 inline-flex items-center justify-center
                  rounded-lg bg-white px-6 py-3.5
                  text-sm font-bold text-gray-900
                  shadow-lg shadow-black/10
                  transition-all duration-200
                  hover:-translate-y-0.5
                  hover:bg-orange-50
                  focus-visible:outline-2
                  focus-visible:outline-offset-4
                  focus-visible:outline-white
                "
              >
                {slide.cta}
                <ChevronRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {/* Previous / Next controls */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous promotion"
            className="
              absolute left-4 top-1/2 z-20
              hidden h-11 w-11 -translate-y-1/2
              items-center justify-center
              rounded-full border border-white/30
              bg-white/90 text-gray-900 shadow-lg
              transition hover:scale-105 hover:bg-white
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-white
              md:flex
            "
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next promotion"
            className="
              absolute right-4 top-1/2 z-20
              hidden h-11 w-11 -translate-y-1/2
              items-center justify-center
              rounded-full border border-white/30
              bg-white/90 text-gray-900 shadow-lg
              transition hover:scale-105 hover:bg-white
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-white
              md:flex
            "
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Pagination and autoplay */}
          <div
            className="
              absolute bottom-5 left-0 right-0 z-20
              flex items-center justify-center gap-2
            "
          >
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to promotion ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
                className={`
                  h-2 rounded-full transition-all duration-300
                  focus-visible:outline-2 focus-visible:outline-white
                  ${i === index
                    ? 'w-8 bg-white'
                    : 'w-2 bg-white/50 hover:bg-white/80'
                  }
                `}
              />
            ))}

            <button
              type="button"
              onClick={() => setUserPaused((paused) => !paused)}
              aria-label={
                userPaused ? 'Play slideshow' : 'Pause slideshow'
              }
              className="
                ml-3 flex h-8 w-8 items-center justify-center
                rounded-full border border-white/40
                bg-white/15 text-white backdrop-blur-sm
                transition hover:bg-white/30
                focus-visible:outline-2 focus-visible:outline-white
              "
            >
              {userPaused ? (
                <Play className="h-3.5 w-3.5" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
