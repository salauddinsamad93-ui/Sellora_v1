import React from "react";
import { Home, MessageSquare, ShoppingCart, User } from "lucide-react";

export type BottomNavTab = "home" | "messages" | "cart" | "account";

interface BottomNavProps {
  activeTab: BottomNavTab;
  unreadMessagesCount: number;
  cartCount: number;
  language: "en" | "bn";
  onSelectHome: () => void;
  onSelectMessages: () => void;
  onSelectCart: () => void;
  onSelectAccount: () => void;
}

export default function BottomNav({
  activeTab,
  unreadMessagesCount,
  cartCount,
  language,
  onSelectHome,
  onSelectMessages,
  onSelectCart,
  onSelectAccount,
}: BottomNavProps) {
  const labels =
    language === "bn"
      ? {
          home: "হোম",
          messages: "মেসেজ",
          cart: "কার্ট",
          account: "অ্যাকাউন্ট",
        }
      : {
          home: "Home",
          messages: "Messages",
          cart: "Cart",
          account: "Account",
        };

  const tabs: {
    id: BottomNavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    badgeTone?: "red" | "orange";
    onClick: () => void;
  }[] = [
    {
      id: "home",
      label: labels.home,
      icon: Home,
      onClick: onSelectHome,
    },
    {
      id: "messages",
      label: labels.messages,
      icon: MessageSquare,
      badge: unreadMessagesCount,
      badgeTone: "red",
      onClick: onSelectMessages,
    },
    {
      id: "cart",
      label: labels.cart,
      icon: ShoppingCart,
      badge: cartCount,
      badgeTone: "orange",
      onClick: onSelectCart,
    },
    {
      id: "account",
      label: labels.account,
      icon: User,
      onClick: onSelectAccount,
    },
  ];

  return (
    <nav
      aria-label="Primary bottom navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-zinc-200 shadow-[0_-2px_10px_rgba(0,0,0,0.06)]"
    >
      <div className="max-w-2xl mx-auto grid grid-cols-4 h-15 sm:h-16 px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
                isActive
                  ? "text-brand"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? "stroke-[2.4]" : "stroke-[1.9]"
                  }`}
                />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white ${
                      tab.badgeTone === "red"
                        ? "bg-[#EF4444] text-white"
                        : "bg-brand text-brand-fg"
                    }`}
                  >
                    {tab.badge > 99 ? "99+" : tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] leading-tight truncate max-w-full px-1 ${
                  isActive ? "font-bold" : "font-medium"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
