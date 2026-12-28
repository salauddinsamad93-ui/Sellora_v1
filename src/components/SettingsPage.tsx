import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  User,
  MapPin,
  Bell,
  Globe,
  Shield,
  HelpCircle,
  LogOut,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  LogIn,
  Camera,
  BellRing,
  Trash2,
  Loader2,
  Sun,
  Moon,
  Monitor,
  MessageCircle,
  Send,
} from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import { CustomerAddress, CustomerUser, StoreInfo } from "../types/store";
import {
  formatTaka,
  normalizeBDPhone,
  validateBDPhone,
  validateEmail,
} from "../utils/formatters";
import { uploadAvatarImageToSupabase } from "../lib/supabase";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useModalHistoryLayer } from "../lib/navigationStack";
import { StoreThemeMode } from "../lib/theme";
import SearchableSelect from "./SearchableSelect";
import WhiteSelectSheet, { WhiteSelectOption } from "./WhiteSelectSheet";

export interface NotificationPrefs {
  orderUpdates: boolean;
  pendingReminders: boolean;
  flashSaleAlerts: boolean;
  smsAlerts: boolean;
}

export type SettingsSection =
  | null
  | "account_info"
  | "address_book"
  | "notifications"
  | "language"
  | "security"
  | "policies";

interface SettingsPageProps {
  store: StoreInfo;
  currentUser: CustomerUser | null;
  avatarUrl: string | null;
  language: AppLanguage;
  themeMode: StoreThemeMode;
  notificationPrefs: NotificationPrefs;
  initialSection?: SettingsSection;
  activeSection?: SettingsSection;
  onSelectSection?: (section: SettingsSection) => void;
  onUpdateAvatar: (dataUrl: string) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeThemeMode: (mode: StoreThemeMode) => void;
  onUpdateNotificationPrefs: (prefs: NotificationPrefs) => void;
  onTriggerTestNotification: (prefKey: keyof NotificationPrefs) => void;
  onUpdateProfile: (updates: {
    fullName: string;
    mobile: string;
    email: string;
  }) => void;
  onUpdateAddress: (address: CustomerAddress) => void;
  onChangePassword: (currentPw: string, nextPw: string) => boolean;
  onLogout: () => void;
  onDeleteAccountAndData?: () => Promise<{ ok: boolean; errorMessage?: string }>;
  onOpenAuth: (tab?: "login" | "register") => void;
  onOpenLiveChat?: () => void;
  unreadChatCount?: number;
  onBack: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export default function SettingsPage({
  store,
  currentUser,
  avatarUrl,
  language,
  themeMode,
  notificationPrefs,
  initialSection = null,
  activeSection: controlledActiveSection,
  onSelectSection,
  onUpdateAvatar,
  onChangeLanguage,
  onChangeThemeMode,
  onUpdateNotificationPrefs,
  onTriggerTestNotification,
  onUpdateProfile,
  onUpdateAddress,
  onChangePassword,
  onLogout,
  onDeleteAccountAndData,
  onOpenAuth,
  onOpenLiveChat,
  unreadChatCount = 0,
  onBack,
}: SettingsPageProps) {
  const t = getTranslations(language);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [internalActiveSection, setInternalActiveSection] =
    useState<SettingsSection>(initialSection);

  const activeSection =
    controlledActiveSection !== undefined
      ? controlledActiveSection
      : internalActiveSection;

  const setActiveSection = (next: SettingsSection) => {
    setInternalActiveSection(next);
    onSelectSection?.(next);
  };

  const [appearanceSheetOpen, setAppearanceSheetOpen] = useState(false);

  const appearanceOptions: WhiteSelectOption<StoreThemeMode>[] = [
    {
      value: "light",
      label: language === "bn" ? "লাইট মোড" : "Light Mode",
      description:
        language === "bn" ? "উজ্জ্বল সাদা থিম" : "Clean bright storefront theme",
    },
    {
      value: "dark",
      label: language === "bn" ? "ডার্ক মোড" : "Dark Mode",
      description:
        language === "bn" ? "চোখের আরামের জন্য গাঢ় থিম" : "Low-glare dark interface",
    },
    {
      value: "system",
      label: language === "bn" ? "সিস্টেম ডিফল্ট" : "System Default",
      description:
        language === "bn"
          ? "আপনার ডিভাইসের থিম অনুসরণ করবে"
          : "Match your device appearance",
    },
  ];

  const activeAppearanceLabel =
    appearanceOptions.find((opt) => opt.value === themeMode)?.label ||
    (language === "bn" ? "সিস্টেম ডিফল্ট" : "System Default");

  const AppearanceIcon =
    themeMode === "dark" ? Moon : themeMode === "light" ? Sun : Monitor;

  // Account Info form
  const [fullName, setFullName] = useState(currentUser?.fullName || "");
  const [mobile, setMobile] = useState(currentUser?.mobile || "");
  const [email, setEmail] = useState(currentUser?.email || "");
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Delete Account confirmation modal state
  const [confirmDeleteAccountOpen, setConfirmDeleteAccountOpen] =
    useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(
    null
  );

  // Notification save / suppressed feedback
  const [notifSavedNotice, setNotifSavedNotice] = useState(false);
  const [suppressedKey, setSuppressedKey] = useState<
    keyof NotificationPrefs | null
  >(null);

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  // Address Book form
  const defaultAddress: CustomerAddress = currentUser?.address || {
    division: BD_DIVISIONS[0],
    district: Object.keys(BD_LOCATIONS[BD_DIVISIONS[0]])[0],
    upazila:
      BD_LOCATIONS[BD_DIVISIONS[0]][
        Object.keys(BD_LOCATIONS[BD_DIVISIONS[0]])[0]
      ][0],
    exactAddress: "",
  };
  const [address, setAddress] = useState<CustomerAddress>(defaultAddress);
  const [addressSaved, setAddressSaved] = useState(false);

  // Change Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSaved, setPwSaved] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName);
      setMobile(currentUser.mobile);
      setEmail(currentUser.email);
      setAddress(currentUser.address);
    }
  }, [currentUser]);

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError(null);
    setAvatarUploading(true);
    try {
      const res = await uploadAvatarImageToSupabase(file, store.id);
      if (res.ok && res.url) {
        onUpdateAvatar(res.url);
        setAvatarSaved(true);
        setTimeout(() => setAvatarSaved(false), 2600);
      } else {
        setAvatarError(res.errorMessage || "Failed to upload profile photo.");
      }
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Failed to upload profile photo."
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const { closeLayer: closeDeleteAccountLayer } = useModalHistoryLayer(
    "settings-delete-account-confirm",
    confirmDeleteAccountOpen,
    () => {
      if (!isDeletingAccount) {
        setConfirmDeleteAccountOpen(false);
      }
    },
    { lockBodyScroll: true }
  );

  const handleConfirmDeleteAccount = async () => {
    if (!onDeleteAccountAndData || isDeletingAccount) return;
    setDeleteAccountError(null);
    setIsDeletingAccount(true);
    try {
      const res = await onDeleteAccountAndData();
      if (!res.ok) {
        setDeleteAccountError(
          res.errorMessage || "Failed to delete account data."
        );
        return;
      }
      closeDeleteAccountLayer();
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const districtsForDivision = Object.keys(BD_LOCATIONS[address.division] || {});
  const upazilasForDistrict =
    (BD_LOCATIONS[address.division] &&
      BD_LOCATIONS[address.division][address.district]) ||
    [];

  const handleDivisionChange = (nextDiv: string) => {
    const nextDistricts = Object.keys(BD_LOCATIONS[nextDiv] || {});
    const firstDist = nextDistricts[0] || "";
    const nextUpazilas =
      (BD_LOCATIONS[nextDiv] && BD_LOCATIONS[nextDiv][firstDist]) || [];
    setAddress((prev) => ({
      ...prev,
      division: nextDiv,
      district: firstDist,
      upazila: nextUpazilas[0] || "",
    }));
  };

  const handleDistrictChange = (nextDist: string) => {
    const nextUpazilas =
      (BD_LOCATIONS[address.division] &&
        BD_LOCATIONS[address.division][nextDist]) ||
      [];
    setAddress((prev) => ({
      ...prev,
      district: nextDist,
      upazila: nextUpazilas[0] || "",
    }));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    if (fullName.trim().length < 2) {
      setProfileError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।"
          : "Please enter your full name."
      );
      return;
    }
    const cleanPhone = normalizeBDPhone(mobile);
    if (!validateBDPhone(cleanPhone)) {
      setProfileError(
        language === "bn"
          ? "০১ দিয়ে শুরু হওয়া সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।"
          : "Enter a valid 11-digit BD mobile number starting with 01."
      );
      return;
    }
    if (!validateEmail(email)) {
      setProfileError(
        language === "bn"
          ? "সঠিক ইমেইল ঠিকানা লিখুন।"
          : "Enter a valid email address."
      );
      return;
    }
    onUpdateProfile({
      fullName: fullName.trim(),
      mobile: cleanPhone,
      email: email.trim().toLowerCase(),
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2600);
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAddress(address);
    setAddressSaved(true);
    setTimeout(() => setAddressSaved(false), 2600);
  };

  const handleToggleNotifPref = (key: keyof NotificationPrefs) => {
    onUpdateNotificationPrefs({
      ...notificationPrefs,
      [key]: !notificationPrefs[key],
    });
    setNotifSavedNotice(true);
    setTimeout(() => setNotifSavedNotice(false), 2200);
  };

  const handleSubmitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    if (newPassword.length < 6) {
      setPwError(
        language === "bn"
          ? "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
          : "New password must be at least 6 characters."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(
        language === "bn"
          ? "নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মেলেনি।"
          : "New password and confirm password do not match."
      );
      return;
    }
    const ok = onChangePassword(currentPassword, newPassword);
    if (!ok) {
      setPwError(
        language === "bn"
          ? "বর্তমান পাসওয়ার্ডটি সঠিক নয়।"
          : "Current password is incorrect."
      );
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwSaved(true);
    setTimeout(() => setPwSaved(false), 2600);
  };

  const renderSubView = () => {
    if (activeSection === "account_info") {
      return (
        <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-5">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarFileChange}
            className="hidden"
          />

          <h2 className="text-base font-bold text-zinc-950">{t.accountInfo}</h2>

          {/* Profile Picture Upload Card */}
          <div className="p-3.5 rounded-xl bg-[#fafafa] border border-zinc-200/80 flex items-center gap-4">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label={t.changePhoto}
              className="relative group shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <div className="w-16 h-16 rounded-full bg-brand/15 border-2 border-brand/30 text-brand font-extrabold text-lg flex items-center justify-center overflow-hidden">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={currentUser?.fullName || "Profile"}
                    className="w-full h-full object-cover"
                  />
                ) : currentUser ? (
                  getInitials(currentUser.fullName)
                ) : (
                  <User className="w-6 h-6" />
                )}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-brand text-brand-fg border-2 border-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-bold text-zinc-900">
                {language === "bn" ? "প্রোফাইল ছবি" : "Profile Picture"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={avatarUploading}
                  onClick={() => avatarInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-brand text-brand hover:bg-brand hover:text-brand-fg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {avatarUploading && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>{t.changePhoto}</span>
                </button>
                {avatarSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {language === "bn" ? "ছবি আপডেট হয়েছে" : "Photo updated"}
                  </span>
                )}
              </div>
              {avatarError && (
                <p className="text-xs font-mono text-rose-600 break-words">
                  {avatarError}
                </p>
              )}
            </div>
          </div>

          {!currentUser ? (
            <div className="space-y-3 py-3 text-center">
              <p className="text-sm text-zinc-600">
                {language === "bn"
                  ? "আপনার নাম, মোবাইল ও ইমেইল সম্পাদনা করতে সাইন ইন করুন।"
                  : "Sign in to view and edit your personal account details."}
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="px-5 py-2.5 rounded-lg bg-brand text-brand-fg text-sm font-semibold"
              >
                {t.signInRegister}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              {profileError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{profileError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn" ? "সম্পূর্ণ নাম" : "Full Name"}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn"
                    ? "মোবাইল নম্বর (১১ সংখ্যার বিডি নম্বর)"
                    : "Mobile Number (11-Digit BD)"}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={mobile}
                  onChange={(e) =>
                    setMobile(e.target.value.replace(/[^\d]/g, ""))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm font-mono text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn" ? "ইমেইল ঠিকানা" : "Email Address"}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto sm:px-6 h-10 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors"
              >
                {t.saveChanges}
              </button>

              {profileSaved && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 sm:ml-3">
                  <CheckCircle2 className="w-4 h-4" />
                  {language === "bn"
                    ? "অ্যাকাউন্ট তথ্য সংরক্ষিত হয়েছে"
                    : "Account information updated"}
                </p>
              )}
            </form>
          )}

          {currentUser && onDeleteAccountAndData && (
            <div className="pt-4 border-t border-zinc-200/80 space-y-2">
              <p className="text-xs font-bold text-rose-700">
                {t.deleteAccountTitle}
              </p>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {t.deleteAccountDesc}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDeleteAccountError(null);
                  setConfirmDeleteAccountOpen(true);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.deleteAccountBtn}</span>
              </button>
            </div>
          )}
        </section>
      );
    }

    if (activeSection === "address_book") {
      return (
        <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 pb-8 mb-12 space-y-4 overflow-visible">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-zinc-950">
              {t.addressBook}
            </h2>
            <p className="text-xs text-zinc-500">{t.addressBookSub}</p>
          </div>
          {!currentUser ? (
            <div className="space-y-3 py-4 text-center">
              <p className="text-sm text-zinc-600">
                {language === "bn"
                  ? "ডেলিভারি ঠিকানা সংরক্ষণ করতে সাইন ইন করুন।"
                  : "Sign in to manage your saved delivery address for 1-click checkout."}
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="px-5 py-2.5 rounded-lg bg-brand text-brand-fg text-sm font-semibold"
              >
                {t.signInRegister}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveAddress} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SearchableSelect
                  id="set-division"
                  label="Division (বিভাগ)"
                  value={address.division}
                  options={BD_DIVISIONS}
                  searchPlaceholder="Search division..."
                  onChange={handleDivisionChange}
                />

                <SearchableSelect
                  id="set-district"
                  label="District (জেলা)"
                  value={address.district}
                  options={districtsForDivision}
                  searchPlaceholder="Search district..."
                  onChange={handleDistrictChange}
                />

                <SearchableSelect
                  id="set-upazila"
                  label="Upazila (উপজেলা)"
                  value={address.upazila}
                  options={upazilasForDistrict}
                  searchPlaceholder="Search upazila..."
                  onChange={(nextUpz) =>
                    setAddress((prev) => ({ ...prev, upazila: nextUpz }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn"
                    ? "সম্পূর্ণ ডেলিভারি ঠিকানা (বাসা, রোড, এলাকা)"
                    : "Exact Delivery Address (House, Road, Area / Landmark)"}
                </label>
                <textarea
                  rows={2}
                  value={address.exactAddress}
                  onChange={(e) =>
                    setAddress((prev) => ({
                      ...prev,
                      exactAddress: e.target.value,
                    }))
                  }
                  className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none resize-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto sm:px-6 h-10 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors"
              >
                {t.saveAddress}
              </button>

              {addressSaved && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 sm:ml-3">
                  <CheckCircle2 className="w-4 h-4" />
                  {language === "bn"
                    ? "ঠিকানা সংরক্ষিত হয়েছে"
                    : "Saved for 1-click checkouts"}
                </p>
              )}
            </form>
          )}
        </section>
      );
    }

    if (activeSection === "notifications") {
      const items: {
        key: keyof NotificationPrefs;
        title: string;
        desc: string;
      }[] = [
        {
          key: "orderUpdates",
          title:
            language === "bn"
              ? "অর্ডার স্ট্যাটাস আপডেট"
              : "Order Status Updates",
          desc:
            language === "bn"
              ? "কনফার্ম, প্যাক, শিপ ও ডেলিভারি অ্যালার্ট"
              : "Confirmed, packed, shipped, and delivered alerts",
        },
        {
          key: "pendingReminders",
          title:
            language === "bn"
              ? "১২ ঘণ্টার পেন্ডিং রিমাইন্ডার"
              : "12-Hour Pending Window Reminders",
          desc:
            language === "bn"
              ? "১২ ঘণ্টা পর অর্ডার অটো-কনফার্ম হওয়ার আগে জানান"
              : "Notify before an order auto-confirms after 12 hours",
        },
        {
          key: "flashSaleAlerts",
          title:
            language === "bn"
              ? "ফ্ল্যাশ সেল ও ডিসকাউন্ট অ্যালার্ট"
              : "Flash Sale & Price Drop Alerts",
          desc:
            language === "bn"
              ? "সীমিত স্টকের ডিল ও অগ্রিম পেমেন্ট ছাড়"
              : "Limited-stock deals and advance payment discounts",
        },
        {
          key: "smsAlerts",
          title:
            language === "bn"
              ? "এসএমএস ডেলিভারি আপডেট"
              : "SMS Rider Delivery Updates",
          desc:
            language === "bn"
              ? "আপনার মোবাইল নম্বরে কুরিয়ার ডিসপ্যাচ এসএমএস পান"
              : "Receive courier dispatch SMS on your BD mobile number",
        },
      ];

      return (
        <section className="space-y-3">
          {notifSavedNotice && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.preferenceSaved}</span>
            </div>
          )}

          <div className="bg-white rounded-xl border border-zinc-200/80 divide-y divide-zinc-100">
            {items.map((item) => {
              const enabled = notificationPrefs[item.key];
              const isSuppressedWarning = suppressedKey === item.key;
              return (
                <div key={item.key} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => {
                        setSuppressedKey(null);
                        handleToggleNotifPref(item.key);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                        enabled ? "bg-brand" : "bg-zinc-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                          enabled ? "translate-x-5.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {isSuppressedWarning && !enabled ? (
                      <span className="text-[11px] font-medium text-amber-700">
                        {t.toggleOffSuppressed}
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-400">
                        {enabled
                          ? language === "bn"
                            ? "সক্রিয় · ইনবক্স ও ব্যানারে আসবে"
                            : "Active · Delivers to Inbox & Top Banner"
                          : language === "bn"
                          ? "বন্ধ · এই অ্যালার্ট পাঠানো হবে না"
                          : "Muted · Suppressed automatically"}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!enabled) {
                          setSuppressedKey(item.key);
                          setTimeout(() => {
                            setSuppressedKey((prev) =>
                              prev === item.key ? null : prev
                            );
                          }, 2500);
                          return;
                        }
                        onTriggerTestNotification(item.key);
                      }}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        enabled
                          ? "text-brand hover:underline"
                          : "text-zinc-400 hover:text-zinc-600"
                      }`}
                    >
                      <BellRing className="w-3 h-3" />
                      <span>{t.testAlert}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (activeSection === "language") {
      return (
        <section className="bg-white rounded-xl border border-zinc-200/80 p-4 space-y-3">
          <h2 className="text-base font-bold text-zinc-950">
            {t.languageTitle}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                code: "en" as const,
                label: "English",
                sub: "Full English interface",
              },
              {
                code: "bn" as const,
                label: "বাংলা",
                sub: "সম্পূর্ণ বাংলা ইন্টারফেস",
              },
            ].map((opt) => {
              const selected = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    selected
                      ? "border-brand bg-brand/10"
                      : "border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-zinc-950">
                      {opt.label}
                    </span>
                    {selected && (
                      <CheckCircle2 className="w-4 h-4 text-brand" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">{opt.sub}</p>
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (activeSection === "security") {
      return (
        <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold text-zinc-950">
            {t.accountSecurity} · {t.accountSecuritySub}
          </h2>
          {!currentUser ? (
            <div className="space-y-3 py-4 text-center">
              <p className="text-sm text-zinc-600">
                {language === "bn"
                  ? "পাসওয়ার্ড পরিবর্তন করতে সাইন ইন করুন।"
                  : "Sign in to update your account password."}
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="px-5 py-2.5 rounded-lg bg-brand text-brand-fg text-sm font-semibold"
              >
                {t.signInRegister}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitPassword} className="space-y-3.5">
              {pwError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pwError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn" ? "বর্তমান পাসওয়ার্ড" : "Current Password"}
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn"
                    ? "নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                    : "New Password (min 6 characters)"}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  {language === "bn"
                    ? "নতুন পাসওয়ার্ড নিশ্চিত করুন"
                    : "Confirm New Password"}
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto sm:px-6 h-10 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors"
              >
                {t.updatePassword}
              </button>

              {pwSaved && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 sm:ml-3">
                  <CheckCircle2 className="w-4 h-4" />
                  {language === "bn"
                    ? "পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে"
                    : "Password changed successfully"}
                </p>
              )}
            </form>
          )}
        </section>
      );
    }

    if (activeSection === "policies") {
      const rawTg = (
        store.telegramNumber ||
        store.supportLinks?.telegram ||
        ""
      ).trim();
      const tgHref = (() => {
        if (!rawTg) return null;
        const lower = rawTg.toLowerCase();
        if (lower.startsWith("javascript:") || lower.startsWith("data:")) {
          return null;
        }
        if (lower.startsWith("https://") || lower.startsWith("http://")) {
          return rawTg;
        }
        const digitsOnly = rawTg.replace(/[^\d]/g, "");
        if (/^[\d\s+\-()]+$/.test(rawTg) && digitsOnly.length >= 10) {
          const intl = digitsOnly.startsWith("880")
            ? digitsOnly
            : digitsOnly.startsWith("01")
            ? `88${digitsOnly}`
            : digitsOnly;
          return `https://t.me/+${intl}`;
        }
        const handle = rawTg.replace(/^@+/, "");
        return handle ? `https://t.me/${handle}` : null;
      })();

      return (
        <div className="space-y-3.5">
          {/* Live Chat & Direct Support Card */}
          <section className="bg-white rounded-xl border border-zinc-200/80 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-950">
                {language === "bn" ? "সাহায্য ও লাইভ চ্যাট" : "Help & Support"}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {language === "bn"
                  ? "যেকোনো প্রশ্ন বা অর্ডারের সহায়তার জন্য সরাসরি আমাদের সাথে কথা বলুন।"
                  : "Chat directly with the seller for order help or product questions."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {onOpenLiveChat && (
                <button
                  type="button"
                  onClick={onOpenLiveChat}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "bn" ? "লাইভ চ্যাট খুলুন" : "Open Live Chat"}
                  </span>
                  {unreadChatCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-zinc-950 text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {unreadChatCount > 99 ? "99+" : unreadChatCount}
                    </span>
                  )}
                </button>
              )}

              {tgHref && (
                <a
                  href={tgHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Telegram</span>
                </a>
              )}
            </div>
          </section>

          <section className="bg-white rounded-xl border border-zinc-200/80 divide-y divide-zinc-100">
            {store.freeCancelEnabled !== false && (
              <div className="p-4 space-y-1">
                <h3 className="text-sm font-bold text-zinc-950">
                  {language === "bn"
                    ? `${store.freeCancelHours ?? 12} ঘণ্টা ফ্রি অর্ডার বাতিল`
                    : `${store.freeCancelHours ?? 12}-Hour Free Cancellation`}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {language === "bn"
                    ? `অর্ডার করার ${store.freeCancelHours ?? 12} ঘণ্টার মধ্যে বিনামূল্যে বাতিল করা যাবে।`
                    : `Cancel your order free of charge within ${store.freeCancelHours ?? 12} hours of placing it.`}
                </p>
              </div>
            )}
            {(store.deliveryInsideDhaka !== null ||
              store.deliveryOutsideDhaka !== null) && (
              <div className="p-4 space-y-1">
                <h3 className="text-sm font-bold text-zinc-950">
                  {t.nationwideDelivery}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {[
                    store.deliveryInsideDhaka !== null
                      ? language === "bn"
                        ? `ঢাকার ভেতরে ${formatTaka(store.deliveryInsideDhaka)}`
                        : `Inside Dhaka ${formatTaka(store.deliveryInsideDhaka)}`
                      : null,
                    store.deliveryOutsideDhaka !== null
                      ? language === "bn"
                        ? `ঢাকার বাইরে ${formatTaka(store.deliveryOutsideDhaka)}`
                        : `Outside Dhaka ${formatTaka(store.deliveryOutsideDhaka)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            )}
            {(store.whatsappNumber || store.supportEmail || store.address) && (
              <div className="p-4 space-y-1">
                <h3 className="text-sm font-bold text-zinc-950">
                  {t.customerCare}
                </h3>
                {store.whatsappNumber && (
                  <p className="text-xs text-zinc-600 font-mono">
                    WhatsApp: {store.whatsappNumber}
                  </p>
                )}
                {store.supportEmail && (
                  <p className="text-xs text-zinc-600">
                    Email: {store.supportEmail}
                  </p>
                )}
                {store.address && (
                  <p className="text-xs text-zinc-600">{store.address}</p>
                )}
              </div>
            )}
          </section>
        </div>
      );
    }

    return null;
  };

  const menuRows: {
    id: Exclude<SettingsSection, null>;
    icon: React.FC<{ className?: string }>;
    title: string;
    subtitle: string;
  }[] = [
    {
      id: "account_info",
      icon: User,
      title: t.accountInfo,
      subtitle: t.accountInfoSub,
    },
    {
      id: "address_book",
      icon: MapPin,
      title: t.addressBook,
      subtitle: t.addressBookSub,
    },
    {
      id: "notifications",
      icon: Bell,
      title: t.notifPrefs,
      subtitle: t.notifPrefsSub,
    },
    {
      id: "language",
      icon: Globe,
      title: t.languageTitle,
      subtitle: language === "bn" ? "বাংলা (Bangla)" : "English",
    },
    {
      id: "security",
      icon: Shield,
      title: t.accountSecurity,
      subtitle: t.accountSecuritySub,
    },
    {
      id: "policies",
      icon: HelpCircle,
      title: language === "bn" ? "সাহায্য ও সাপোর্ট" : "Help & Support",
      subtitle:
        unreadChatCount > 0
          ? language === "bn"
            ? `লাইভ চ্যাট (${unreadChatCount} নতুন) ও নীতিমালা`
            : `Live Chat (${unreadChatCount} new) & policies`
          : language === "bn"
          ? "লাইভ চ্যাট, টেলিগ্রাম ও নীতিমালা"
          : "Live Chat, Telegram & store policies",
    },
  ];

  return (
    <main className="w-full max-w-3xl mx-auto px-3 sm:px-5 pt-4 sm:pt-6 pb-24 sm:pb-16 min-h-[65dvh] space-y-4 overflow-x-clip">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-zinc-200/80 px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => (activeSection ? setActiveSection(null) : onBack())}
          aria-label={t.back}
          className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-zinc-950 leading-tight">
            {activeSection
              ? menuRows.find((r) => r.id === activeSection)?.title
              : t.settings}
          </h1>
          {activeSection && (
            <p className="text-[11px] text-zinc-500">{t.settings}</p>
          )}
        </div>
      </div>

      {/* Main List or Selected Sub-View */}
      {activeSection ? (
        renderSubView()
      ) : (
        <>
          <div className="bg-white rounded-xl border border-zinc-200/80 divide-y divide-zinc-100 overflow-hidden">
            {menuRows.map((row) => {
              const Icon = row.icon;
              return (
                <React.Fragment key={row.id}>
                  <button
                    type="button"
                    onClick={() => setActiveSection(row.id)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-brand/10 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-[#f5f5f5] text-zinc-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-brand" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900">
                          {row.title}
                        </p>
                        <p className="text-xs text-zinc-500 truncate">
                          {row.subtitle}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  {row.id === "language" && (
                    <button
                      type="button"
                      onClick={() => setAppearanceSheetOpen(true)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-brand/10 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-[#f5f5f5] text-zinc-700 flex items-center justify-center shrink-0">
                          <AppearanceIcon className="w-4 h-4 text-brand" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900">
                            {language === "bn" ? "অ্যাপিয়ারেন্স" : "Appearance"}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {activeAppearanceLabel}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Prominent Red Log Out Button & Delete Account Card */}
          {currentUser ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={onLogout}
                className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.logOut}</span>
              </button>

              {onDeleteAccountAndData && (
                <div className="bg-white rounded-xl border border-rose-200/80 p-4 space-y-2">
                  <p className="text-xs font-bold text-rose-700">
                    {t.deleteAccountTitle}
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {t.deleteAccountDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteAccountError(null);
                      setConfirmDeleteAccountOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.deleteAccountBtn}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="w-full h-12 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.signInRegister}</span>
            </button>
          )}
        </>
      )}

      {/* Permanent Delete Account & Data Confirmation Modal */}
      {confirmDeleteAccountOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.deleteAccountConfirmTitle}
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={() => !isDeletingAccount && closeDeleteAccountLayer()}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-zinc-950">
                {t.deleteAccountConfirmTitle}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                {t.deleteAccountConfirmBody}
              </p>
              {deleteAccountError && (
                <p className="text-xs font-mono text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 break-words">
                  {deleteAccountError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={closeDeleteAccountLayer}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => void handleConfirmDeleteAccount()}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isDeletingAccount && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>
                  {isDeletingAccount
                    ? t.deletingLabel
                    : t.deleteAccountConfirmBtn}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <WhiteSelectSheet<StoreThemeMode>
        isOpen={appearanceSheetOpen}
        title={language === "bn" ? "অ্যাপিয়ারেন্স (থিম)" : "Appearance"}
        value={themeMode}
        options={appearanceOptions}
        onSelect={(mode) => onChangeThemeMode(mode)}
        onClose={() => setAppearanceSheetOpen(false)}
      />
    </main>
  );
}
