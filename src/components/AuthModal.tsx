import React, { useState, useEffect } from "react";
import { X, AlertCircle, Lock } from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import { STORE_CONFIG } from "../config/storeConfig";
import { CustomerUser } from "../types/store";
import {
  normalizeBDPhone,
  validateBDPhone,
  validateEmail,
} from "../utils/formatters";
import SearchableSelect from "./SearchableSelect";

interface AuthModalProps {
  isOpen: boolean;
  initialTab: "login" | "register";
  checkoutRequiredNotice?: boolean;
  existingUsers: CustomerUser[];
  onClose: () => void;
  onLoginSuccess: (user: CustomerUser) => void;
  onRegisterSuccess: (newUser: CustomerUser) => void;
}

export default function AuthModal({
  isOpen,
  initialTab,
  checkoutRequiredNotice,
  existingUsers,
  onClose,
  onLoginSuccess,
  onRegisterSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [error, setError] = useState("");

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Registration form state
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [division, setDivision] = useState(BD_DIVISIONS[0]);
  const [district, setDistrict] = useState(
    Object.keys(BD_LOCATIONS[BD_DIVISIONS[0]])[0]
  );
  const [upazila, setUpazila] = useState(
    BD_LOCATIONS[BD_DIVISIONS[0]][Object.keys(BD_LOCATIONS[BD_DIVISIONS[0]])[0]][0]
  );
  const [exactAddress, setExactAddress] = useState("");

  useEffect(() => {
    setTab(initialTab);
    setError("");
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const districtsForDivision = Object.keys(BD_LOCATIONS[division] || {});
  const upazilasForDistrict =
    (BD_LOCATIONS[division] && BD_LOCATIONS[division][district]) || [];

  const handleDivisionChange = (nextDiv: string) => {
    setDivision(nextDiv);
    const nextDistricts = Object.keys(BD_LOCATIONS[nextDiv] || {});
    const firstDist = nextDistricts[0] || "";
    setDistrict(firstDist);
    const nextUpazilas =
      (BD_LOCATIONS[nextDiv] && BD_LOCATIONS[nextDiv][firstDist]) || [];
    setUpazila(nextUpazilas[0] || "");
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    const nextUpazilas =
      (BD_LOCATIONS[division] && BD_LOCATIONS[division][nextDist]) || [];
    setUpazila(nextUpazilas[0] || "");
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const idClean = loginIdentifier.trim().toLowerCase();
    const idPhone = normalizeBDPhone(loginIdentifier);

    if (!idClean || !loginPassword) {
      setError("Please enter your mobile number or email and password.");
      return;
    }

    const matched = existingUsers.find(
      (u) =>
        (u.email.toLowerCase() === idClean || normalizeBDPhone(u.mobile) === idPhone) &&
        u.passwordHash === loginPassword
    );

    if (!matched) {
      setError("Account not found or incorrect password. New customer? Switch to Register.");
      return;
    }

    onLoginSuccess(matched);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    const cleanPhone = normalizeBDPhone(mobile);
    if (!validateBDPhone(cleanPhone)) {
      setError("Enter a valid 11-digit Bangladesh mobile number starting with 01 (e.g. 01712345678).");
      return;
    }

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (!division || !district || !upazila) {
      setError("Please select your Division, District, and Upazila.");
      return;
    }

    if (exactAddress.trim().length < 5) {
      setError("Please enter your exact delivery address (House, Road, Area / Landmark).");
      return;
    }

    const alreadyExists = existingUsers.some(
      (u) =>
        normalizeBDPhone(u.mobile) === cleanPhone ||
        u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (alreadyExists) {
      setError("An account with this mobile number or email already exists. Please Sign In.");
      return;
    }

    const newUser: CustomerUser = {
      id: `cust_${Date.now()}`,
      store_id: STORE_CONFIG.store_id,
      fullName: fullName.trim(),
      mobile: cleanPhone,
      email: email.trim().toLowerCase(),
      passwordHash: password,
      address: {
        division,
        district,
        upazila,
        exactAddress: exactAddress.trim(),
      },
      created_at: new Date().toISOString(),
    };

    onRegisterSuccess(newUser);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customer authentication"
    >
      <div
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-zinc-200 max-h-[92vh] overflow-y-auto overflow-x-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-2 sticky top-0 bg-white z-20">
          <div>
            <h2 className="text-lg font-bold text-zinc-950">
              {tab === "login" ? "Sign In to Your Account" : "Create Customer Account"}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {tab === "login"
                ? "Use your saved Bangladesh address for 1-click checkout"
                : "Register once with your address for faster future orders"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-8 space-y-5">
          {checkoutRequiredNotice && (
            <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 flex items-start gap-2.5 text-xs sm:text-sm text-zinc-800">
              <Lock className="w-4 h-4 text-[#F85606] shrink-0 mt-0.5" />
              <span>
                Please sign in or register to complete your order. Your cart items are saved.
              </span>
            </div>
          )}

          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-2 p-1 bg-[#f5f5f5] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError("");
              }}
              className={`py-2 text-sm font-semibold rounded-md transition-colors ${
                tab === "login"
                  ? "bg-white text-[#F85606] shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError("");
              }}
              className={`py-2 text-sm font-semibold rounded-md transition-colors ${
                tab === "register"
                  ? "bg-white text-[#F85606] shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs font-medium text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-id" className="text-xs font-semibold text-zinc-800 block">
                  Mobile Number or Email Address
                </label>
                <input
                  id="login-id"
                  type="text"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="017XXXXXXXX or name@example.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] focus:ring-2 focus:ring-[#F85606]/15 outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-pw" className="text-xs font-semibold text-zinc-800 block">
                  Password
                </label>
                <input
                  id="login-pw"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 px-3.5 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] focus:ring-2 focus:ring-[#F85606]/15 outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm transition-colors"
              >
                Sign In & Continue
              </button>

              <p className="text-center text-xs text-zinc-500 pt-1">
                New to {STORE_CONFIG.storeName}?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError("");
                  }}
                  className="font-semibold text-[#F85606] hover:underline"
                >
                  Create an account
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="reg-name" className="text-xs font-semibold text-zinc-800 block">
                    Full Name *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tanvir Ahmed"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-mobile" className="text-xs font-semibold text-zinc-800 block">
                    Mobile Number (11-Digit BD) *
                  </label>
                  <input
                    id="reg-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/[^\d]/g, ""))}
                    placeholder="01712345678"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 font-mono focus:border-[#F85606] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="reg-email" className="text-xs font-semibold text-zinc-800 block">
                    Email Address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-password" className="text-xs font-semibold text-zinc-800 block">
                    Password *
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none"
                    required
                  />
                </div>
              </div>

              {/* Searchable Cascading Bangladesh Location Dropdowns (8 Divisions / 64 Districts / 495 Upazilas) */}
              <div className="pt-2 border-t border-zinc-200 space-y-3 min-w-0">
                <p className="text-xs font-bold text-zinc-900">
                  Delivery Location (All 8 Divisions · 64 Districts · 495 Upazilas)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <SearchableSelect
                    id="reg-division"
                    label="Division (বিভাগ) *"
                    value={division}
                    options={BD_DIVISIONS}
                    searchPlaceholder="Search division..."
                    onChange={handleDivisionChange}
                  />

                  <SearchableSelect
                    id="reg-district"
                    label="District (জেলা) *"
                    value={district}
                    options={districtsForDivision}
                    searchPlaceholder="Search district..."
                    onChange={handleDistrictChange}
                  />

                  <SearchableSelect
                    id="reg-upazila"
                    label="Upazila (উপজেলা) *"
                    value={upazila}
                    options={upazilasForDistrict}
                    searchPlaceholder="Search upazila..."
                    onChange={setUpazila}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-address" className="text-xs font-semibold text-zinc-800 block">
                    Exact Delivery Address (House, Road, Area / Landmark) *
                  </label>
                  <textarea
                    id="reg-address"
                    rows={2}
                    value={exactAddress}
                    onChange={(e) => setExactAddress(e.target.value)}
                    placeholder="House 14, Road 7, Block C, Near Central Mosque"
                    className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none resize-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm transition-colors"
              >
                Create Account & Save Address
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
