import React, { useState } from "react";
import { ArrowLeft, LogOut, MapPin, Package, CheckCircle2 } from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import { CustomerAddress, CustomerUser, Order } from "../types/store";
import { formatTaka } from "../utils/formatters";

interface AccountPageProps {
  currentUser: CustomerUser;
  orders: Order[];
  onUpdateAddress: (address: CustomerAddress) => void;
  onLogout: () => void;
  onBackHome: () => void;
}

export default function AccountPage({
  currentUser,
  orders,
  onUpdateAddress,
  onLogout,
  onBackHome,
}: AccountPageProps) {
  const [address, setAddress] = useState<CustomerAddress>(currentUser.address);
  const [savedNotice, setSavedNotice] = useState(false);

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

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAddress(address);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const userOrders = orders.filter((o) => o.customer_id === currentUser.id);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Storefront
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">
            {currentUser.fullName}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            <span className="font-mono">{currentUser.mobile}</span> · {currentUser.email}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="h-10 px-4 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Saved 1-Click Delivery Address */}
        <section className="lg:col-span-5 bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-zinc-950">
              Saved Delivery Address
            </h2>
          </div>

          <form onSubmit={handleSaveAddress} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700 block">
                Division (বিভাগ)
              </label>
              <select
                value={address.division}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
              >
                {BD_DIVISIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  District (জেলা)
                </label>
                <select
                  value={address.district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
                >
                  {districtsForDivision.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700 block">
                  Upazila (উপজেলা)
                </label>
                <select
                  value={address.upazila}
                  onChange={(e) =>
                    setAddress((prev) => ({ ...prev, upazila: e.target.value }))
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
                >
                  {upazilasForDistrict.map((upz) => (
                    <option key={upz} value={upz}>
                      {upz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-700 block">
                Exact Delivery Address
              </label>
              <textarea
                rows={2}
                value={address.exactAddress}
                onChange={(e) =>
                  setAddress((prev) => ({ ...prev, exactAddress: e.target.value }))
                }
                className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-emerald-700 outline-none resize-none"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors"
            >
              Save Default Address
            </button>

            {savedNotice && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Saved for future 1-click checkouts
              </p>
            )}
          </form>
        </section>

        {/* Order History */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-zinc-950">
              Order History ({userOrders.length})
            </h2>
          </div>

          {userOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-zinc-200 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-zinc-900">
                No orders placed yet
              </p>
              <p className="text-xs text-zinc-500">
                Once you complete an order, its receipt and delivery status will appear here.
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {userOrders.map((order) => (
                <article
                  key={order.order_id}
                  className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                    <div>
                      <p className="font-mono text-sm font-bold text-zinc-950">
                        {order.order_id}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {new Date(order.created_at).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        · {order.delivery_address.upazila}, {order.delivery_address.district}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700">
                      {order.status}
                    </span>
                  </div>

                  <ul className="space-y-1.5 text-sm">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${order.order_id}-${idx}`}
                        className="flex justify-between gap-4 text-zinc-700"
                      >
                        <span className="truncate">
                          {item.name}
                          {item.variant_label ? ` (${item.variant_label})` : ""} × {item.quantity}
                        </span>
                        <span className="font-semibold text-zinc-950 tabular-nums shrink-0">
                          {formatTaka(item.final_agreed_price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span>
                      {order.payment_method === "COD"
                        ? "Cash on Delivery"
                        : order.payment_method === "ADVANCE_BKASH"
                        ? "Advance bKash (-৳30)"
                        : "Advance Nagad (-৳30)"}{" "}
                      · Delivery {formatTaka(order.delivery_charge)}
                    </span>
                    <span className="text-sm font-extrabold text-zinc-950 tabular-nums">
                      Total {formatTaka(order.grand_total)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
