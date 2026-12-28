"use client"

import { Button } from "@/components/ui/button";
import { NavSection } from "@/types/dashboard.types";
import { UserInfo } from "@/types/user.types";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import DashboardMobileSidebar from "./DashboardMobileSidebar";
import NotificationDropdown from "./NotificationDropdown";
import UserDropdown from "./UserDropdown";

interface DashboardNavbarProps {
  userInfo: UserInfo;
  navItems: NavSection[];
  dashboardHome: string
}

const DashboardNavbarContent = ({ dashboardHome, navItems, userInfo }: DashboardNavbarProps) => {

  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkSmallerScreen = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setIsOpen(false);
      }
    }

    checkSmallerScreen();
    window.addEventListener("resize", checkSmallerScreen);

    return () => {
      window.removeEventListener("resize", checkSmallerScreen);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const menuOpen = isOpen && isMobile;

  return (
    <>
      <div className="relative z-50 flex h-16 w-full items-center gap-4 border-b bg-background px-4">
        {/* Mobile Menu Toggle Button */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="md:hidden"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setIsOpen((open) => !open)}
        >
          {menuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </Button>

        {/* Mobile Center Brand Logo */}
        <Link
          href={dashboardHome}
          aria-label="Healora home"
          onClick={() => setIsOpen(false)}
          className="absolute left-1/2 flex -translate-x-1/2 items-center md:hidden"
        >
          <Image
            src="/images/healora-logo.png"
            alt="Healora"
            width={120}
            height={32}
            priority
            className="h-7 w-auto"
          />
        </Link>

        {/* Right Side Actions */}
        <div className="ml-auto flex items-center gap-2">
          {/* Notification */}
          <NotificationDropdown />

          {/* User Dropdown  */}
          <UserDropdown userInfo={userInfo} />
        </div>
      </div>

      {/* Mobile Sidebar starting right below the top bar */}
      {menuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-40 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-black/20 backdrop-blur-[1px]"
          />
          <aside
            aria-label="Mobile navigation menu"
            className="relative z-10 h-full w-64 border-r bg-background shadow-lg"
          >
            <DashboardMobileSidebar
              userInfo={userInfo}
              dashboardHome={dashboardHome}
              navItems={navItems}
              onNavigate={() => setIsOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  )
}

export default DashboardNavbarContent
