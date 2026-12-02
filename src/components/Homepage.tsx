import React, { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Fan,
  Utensils,
  Shirt,
  HeartPulse,
  BookOpen,
  Gamepad2,
  ArrowRight,
} from "lucide-react";
import { CATEGORIES, CategoryMeta } from "../config/storeConfig";
import { CategoryId, Product } from "../types/store";
import { GENERATED_IMAGES } from "../data/mockProducts";
import ProductCard from "./ProductCard";
import ProductVisual from "./ProductVisual";

const CATEGORY_ICONS: Record<CategoryMeta["iconName"], React.FC<{ className?: string }>> = {
  Fan,
  Utensils,
  Shirt,
  HeartPulse,
  BookOpen,
  Gamepad2,
};

interface HeroSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  cta: string;
  searchQuery?: string;
  category?: CategoryId;
  image: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "slide-fan",
    kicker: "Home Appliances · Load-Shedding Ready",
    title: "AC/DC Rechargeable Charger Fans",
    subtitle:
      "Up to 8 hours of quiet battery backup with official warranty and nationwide delivery across all 64 districts.",
    cta: "Shop Charger Fans",
    searchQuery: "Charger Fan",
    image: GENERATED_IMAGES.chargerFan,
  },
  {
    id: "slide-shirt",
    kicker: "Fashion · Crafted in Bangladesh",
    title: "100% Combed Cotton Tailored Shirts",
    subtitle:
      "Breathable weaves built for humid summers in standard Bangladeshi sizes from S to XXL.",
    cta: "Explore Shirts",
    searchQuery: "Shirt",
    image: GENERATED_IMAGES.cottonShirt,
  },
  {
    id: "slide-kitchen",
    kicker: "Kitchen Appliances · Save ৳30 on Advance Pay",
    title: "750W Copper-Motor Spice Grinders",
    subtitle:
      "Heavy-duty stainless steel jars designed for daily Bangladeshi cooking, backed by a 2-year motor warranty.",
    cta: "Browse Kitchen Appliances",
    category: "Kitchen Appliances",
    image: GENERATED_IMAGES.kitchenMixer,
  },
];

interface HomepageProps {
  products: Product[];
  onSelectCategory: (category: CategoryId) => void;
  onSearchQuery: (query: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export default function Homepage({
  products,
  onSelectCategory,
  onSearchQuery,
  onOpenProduct,
  onQuickAdd,
}: HomepageProps) {
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const topSelling = [...products]
    .sort((a, b) => b.sold_count - a.sold_count)
    .slice(0, 8);

  const currentSlide = HERO_SLIDES[slideIdx];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10 sm:space-y-14">
      {/* 1. Editorial Split-Column Hero Slider */}
      <section aria-label="Featured highlights" className="space-y-4">
        <div className="relative rounded-2xl overflow-hidden bg-zinc-900 text-white border border-zinc-800">
          <div className="grid lg:grid-cols-12 items-stretch min-h-[340px] sm:min-h-[400px]">
            <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs sm:text-sm font-medium text-emerald-300 tracking-wide">
                  {currentSlide.kicker}
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-white">
                  {currentSlide.title}
                </h1>
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-lg">
                  {currentSlide.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    currentSlide.category
                      ? onSelectCategory(currentSlide.category)
                      : onSearchQuery(currentSlide.searchQuery || "")
                  }
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-6 py-3 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>{currentSlide.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Slider Controls */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`Show slide ${idx + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          idx === slideIdx
                            ? "w-6 bg-white"
                            : "w-2 bg-zinc-600 hover:bg-zinc-400"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx(
                          (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                        )
                      }
                      aria-label="Previous banner"
                      className="w-9 h-9 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-200 flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)
                      }
                      aria-label="Next banner"
                      className="w-9 h-9 rounded-lg border border-zinc-700 hover:border-zinc-500 text-zinc-200 flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative aspect-[4/3] lg:aspect-auto lg:h-full bg-zinc-800 overflow-hidden">
              <ProductVisual
                src={currentSlide.image}
                alt={currentSlide.title}
                className="w-full h-full object-cover"
              />
              <div className="hidden lg:block absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-zinc-900 to-transparent pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Full-Width Delivery & Payment Terms Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-200 border border-zinc-200 rounded-xl overflow-hidden">
          <div className="bg-white px-4 py-3.5">
            <p className="text-sm font-semibold text-zinc-900 tabular-nums">
              Inside Dhaka ৳60
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">24–48 hour doorstep delivery</p>
          </div>
          <div className="bg-white px-4 py-3.5">
            <p className="text-sm font-semibold text-zinc-900 tabular-nums">
              Outside Dhaka ৳120
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">All 64 districts & upazilas</p>
          </div>
          <div className="bg-white px-4 py-3.5">
            <p className="text-sm font-semibold text-zinc-900 tabular-nums">
              Save ৳30 on Advance Pay
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Instant discount via bKash or Nagad</p>
          </div>
          <div className="bg-white px-4 py-3.5">
            <p className="text-sm font-semibold text-zinc-900">Cash on Delivery</p>
            <p className="text-xs text-zinc-500 mt-0.5">Inspect parcel before paying</p>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category Grid (6 Curated Departments) */}
      <section aria-labelledby="categories-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="categories-heading"
              className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950"
            >
              Shop by Category
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              Select a department to explore context-aware specifications and stock
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.iconName];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="group bg-white border border-zinc-200/90 hover:border-emerald-700 rounded-xl p-4 sm:p-5 text-left transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 group-hover:bg-emerald-700 text-zinc-700 group-hover:text-white flex items-center justify-center transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900 group-hover:text-emerald-800 leading-snug">
                    {cat.name}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">{cat.bnName}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Top Selling Products (Clean Grid — Strictly NO Filters on Homepage) */}
      <section aria-labelledby="top-selling-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="top-selling-heading"
              className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950"
            >
              Top Selling Products
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              Most ordered essentials across Bangladesh this season
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {topSelling.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpenProduct={onOpenProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
