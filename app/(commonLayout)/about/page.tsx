import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, CalendarCheck, HeartPulse, ShieldCheck, Stethoscope } from "lucide-react"
import PublicFooter from "@/components/modules/home/PublicFooter"
import PublicNavbar from "@/components/modules/home/PublicNavbar"

export const metadata: Metadata = {
  title: "About Healora | Better Healthcare. A Healthier You.",
  description:
    "At Healora, we're on a mission to make quality healthcare simple, accessible, and compassionate for everyone.",
}

const pillars = [
  {
    icon: Stethoscope,
    title: "Trusted Doctors",
    description: "A network of experienced and certified professionals.",
  },
  {
    icon: CalendarCheck,
    title: "Easy Booking",
    description: "Book appointments in just a few clicks.",
  },
  {
    icon: ShieldCheck,
    title: "Your Privacy First",
    description: "Your health data is always kept secure.",
  },
  {
    icon: HeartPulse,
    title: "Care with Compassion",
    description: "Because you deserve kind and respectful care.",
  },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicNavbar />

      <section className="overflow-hidden border-b border-slate-200/80 bg-[#f4faf9]">
        <div className="grid w-full items-stretch lg:grid-cols-[1fr_1.15fr]">
          <div className="order-2 px-4 py-12 sm:px-6 lg:order-1 lg:py-20 lg:pl-[max(4rem,calc((100vw-1550px)/2+4rem))] lg:pr-8">
            <span className="inline-block rounded-full bg-teal-100/80 px-4 py-1.5 text-sm font-medium text-teal-800">
              About Healora
            </span>
            <h1 className="mt-5 max-w-xl text-4xl font-bold tracking-tight text-[#142b4a] sm:text-5xl lg:leading-[1.12]">
              Better Healthcare.
              <br />
              A Healthier You.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
              At Healora, we&apos;re on a mission to make quality healthcare
              simple, accessible, and compassionate for everyone.
            </p>
            <div className="mt-8">
              <Link
                href="#mission"
                className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
              >
                Our Mission
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="relative order-1 h-72 w-full overflow-hidden sm:h-96 lg:order-2 lg:h-full lg:min-h-[560px] lg:[clip-path:ellipse(90%_120%_at_90%_50%)]">
            <Image
              src="/images/about-hero.jpg"
              alt="Healora doctor consulting warmly with a patient"
              fill
              priority
              className="object-cover object-top"
            />
          </div>
        </div>
      </section>

      <section id="mission" className="bg-white pt-14 pb-8 sm:pt-16 sm:pb-10 lg:pb-16">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#142b4a] sm:text-4xl">
              Who We Are
            </h2>
            <div className="mx-auto mt-2.5 h-0.5 w-10 rounded-full bg-teal-600" />
            <p className="mt-4 text-base leading-7 text-slate-600">
              Healora is a modern healthcare platform that connects patients with
              trusted doctors and helps you take charge of your health — easily
              and confidently.
            </p>
          </div>

          <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-slate-200">
            {pillars.map(({ icon: Icon, title, description }) => (
              <div key={title} className="px-6 text-center">
                <div className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                  <Icon className="size-7" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-base font-bold text-[#142b4a]">
                  {title}
                </h3>
                <p className="mx-auto mt-2 max-w-[230px] text-sm leading-6 text-slate-600">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white pt-4 pb-12 sm:pt-6 sm:pb-14 lg:pt-12">
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#142b4a] px-6 py-14 text-center text-white sm:px-12 sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-medium text-teal-200">
            <CalendarCheck className="size-3.5" aria-hidden="true" />
            Limited Slots Available Today
          </span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Ready For A Healthier You?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
            Get Expert Care In A Comfortable And Friendly Environment. Your
            Healthy Journey Starts Here.
          </p>
          <div className="mt-8">
            <Link
              href="/consultation"
              className="inline-flex items-center justify-center rounded-full bg-teal-600 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-500"
            >
              Book Appointment
            </Link>
          </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  )
}
