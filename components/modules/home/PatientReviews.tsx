"use client"

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"
import { ArrowLeft, ArrowRight, Quote } from "lucide-react"

const reviews = [
  {
    name: "Ayesha Rahman",
    profession: "School Teacher",
    quote:
      "I found a doctor who understood what I needed and booked a time that worked around my school schedule.",
  },
  {
    name: "Farhan Ahmed",
    profession: "Architect",
    quote:
      "Doctor profiles made it easy to compare specialists, and clear appointment times helped me book a visit that fit my schedule without making several calls.",
  },
  {
    name: "Nusrat Jahan",
    profession: "Bank Officer",
    quote:
      "Seeing available appointment times before booking helped me plan my visit without extra calls.",
  },
  {
    name: "Imran Hossain",
    profession: "Small Business Owner",
    quote:
      "I could review the doctor's experience and choose a suitable appointment from one place.",
  },
  {
    name: "Samira Karim",
    profession: "University Lecturer",
    quote:
      "The process felt clear from choosing a specialist to confirming my appointment. It saved me time.",
  },
  {
    name: "Tanvir Chowdhury",
    profession: "Accountant",
    quote:
      "I appreciated being able to check the doctor's details and availability before making a decision.",
  },
]

const PatientReviews = () => {
  const trackRef = useRef<HTMLDivElement>(null)
  const activeIndexRef = useRef(1)
  const programmaticIndexRef = useRef<number | null>(null)
  const scrollStopTimerRef = useRef<number | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startScrollLeft: number
    moved: boolean
  } | null>(null)
  const [activeIndex, setActiveIndex] = useState(1)
  const [isDragging, setIsDragging] = useState(false)

  const scrollToReview = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const track = trackRef.current
      const firstCard = track?.firstElementChild as HTMLElement | null
      if (!track || !firstCard) return

      const visibleCards =
        window.innerWidth < 768 ? 1 : window.innerWidth < 1024 ? 2 : 3
      const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0
      const cardStep = firstCard.offsetWidth + gap
      const firstCardIndex =
        visibleCards === 3
          ? Math.max(0, Math.min(index - 1, reviews.length - visibleCards))
          : Math.max(0, Math.min(index, reviews.length - visibleCards))
      const scrollLeft = firstCardIndex * cardStep

      setActiveIndex(index)
      activeIndexRef.current = index
      if (Math.abs(track.scrollLeft - scrollLeft) < 1) {
        programmaticIndexRef.current = null
        return
      }

      programmaticIndexRef.current = index
      track.scrollTo({ left: scrollLeft, behavior })
    },
    [],
  )

  const updateCarouselState = useCallback(() => {
    const track = trackRef.current
    if (!track) return

    const firstCard = track.firstElementChild as HTMLElement | null
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0
    const cardStep = firstCard ? firstCard.offsetWidth + gap : 1
    const visibleCards =
      window.innerWidth < 768 ? 1 : window.innerWidth < 1024 ? 2 : 3

    if (programmaticIndexRef.current !== null) {
      setActiveIndex(programmaticIndexRef.current)
      if (scrollStopTimerRef.current !== null) {
        window.clearTimeout(scrollStopTimerRef.current)
      }
      scrollStopTimerRef.current = window.setTimeout(() => {
        programmaticIndexRef.current = null
        scrollStopTimerRef.current = null
      }, 120)
      return
    }

    const firstVisibleIndex = Math.round(track.scrollLeft / cardStep)
    const nextIndex = Math.min(
      reviews.length - 1,
      firstVisibleIndex + (visibleCards === 3 ? 1 : 0),
    )
    setActiveIndex(nextIndex)
    activeIndexRef.current = nextIndex
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const initialFrame = window.requestAnimationFrame(() =>
      scrollToReview(1, "auto"),
    )
    track.addEventListener("scroll", updateCarouselState, { passive: true })
    const handleResize = () =>
      scrollToReview(activeIndexRef.current, "auto")
    window.addEventListener("resize", handleResize)

    return () => {
      window.cancelAnimationFrame(initialFrame)
      track.removeEventListener("scroll", updateCarouselState)
      window.removeEventListener("resize", handleResize)
      if (scrollStopTimerRef.current !== null) {
        window.clearTimeout(scrollStopTimerRef.current)
      }
    }
  }, [scrollToReview, updateCarouselState])

  const navigateReviews = (direction: -1 | 1) => {
    const nextIndex = Math.max(
      0,
      Math.min(reviews.length - 1, activeIndex + direction),
    )
    scrollToReview(nextIndex)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const distance = event.clientX - drag.startX
    if (Math.abs(distance) > 5) {
      drag.moved = true
      setIsDragging(true)
      event.preventDefault()
      event.currentTarget.scrollLeft = drag.startScrollLeft - distance
    }
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null
    setIsDragging(false)
  }

  return (
    <section
      aria-labelledby="patient-reviews-title"
      className="mx-auto max-w-[1600px] overflow-hidden bg-white py-11 lg:pb-[60px] lg:pt-[100px]"
    >
      <div className="mx-auto grid max-w-[1600px] gap-y-7 px-6 sm:px-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-8 md:gap-y-10">
        <h2
          id="patient-reviews-title"
          className="font-heading font-extrabold leading-[1.05] tracking-tight text-[#121814] md:col-start-1 md:row-start-1"
        >
          <span className="block text-[30px] !capitalize md:!text-[44px]">
            Patient experiences
          </span>
          <span className="mt-1 block text-[30px] !capitalize md:!text-[44px]">
            <em className="font-serif font-normal text-emerald-800">
              worth sharing
            </em>
          </span>
        </h2>
        <div
          ref={trackRef}
          role="region"
          aria-label="Patient reviews"
          aria-roledescription="carousel"
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={`patient-reviews-track flex snap-x snap-mandatory gap-[14px] overflow-x-auto cursor-grab md:col-span-2 md:row-start-2 md:gap-5 ${
            isDragging ? "is-dragging" : ""
          }`}
        >
          {reviews.map((review, index) => (
            <article
              key={review.name}
              aria-label={`Review ${index + 1} of ${reviews.length}`}
              className={`flex min-h-[240px] w-[90%] shrink-0 snap-start flex-col justify-between rounded-[20px] p-6 transition-colors duration-300 md:min-h-[290px] md:w-[calc((100%_-_1.25rem)_/_2)] md:p-8 lg:w-[calc((100%_-_2.5rem)_/_3)] ${
                activeIndex === index
                  ? "bg-emerald-950 text-white"
                  : "bg-emerald-50 text-[#1a211b]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <Quote
                    className={`mb-5 size-9 ${
                      activeIndex === index ? "text-emerald-300" : "text-emerald-800"
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <blockquote
                  className={`transition-colors ${
                    activeIndex === index
                      ? "text-base font-semibold leading-6 text-white sm:text-lg sm:leading-[1.4] md:text-xl"
                      : "text-base font-medium leading-7 text-[#1a211b] md:text-lg"
                  }`}
                >
                  “{review.quote}”
                </blockquote>
              </div>
              <div
                className={`mt-7 flex items-center gap-3 border-t pt-5 ${
                  activeIndex === index
                    ? "border-emerald-800"
                    : "border-emerald-100"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-[42px] shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    activeIndex === index
                      ? "bg-emerald-900 text-emerald-100"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {review.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")}
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold leading-tight ${
                      activeIndex === index ? "text-white" : "text-[#121814]"
                    }`}
                  >
                    {review.name}
                  </p>
                  <p
                    className={`mt-1 text-xs leading-tight ${
                      activeIndex === index ? "text-emerald-200" : "text-slate-600"
                    }`}
                  >
                    {review.profession}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 pb-1 md:col-start-2 md:row-start-1">
          <span className="min-w-14 select-none text-right text-sm tabular-nums">
            <span className="font-bold text-[#121814]" aria-live="polite">
              {String(activeIndex + 1).padStart(2, "0")}
            </span>
            <span className="font-medium text-[#8c9088]">
              {" "}/ {String(reviews.length).padStart(2, "0")}
            </span>
          </span>
          <button
            type="button"
            aria-label="Previous review"
            onClick={() => navigateReviews(-1)}
            disabled={activeIndex === 0}
            className="inline-flex size-[42px] items-center justify-center rounded-full border border-emerald-800 bg-transparent text-emerald-900 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next review"
            onClick={() => navigateReviews(1)}
            disabled={activeIndex === reviews.length - 1}
            className="inline-flex size-[42px] items-center justify-center rounded-full border border-emerald-800 bg-emerald-800 text-white transition-transform hover:scale-105 hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}

export default PatientReviews
