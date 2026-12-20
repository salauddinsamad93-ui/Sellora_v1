import React, { useState, useEffect } from "react";
import {
  X,
  Bell,
  Package,
  MessageSquareText,
  Sparkles,
  Megaphone,
  CheckCheck,
  RefreshCw,
  Trash2,
  Check,
  CheckSquare,
  Loader2,
} from "lucide-react";
import { CustomerNotificationRecord } from "../types/store";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useLongPress } from "../hooks/useLongPress";
import { useModalHistoryLayer } from "../lib/navigationStack";

interface NotificationsDrawerProps {
  isOpen: boolean;
  notifications: CustomerNotificationRecord[];
  isLoading?: boolean;
  language: AppLanguage;
  onClose: () => void;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotifications: (
    ids: string[]
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onClearReadNotifications: () => Promise<{ ok: boolean; errorMessage?: string }>;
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

function DrawerNotificationRow({
  notif,
  language,
  selectMode,
  selected,
  isDeleting,
  viewOrderLabel,
  deleteAlertLabel,
  onTap,
  onLongPressSelect,
  onDeleteSingle,
}: {
  notif: CustomerNotificationRecord;
  language: AppLanguage;
  selectMode: boolean;
  selected: boolean;
  isDeleting: boolean;
  viewOrderLabel: string;
  deleteAlertLabel: string;
  onTap: () => void;
  onLongPressSelect: () => void;
  onDeleteSingle: () => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 500,
    onLongPress: onLongPressSelect,
  });

  const Icon =
    notif.type === "review"
      ? MessageSquareText
      : notif.type === "promo"
      ? Sparkles
      : notif.type === "announcement"
      ? Megaphone
      : Package;

  return (
    <div
      {...handlers}
      role="button"
      tabIndex={0}
      onClick={() => {
        if (consumeLongPress()) return;
        onTap();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTap();
        }
      }}
      style={{
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
      className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 transition-colors select-none touch-manipulation cursor-pointer ${
        selected
          ? "bg-white border-brand ring-2 ring-brand/70"
          : notif.read
          ? "bg-white border-zinc-200/80 hover:border-zinc-300"
          : "bg-white border-brand/40 ring-1 ring-brand/15 hover:border-brand"
      }`}
    >
      {selectMode && (
        <span
          aria-hidden="true"
          className={`w-5 h-5 mt-2 rounded-full flex items-center justify-center shrink-0 transition-colors ${
            selected
              ? "bg-brand text-brand-fg"
              : "border-2 border-zinc-300 bg-white"
          }`}
        >
          {selected && <Check className="w-3 h-3 stroke-[3]" />}
        </span>
      )}

      <span
        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
          notif.read ? "bg-zinc-100 text-zinc-600" : "bg-brand/10 text-brand"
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
              ? `${viewOrderLabel} →`
              : language === "bn"
              ? "পণ্য দেখুন →"
              : "View Product →"}
          </span>
        )}
      </div>

      {!selectMode && (
        <button
          type="button"
          disabled={isDeleting}
          onClick={(e) => {
            e.stopPropagation();
            onDeleteSingle();
          }}
          onTouchStart={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          aria-label={deleteAlertLabel}
          title={deleteAlertLabel}
          className="w-8 h-8 rounded-lg hover:bg-rose-50 text-zinc-400 hover:text-rose-600 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
        >
          {isDeleting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </button>
      )}
    </div>
  );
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
  onDeleteNotifications,
  onClearReadNotifications,
  onOpenOrderNotification,
  onOpenProductNotification,
}: NotificationsDrawerProps) {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  const { closeLayer: closeClearAllLayer } = useModalHistoryLayer(
    "notifications-clear-all-confirm",
    isOpen && confirmClearAllOpen,
    () => {
      if (!isBulkDeleting) {
        setConfirmClearAllOpen(false);
      }
    },
    { lockBodyScroll: true }
  );

  useEffect(() => {
    if (!isOpen) {
      setSelectMode(false);
      setSelectedIds(new Set());
      setConfirmClearAllOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmClearAllOpen) {
          if (!isBulkDeleting) closeClearAllLayer();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, confirmClearAllOpen, isBulkDeleting, closeClearAllLayer, onClose]);

  if (!isOpen) return null;

  const t = getTranslations(language);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const hasRead = notifications.some((n) => n.read);

  const handleSelectItem = (notif: CustomerNotificationRecord) => {
    if (selectMode) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(notif.id)) {
          next.delete(notif.id);
        } else {
          next.add(notif.id);
        }
        return next;
      });
      return;
    }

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

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === notifications.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(notifications.map((n) => n.id)));
    }
  };

  const handleSingleDelete = async (id: string) => {
    if (deletingIds.has(id) || isBulkDeleting) return;
    setDeletingIds((prev) => new Set(prev).add(id));
    try {
      await onDeleteNotifications([id]);
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || isBulkDeleting) return;
    setIsBulkDeleting(true);
    try {
      const res = await onDeleteNotifications(ids);
      if (res.ok) {
        exitSelectMode();
      }
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleClearRead = async () => {
    if (isBulkDeleting || !hasRead) return;
    setIsBulkDeleting(true);
    try {
      await onClearReadNotifications();
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleConfirmClearAll = async () => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length === 0 || isBulkDeleting) return;
    setIsBulkDeleting(true);
    try {
      const res = await onDeleteNotifications(allIds);
      if (res.ok) {
        closeClearAllLayer();
        exitSelectMode();
      }
    } finally {
      setIsBulkDeleting(false);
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
          {selectMode ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={exitSelectMode}
                  aria-label="Cancel selection"
                  className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-zinc-950 tabular-nums truncate">
                  {t.selectedCount(selectedIds.size)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>
                      {selectedIds.size === notifications.length
                        ? t.deselectAll
                        : t.selectAll}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedIds.size === 0 || isBulkDeleting}
                  onClick={() => void handleDeleteSelected()}
                  aria-label="Delete selected notifications"
                  className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-40 shrink-0"
                >
                  {isBulkDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {language === "bn" ? "ডিলিট" : "Delete"}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>

        {/* Quick Cleanup Action Bar (Clear Read / Clear All / Select) */}
        {notifications.length > 0 && !selectMode && (
          <div className="px-4 py-2 border-b border-zinc-200/80 bg-zinc-50/80 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectMode(true)}
              className="text-[11px] font-semibold text-zinc-600 hover:text-zinc-900 inline-flex items-center gap-1 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{t.select}</span>
            </button>

            <div className="flex items-center gap-3">
              {hasRead && (
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => void handleClearRead()}
                  className="text-[11px] font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t.clearReadAlerts}</span>
                </button>
              )}
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => setConfirmClearAllOpen(true)}
                className="text-[11px] font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t.clearAllNotifications}</span>
              </button>
            </div>
          </div>
        )}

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
            notifications.map((notif) => (
              <DrawerNotificationRow
                key={notif.id}
                notif={notif}
                language={language}
                selectMode={selectMode}
                selected={selectedIds.has(notif.id)}
                isDeleting={deletingIds.has(notif.id)}
                viewOrderLabel={t.viewOrder}
                deleteAlertLabel={t.deleteAlertLabel}
                onTap={() => handleSelectItem(notif)}
                onLongPressSelect={() => {
                  setSelectMode(true);
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.add(notif.id);
                    return next;
                  });
                }}
                onDeleteSingle={() => void handleSingleDelete(notif.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* Clear All Notifications Confirmation Modal */}
      {confirmClearAllOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.clearAllNotifsConfirmTitle}
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={() => !isBulkDeleting && closeClearAllLayer()}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-zinc-950">
                {t.clearAllNotifsConfirmTitle}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                {t.clearAllNotifsConfirmBody}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={closeClearAllLayer}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => void handleConfirmClearAll()}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isBulkDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {isBulkDeleting ? t.deletingLabel : t.clearAllNotifications}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
