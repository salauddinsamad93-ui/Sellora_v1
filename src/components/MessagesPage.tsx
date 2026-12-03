import React, { useState } from "react";
import {
  Bell,
  Package,
  Tag,
  CheckCheck,
  Clock,
  Truck,
  Sparkles,
  ChevronRight,
  Trash2,
  Check,
  X,
  CheckSquare,
} from "lucide-react";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useLongPress } from "../hooks/useLongPress";

export interface StoreNotification {
  id: string;
  category: "order" | "promo";
  prefKey?:
    | "orderUpdates"
    | "pendingReminders"
    | "flashSaleAlerts"
    | "smsAlerts";
  title: string;
  body: string;
  timeLabel: string;
  createdAt?: string;
  read: boolean;
  orderId?: string;
}

interface MessagesPageProps {
  notifications: StoreNotification[];
  language: AppLanguage;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotifications: (ids: string[]) => void;
  onOpenOrders: () => void;
  onOpenFlashSale: () => void;
}

function NotificationItemCard({
  item,
  selectMode,
  selected,
  viewOrderText,
  exploreOfferText,
  onTap,
  onLongPressSelect,
}: {
  item: StoreNotification;
  selectMode: boolean;
  selected: boolean;
  viewOrderText: string;
  exploreOfferText: string;
  onTap: () => void;
  onLongPressSelect: () => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 450,
    onLongPress: onLongPressSelect,
  });

  const isOrder = item.category === "order";

  return (
    <button
      type="button"
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onTap();
      }}
      aria-pressed={selectMode ? selected : undefined}
      className={`relative w-full text-left rounded-xl border p-3.5 sm:p-4 flex items-start gap-3 transition-all select-none ${
        selected
          ? "border-[#F85606] bg-zinc-950/[0.06] ring-1 ring-[#F85606]/70"
          : item.read
          ? "bg-white border-zinc-200/80 hover:border-zinc-300"
          : "bg-orange-50/30 border-orange-200 hover:border-[#F85606]"
      }`}
    >
      {/* Circular Checkbox at Top-Right Corner in Select Mode */}
      {selectMode && (
        <span
          aria-hidden="true"
          className={`absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
            selected
              ? "bg-[#F85606] border-2 border-[#F85606] text-white"
              : "bg-white border-2 border-zinc-300 text-transparent"
          }`}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}

      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
          isOrder
            ? "bg-amber-50 text-amber-700"
            : "bg-orange-50 text-[#F85606]"
        }`}
      >
        {isOrder ? (
          item.prefKey === "pendingReminders" ||
          item.title.toLowerCase().includes("pending") ? (
            <Clock className="w-5 h-5" />
          ) : item.prefKey === "smsAlerts" ||
            item.title.toLowerCase().includes("sms") ||
            item.title.toLowerCase().includes("rider") ||
            item.title.toLowerCase().includes("ship") ? (
            <Truck className="w-5 h-5" />
          ) : (
            <Package className="w-5 h-5" />
          )
        ) : item.prefKey === "flashSaleAlerts" ||
          item.title.toLowerCase().includes("flash") ? (
          <Sparkles className="w-5 h-5" />
        ) : (
          <Tag className="w-5 h-5" />
        )}
      </div>

      <div
        className={`flex-1 min-w-0 space-y-1 ${selectMode ? "pr-7" : ""}`}
      >
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-xs sm:text-sm leading-snug break-words ${
              item.read
                ? "font-semibold text-zinc-800"
                : "font-bold text-zinc-950"
            }`}
          >
            {item.title}
          </p>
          {!selectMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!item.read && (
                <span className="w-2 h-2 rounded-full bg-rose-600" />
              )}
              <span className="text-[11px] text-zinc-400 whitespace-nowrap">
                {item.timeLabel}
              </span>
            </div>
          )}
        </div>

        <p className="text-xs text-zinc-600 leading-relaxed break-words">
          {item.body}
        </p>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {!selectMode ? (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#F85606]">
              <span>{isOrder ? viewOrderText : exploreOfferText}</span>
              <ChevronRight className="w-3 h-3" />
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400 whitespace-nowrap">
              {item.timeLabel}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export default function MessagesPage({
  notifications,
  language,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotifications,
  onOpenOrders,
  onOpenFlashSale,
}: MessagesPageProps) {
  const t = getTranslations(language);
  const [filter, setFilter] = useState<"all" | "order" | "promo">("all");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = notifications.filter((n) =>
    filter === "all" ? true : n.category === filter
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((n) => n.id)));
    }
  };

  // Immediate deletion WITHOUT confirmation popup
  const handleImmediateDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length > 0) {
      onDeleteNotifications(ids);
    }
    exitSelectMode();
  };

  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 overflow-x-clip">
      {/* Header (Normal OR Multi-Select Action Bar) */}
      <div className="bg-white rounded-xl border border-zinc-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-3 sticky top-[62px] sm:top-[68px] z-30 shadow-xs">
        {selectMode ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={exitSelectMode}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <span className="text-sm sm:text-base font-bold text-zinc-950 truncate tabular-nums">
                {t.selectedCount(selectedIds.size)}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {filtered.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="px-2.5 h-9 rounded-lg border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>
                    {selectedIds.size === filtered.length
                      ? t.deselectAll
                      : t.selectAll}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={handleImmediateDelete}
                aria-label="Delete selected notifications"
                title="Delete selected"
                className="w-9 h-9 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-orange-50 text-[#F85606] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-zinc-950 leading-tight">
                  {t.messagesTitle}
                </h1>
                <p className="text-xs text-zinc-500">{t.messagesSubtitle}</p>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F85606] hover:underline whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-4 h-4" />
                <span>{t.markAllRead}</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: "all" as const, label: `${t.tabAll} (${notifications.length})` },
          {
            id: "order" as const,
            label: `${t.tabOrderUpdates} (${
              notifications.filter((n) => n.category === "order").length
            })`,
          },
          {
            id: "promo" as const,
            label: `${t.tabPromos} (${
              notifications.filter((n) => n.category === "promo").length
            })`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              filter === tab.id
                ? "border-[#F85606] bg-[#F85606] text-white"
                : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-8 text-center space-y-2">
          <Bell className="w-8 h-8 text-zinc-300 mx-auto" />
          <p className="text-sm font-bold text-zinc-900">{t.noMessagesYet}</p>
          <p className="text-xs text-zinc-500">
            {language === "bn"
              ? "অর্ডার কনফার্মেশন, শিপিং অ্যালার্ট এবং ডিসকাউন্ট অফার এখানে দেখাবে।"
              : "Order confirmations, shipping alerts, and exclusive discounts appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isOrder = item.category === "order";
            return (
              <NotificationItemCard
                key={item.id}
                item={item}
                selectMode={selectMode}
                selected={selectedIds.has(item.id)}
                viewOrderText={t.viewOrder}
                exploreOfferText={t.exploreOffer}
                onTap={() => {
                  if (selectMode) {
                    toggleSelect(item.id);
                    return;
                  }
                  onMarkRead(item.id);
                  if (isOrder) {
                    onOpenOrders();
                  } else if (item.title.toLowerCase().includes("flash")) {
                    onOpenFlashSale();
                  }
                }}
                onLongPressSelect={() => {
                  setSelectMode(true);
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.add(item.id);
                    return next;
                  });
                }}
              />
            );
          })}

          <p className="text-center text-[11px] text-zinc-400 pt-1">
            {t.autoCleanupNote}
          </p>
        </div>
      )}
    </main>
  );
}
