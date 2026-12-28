"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Stethoscope,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { getDoctors } from "@/services/doctor.services"
import { getSpecialties as getSpecialtyOptions } from "@/services/specialty.services"
import type { IDoctor } from "@/types/doctor.types"

const pageSize = 12
const doctorPlaceholder = "/images/doctor-placeholder.svg"
const emptyDoctors: IDoctor[] = []
const sortOptions = {
  rating: { sortBy: "averageRating", sortOrder: "desc" },
  experience: { sortBy: "experience", sortOrder: "desc" },
  feeLow: { sortBy: "appointmentFee", sortOrder: "asc" },
  feeHigh: { sortBy: "appointmentFee", sortOrder: "desc" },
} as const

type SortOption = keyof typeof sortOptions

const getDoctorSpecialties = (doctor: IDoctor) =>
  (doctor.specialties ?? []).flatMap((entry) => {
    if (typeof entry === "string") return entry.trim() ? [entry.trim()] : []

    const specialty = entry.specialty
    const title =
      entry.title ??
      entry.specialtyName ??
      entry.name ??
      (typeof specialty === "object" ? specialty?.title : specialty)

    return typeof title === "string" && title.trim() ? [title.trim()] : []
  })

const formatFee = (fee: number) =>
  Number.isFinite(fee)
    ? new Intl.NumberFormat("en-BD", {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 0,
      }).format(fee)
    : "Ask for fee"

const DoctorPhoto = ({ name, src }: { name: string; src?: string }) => {
  const [hasError, setHasError] = useState(false)

  return (
    <Image
      src={hasError ? doctorPlaceholder : src?.trim() || doctorPlaceholder}
      alt={`${name} profile`}
      fill
      sizes="(max-width: 640px) 96px, 112px"
      className="object-cover"
      unoptimized
      onError={() => setHasError(true)}
    />
  )
}

const DoctorCard = ({ doctor }: { doctor: IDoctor }) => {
  const specialties = getDoctorSpecialties(doctor)
  const rating = Number.isFinite(doctor.averageRating)
    ? doctor.averageRating.toFixed(1)
    : "New"

  return (
    <article className="flex h-full flex-col rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg">
      <div className="flex min-w-0 items-center gap-4">
        <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-emerald-50 sm:size-28">
          <DoctorPhoto
            key={doctor.profilePhoto || doctor.id}
            name={doctor.name}
            src={doctor.profilePhoto}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 font-heading text-lg font-bold text-slate-950">
            {doctor.name}
          </h2>
          <p className="mt-1 text-sm font-medium text-emerald-900">
            {doctor.designation || "Clinical specialist"}
          </p>
          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
            <MapPin className="size-3.5 shrink-0 text-emerald-800" aria-hidden="true" />
            <span className="line-clamp-1">
              {doctor.currentWorkingPlace || "Practice location not listed"}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {specialties.length > 0 ? (
          <>
            {specialties.slice(0, 3).map((specialty) => (
              <span
                key={specialty}
                className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900"
              >
                {specialty}
              </span>
            ))}
            {specialties.length > 3 ? (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                +{specialties.length - 3}
              </span>
            ) : null}
          </>
        ) : (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Specialty not listed
          </span>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-3 divide-x divide-emerald-100 rounded-xl bg-emerald-50/80 py-3 text-center">
        <div className="px-1">
          <dt className="text-[11px] font-medium text-slate-600">Experience</dt>
          <dd className="mt-1 font-heading text-base font-semibold text-slate-950">
            {doctor.experience != null ? `${doctor.experience} yrs` : "—"}
          </dd>
        </div>
        <div className="px-1">
          <dt className="text-[11px] font-medium text-slate-600">Rating</dt>
          <dd className="mt-1 inline-flex items-center gap-1 font-heading text-base font-semibold text-emerald-900">
            <Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            {rating}
          </dd>
        </div>
        <div className="min-w-0 px-1">
          <dt className="text-[11px] font-medium text-slate-600">Fee</dt>
          <dd className="mt-1 truncate font-heading text-base font-semibold text-slate-950">
            {formatFee(doctor.appointmentFee)}
          </dd>
        </div>
      </dl>

      <p className="mt-4 min-h-10 flex-1 line-clamp-2 text-sm leading-5 text-slate-600">
        {doctor.qualification || "Qualification not listed"}
      </p>

      <Link
        href={`/consultation/doctor/${encodeURIComponent(doctor.id)}`}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
      >
        View Profile
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  )
}

const DoctorsList = () => {
  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [specialtyTitle, setSpecialtyTitle] = useState("")
  const [gender, setGender] = useState("")
  const [sortOption, setSortOption] = useState<SortOption>("rating")
  const [page, setPage] = useState(1)
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false)
  const [draftSpecialty, setDraftSpecialty] = useState("")
  const [draftGender, setDraftGender] = useState("")
  const [draftSort, setDraftSort] = useState<SortOption>("rating")

  const queryString = useMemo(() => {
    const sort = sortOptions[sortOption]
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      sortBy: sort.sortBy,
      sortOrder: sort.sortOrder,
      "user.status": "ACTIVE",
    })
    if (appliedSearch) params.set("searchTerm", appliedSearch)
    if (specialtyTitle) params.set("specialties.specialty.title", specialtyTitle)
    if (gender) params.set("gender", gender)
    return params.toString()
  }, [appliedSearch, gender, page, sortOption, specialtyTitle])

  const doctorsQuery = useQuery({
    queryKey: ["doctors", queryString],
    queryFn: async () => {
      const response = await getDoctors(queryString)
      if (!response.success) {
        throw new Error(response.message || "Doctor profiles could not be loaded.")
      }
      return response
    },
  })
  const specialtiesQuery = useQuery({
    queryKey: ["consultation-specialties"],
    queryFn: getSpecialtyOptions,
  })

  const doctors = doctorsQuery.data?.data ?? emptyDoctors
  const total = doctorsQuery.data?.meta?.total ?? doctors.length
  const totalPages = doctorsQuery.data?.meta?.totalPages ?? 1
  const firstResult = total === 0 ? 0 : (page - 1) * pageSize + 1
  const lastResult = Math.min(page * pageSize, total)
  const filtersAreActive = Boolean(appliedSearch || specialtyTitle || gender || sortOption !== "rating")
  const activeMobileFilterCount = [specialtyTitle, gender, sortOption !== "rating" ? sortOption : ""].filter(Boolean).length

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(searchInput.trim())
  }

  const openMobileFilter = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraftSpecialty(specialtyTitle)
      setDraftGender(gender)
      setDraftSort(sortOption)
    }
    setIsMobileFilterOpen(nextOpen)
  }

  const applyMobileFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSpecialtyTitle(draftSpecialty)
    setGender(draftGender)
    setSortOption(draftSort)
    setAppliedSearch(searchInput.trim())
    setPage(1)
    setIsMobileFilterOpen(false)
  }

  const clearFilters = () => {
    setSearchInput("")
    setAppliedSearch("")
    setSpecialtyTitle("")
    setGender("")
    setSortOption("rating")
    setDraftSpecialty("")
    setDraftGender("")
    setDraftSort("rating")
    setPage(1)
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <header className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-800">
          Find the right care
        </p>
        <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-slate-950 sm:mt-3 sm:text-4xl">
          Find a doctor
        </h1>
        <p className="mt-3 hidden text-sm leading-6 text-slate-600 sm:block sm:text-base">
          Search doctors by name or expertise, then refine your results by specialty, experience, or consultation fee.
        </p>
      </header>

      {/* Mobile compact search + right-side filter sheet */}
      <section className="mt-5 sm:hidden" aria-label="Search and filter doctors">
        <form onSubmit={applySearch} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search doctors..."
              aria-label="Search doctors by name, qualification, or workplace"
              className="h-11 bg-white pl-10"
            />
          </div>

          <Sheet open={isMobileFilterOpen} onOpenChange={openMobileFilter}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Open filters"
                  className="relative h-11 w-11 shrink-0 border-emerald-200 bg-white text-emerald-900"
                />
              }
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              {activeMobileFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">
                  {activeMobileFilterCount}
                </span>
              )}
            </SheetTrigger>

            <SheetContent side="right" className="w-[min(22rem,88vw)] p-0">
              <SheetHeader className="border-b px-5 py-4 pr-12">
                <SheetTitle>Filter doctors</SheetTitle>
                <SheetDescription>Refine results by specialty, gender, or sort order.</SheetDescription>
              </SheetHeader>

              <form onSubmit={applyMobileFilters} className="flex flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">Search doctors</span>
                    <span className="relative block">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <Input
                        type="search"
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        placeholder="Name, qualification, workplace..."
                        className="h-11 pl-10"
                      />
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">Specialty</span>
                    <select
                      value={draftSpecialty}
                      onChange={(event) => setDraftSpecialty(event.target.value)}
                      disabled={specialtiesQuery.isError}
                      className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">All specialties</option>
                      {(specialtiesQuery.data?.data ?? []).map((specialty) => (
                        <option key={specialty.id} value={specialty.title}>
                          {specialty.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">Gender</span>
                    <select
                      value={draftGender}
                      onChange={(event) => setDraftGender(event.target.value)}
                      className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <option value="">Any gender</option>
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">Sort by</span>
                    <select
                      value={draftSort}
                      onChange={(event) => setDraftSort(event.target.value as SortOption)}
                      className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <option value="rating">Top rated</option>
                      <option value="experience">Most experienced</option>
                      <option value="feeLow">Fee: low to high</option>
                      <option value="feeHigh">Fee: high to low</option>
                    </select>
                  </label>
                </div>

                <SheetFooter className="border-t bg-slate-50 px-5 py-4">
                  <Button type="submit" className="h-11 w-full gap-2 bg-emerald-800 text-white hover:bg-emerald-900">
                    <Search className="size-4" aria-hidden="true" />
                    Search
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full"
                    onClick={() => {
                      clearFilters()
                      setIsMobileFilterOpen(false)
                    }}
                  >
                    Clear filters
                  </Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        </form>
      </section>

      {/* Desktop filter bar (unchanged) */}
      <section
        className="mt-8 hidden rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:block sm:p-5"
        aria-label="Search and filter doctors"
      >
        <form onSubmit={applySearch} className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[minmax(16rem,1.5fr)_repeat(3,minmax(10rem,1fr))_auto]">
          <label className="block xl:col-span-1">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Search doctors</span>
            <span className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, qualification, workplace..."
                aria-label="Search doctors by name, qualification, or workplace"
                className="h-11 pl-10"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Specialty</span>
            <select
              value={specialtyTitle}
              onChange={(event) => {
                setSpecialtyTitle(event.target.value)
                setPage(1)
              }}
              disabled={specialtiesQuery.isError}
              className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">All specialties</option>
              {(specialtiesQuery.data?.data ?? []).map((specialty) => (
                <option key={specialty.id} value={specialty.title}>
                  {specialty.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Gender</span>
            <select
              value={gender}
              onChange={(event) => {
                setGender(event.target.value)
                setPage(1)
              }}
              className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">Any gender</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Sort by</span>
            <select
              value={sortOption}
              onChange={(event) => {
                setSortOption(event.target.value as SortOption)
                setPage(1)
              }}
              className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm text-slate-700 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="rating">Top rated</option>
              <option value="experience">Most experienced</option>
              <option value="feeLow">Fee: low to high</option>
              <option value="feeHigh">Fee: high to low</option>
            </select>
          </label>

          <Button type="submit" className="h-11 gap-2 px-5">
            <Search className="size-4" aria-hidden="true" />
            Search
          </Button>
        </form>

        {specialtiesQuery.isError || filtersAreActive ? (
          <div className="mt-4 flex min-h-6 flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            {specialtiesQuery.isError ? (
              <p className="text-xs text-slate-500" role="alert">
                Specialty filter is temporarily unavailable.
              </p>
            ) : null}
            {filtersAreActive ? (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="mt-5 sm:mt-8" aria-label="Doctor results">
        <div className="mb-4 hidden flex-wrap items-end justify-between gap-2 sm:flex">
          <div>
            <h2 className="font-heading text-xl font-bold text-slate-950">Available doctors</h2>
            {!doctorsQuery.isError ? (
              <p className="mt-1 text-sm text-slate-600">
                {total === 0
                  ? "No doctors found"
                  : `Showing ${firstResult}–${lastResult} of ${total} doctors`}
              </p>
            ) : null}
          </div>
        </div>

        {doctorsQuery.isError ? (
          <div className="rounded-xl border border-red-200 bg-white p-6 text-center" role="alert">
            <p className="font-semibold text-red-800">We couldn’t load doctor profiles.</p>
            <p className="mt-1 text-sm text-slate-600">Please check your connection and try again.</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void doctorsQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : doctorsQuery.isPending || doctorsQuery.isFetching ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading doctor profiles">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="min-h-72 animate-pulse rounded-2xl border border-emerald-100 bg-white p-5">
                <div className="flex gap-4">
                  <div className="size-24 rounded-xl bg-emerald-100" />
                  <div className="flex-1 space-y-3 pt-2">
                    <div className="h-5 w-3/4 rounded bg-emerald-100" />
                    <div className="h-4 w-1/2 rounded bg-emerald-50" />
                  </div>
                </div>
                <div className="mt-5 h-16 rounded-xl bg-emerald-50" />
                <div className="mt-5 h-11 rounded-lg bg-emerald-100" />
              </div>
            ))}
          </div>
        ) : doctors.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {doctors.map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-emerald-200 bg-white px-5 py-12 text-center">
            <Stethoscope className="mx-auto size-8 text-emerald-700" aria-hidden="true" />
            <h3 className="mt-3 font-heading text-lg font-bold text-slate-950">
              No doctors match your search
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Try another name or clear your filters to see more doctors.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}

        {!doctorsQuery.isError && !doctorsQuery.isPending && !doctorsQuery.isFetching ? (
          <p className="mt-4 text-center text-sm text-slate-600 sm:hidden">
            {total === 0
              ? "No doctors found"
              : `Showing ${firstResult}–${lastResult} of ${total} doctors`}
          </p>
        ) : null}

        {!doctorsQuery.isError && totalPages > 1 ? (
          <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Doctor result pages">
            <Button
              type="button"
              variant="outline"
              className="gap-1"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || doctorsQuery.isFetching}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Previous
            </Button>
            <span className="text-sm font-medium text-slate-600" aria-live="polite">
              Page {page} of {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              className="gap-1"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages || doctorsQuery.isFetching}
            >
              Next
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </nav>
        ) : null}
      </section>
    </div>
  )
}

export default DoctorsList
