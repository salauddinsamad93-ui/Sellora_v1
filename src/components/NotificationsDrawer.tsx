import React from "react";
import {
  X,
  Bell,
  Package,
  MessageSquareText,
  Sparkles,
  Megaphone,
  CheckCheck,
  RefreshCw,
} from "lucide-react";
import { CustomerNotificationRecord } from "../types/store";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface NotificationsDrawerProps {
  isOpen: boolean;
  notifications: CustomerNotificationRecord[];
  isLoading?: boolean;
  language: AppLanguage;
  onClose: () => void;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenOrderNotification: (orderId?: string) => void;
  onOpenProductNotification: (productId?: string) => void;
}

function formatNotifTime(iso: string, language: AppLanguage): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return language === "bn" ? "এইমাত্র" : "Just now";
  if (diffMin < 60)
    return language === "bn" ? `${diffMin} মি. আগে` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24)
    return language === "bn" ? `${diffHr} ঘ. আগে` : `${diffHr}h ago`;
  return d.toLocaleDateString(language === "bn" ? "bn-BD" : "en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export default function NotificationsDrawer({
  isOpen,
  notifications,
  isLoading = false,
  language,
  onClose,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onOpenOrderNotification,
  onOpenProductNotification,
}: NotificationsDrawerProps) {
  if (!isOpen) return null;

  const t = getTranslations(language);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSelectItem = (notif: CustomerNotificationRecord) => {
    if (!notif.read) {
      onMarkRead(notif.id);
    }
    if (notif.order_id) {
      onOpenOrderNotification(notif.order_id);
      return;
    }
    if (notif.product_id) {
      onOpenProductNotification(notif.product_id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.notificationsTitle}
    >
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-zinc-950 leading-tight truncate">
                {t.notificationsTitle}
              </h2>
              <p className="text-[11px] text-zinc-500 tabular-nums">
                {unreadCount > 0
                  ? `${unreadCount} ${t.unreadLabel}`
                  : language === "bn"
                  ? "সব পড়া হয়েছে"
                  : "All caught up"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="h-8 px-2.5 rounded-lg border border-zinc-200 hover:border-brand text-xs font-semibold text-zinc-700 hover:text-brand inline-flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.markAllRead}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Refresh notifications"
              className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-600 flex items-center justify-center transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-600 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-[#fafafa]">
          {isLoading && notifications.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-zinc-400 animate-spin mx-auto" />
              <p className="text-xs font-medium text-zinc-500">
                {language === "bn"
                  ? "নোটিফিকেশন লোড হচ্ছে..."
                  : "Loading notifications..."}
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-16 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-white border border-zinc-200 text-zinc-400 flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-zinc-900">
                {t.noNotificationsYet}
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                {language === "bn"
                  ? "অর্ডার স্ট্যাটাস আপডেট, বিক্রেতার উত্তর এবং স্টোরের ঘোষণা এখানে দেখা যাবে।"
                  : "Order status updates, seller review replies, and store announcements will appear here."}
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const Icon =
                notif.type === "review"
                  ? MessageSquareText
                  : notif.type === "promo"
                  ? Sparkles
                  : notif.type === "announcement"
                  ? Megaphone
                  : Package;

              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleSelectItem(notif)}
                  className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 transition-colors ${
                    notif.read
                      ? "bg-white border-zinc-200/80 hover:border-zinc-300"
                      : "bg-white border-brand/40 ring-1 ring-brand/15 hover:border-brand"
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      notif.read
                        ? "bg-zinc-100 text-zinc-600"
                        : "bg-brand/10 text-brand"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs sm:text-sm leading-snug line-clamp-1 ${
                          notif.read
                            ? "font-semibold text-zinc-800"
                            : "font-bold text-zinc-950"
                        }`}
                      >
                        {notif.title}
                      </p>
                      <span className="text-[11px] text-zinc-400 tabular-nums whitespace-nowrap shrink-0">
                        {formatNotifTime(notif.created_at, language)}
                      </span>
                    </div>

                    {notif.message && (
                      <p className="text-xs text-zinc-600 leading-relaxed line-clamp-3 break-words">
                        {notif.message}
                      </p>
                    )}

                    {(notif.order_id || notif.product_id) && (
                      <span className="inline-block text-[11px] font-semibold text-brand pt-0.5">
                        {notif.order_id
                          ? `${t.viewOrder} →`
                          : language === "bn"
                          ? "পণ্য দেখুন →"
                          : "View Product →"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
