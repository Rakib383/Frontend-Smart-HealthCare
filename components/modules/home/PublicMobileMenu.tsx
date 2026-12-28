"use client"

import Link from "next/link"
import { Menu, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import LogoutButton from "@/components/modules/Auth/LogoutButton"

interface PublicMobileMenuProps {
  navigationLinks: ReadonlyArray<{ label: string; href: string }>
  dashboardPath: string | null
}

export default function PublicMobileMenu({
  navigationLinks,
  dashboardPath,
}: PublicMobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen])

  const closeMenu = () => setIsOpen(false)

  return (
    <div ref={containerRef} className="relative md:hidden">
      <button
        type="button"
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-[#142b4a] transition-colors hover:bg-slate-50"
      >
        {isOpen ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <nav
          aria-label="Mobile navigation"
          className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="flex flex-col">
            {navigationLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={closeMenu}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#142b4a] hover:bg-teal-50 hover:text-teal-800"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-2 border-t border-slate-100" />
            {dashboardPath ? (
              <>
                <Link
                  href={dashboardPath}
                  onClick={closeMenu}
                  className="mb-1.5 rounded-lg bg-emerald-800 px-3 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
                >
                  Dashboard
                </Link>
                <div onClick={closeMenu}>
                  <LogoutButton className="mt-1 w-full justify-center border-[#142b4a] text-[#142b4a] hover:bg-slate-100" />
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#142b4a] hover:bg-slate-50"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className="mt-1 rounded-lg bg-teal-700 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}
