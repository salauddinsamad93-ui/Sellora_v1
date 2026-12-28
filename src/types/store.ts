export type CategoryId = string;

export type ProductSpecs = Record<string, string | string[]>;

export interface ProductVariant {
  id: string;
  label: string;
  color?: string;
  size?: string;
  price: number;
  stock: number;
  image_url?: string;
}

export interface ProductExtraDetail {
  label: string;
  value: string;
}

export interface VariantTreeOption {
  id: string;
  label: string;
  price?: number;
  stock?: number;
  image_url?: string;
  color?: string;
  sub_group_name?: string;
  sub_variants?: VariantTreeGroup;
}

export interface VariantTreeGroup {
  group_name: string;
  options: VariantTreeOption[];
}

export interface ReviewVideo {
  id: string;
  thumbnail: string;
  duration: string;
  caption: string;
  fb_video_url?: string;
  video_url?: string;
}

export interface ProductReview {
  id: string;
  author: string;
  location: string;
  rating: number;
  date: string;
  verified: boolean;
  variant?: string;
  comment: string;
  photos: string[];
  videos?: ReviewVideo[];
  seller_reply?: string;
  seller_reply_date?: string;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  category: CategoryId;
  selling_price: number;
  compare_at_price: number;
  /** Internal cost price — strictly hidden from Customer Panel UI */
  buying_price: number;
  /** Minimum negotiable threshold for AI Messenger bot — strictly hidden from Customer Panel UI */
  min_price: number;
  stock: number;
  sold_count: number;
  rating: number;
  review_count: number;
  image_url?: string;
  image?: string;
  images: string[];
  visualKey?: string;
  fb_video_url?: string;
  video_url?: string;
  video_duration?: string;
  video_highlights?: string[];
  description: string;
  specs: ProductSpecs;
  variants: ProductVariant[];
  variants_tree?: VariantTreeGroup;
  is_flash_sale?: boolean;
  warranty?: string;
  sku?: string;
  extra_details?: ProductExtraDetail[];
  reviews: ProductReview[];
  free_delivery?: boolean;
}

export interface CustomerReviewRecord {
  id: string;
  store_id: string;
  product_id: string;
  product_name: string;
  product_image: string;
  order_id: string;
  customer_name: string;
  customer_phone: string;
  rating: number;
  comment: string;
  media_urls?: string[];
  seller_reply?: string;
  seller_reply_date?: string;
  created_at: string;
  updated_at?: string;
}

export interface StoreMessageRecord {
  id: string;
  store_id: string;
  customer_name: string;
  customer_phone: string;
  sender_role: "seller" | "customer" | "system";
  message: string;
  is_read?: boolean;
  created_at: string;
}

export interface CustomerNotificationRecord {
  id: string;
  store_id: string;
  title: string;
  message: string;
  type: "order" | "review" | "promo" | "announcement";
  order_id?: string;
  product_id?: string;
  customer_phone?: string;
  is_broadcast?: boolean;
  read: boolean;
  created_at: string;
}

export interface CartItem {
  key: string;
  product_id: string;
  store_id: string;
  name: string;
  category: CategoryId;
  image: string;
  visualKey?: string;
  variant_id: string | null;
  variant_label: string;
  unit_price: number;
  /** Future-ready field for Supabase / AI Messenger negotiated orders */
  final_agreed_price: number;
  quantity: number;
  max_stock: number;
  specs: ProductSpecs;
}

export interface CustomerAddress {
  division: string;
  district: string;
  upazila: string;
  exactAddress: string;
  name?: string;
  phone?: string;
  city?: string;
  address?: string;
  delivery_area?: string;
  delivery_zone_charge?: number;
  trx_id?: string;
  customer_id?: string;
  payment_provider?: string;
  sender_bank?: string;
  sender_account_last4?: string;
}

export interface CustomerUser {
  id: string;
  store_id: string;
  fullName: string;
  mobile: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  address: CustomerAddress;
  created_at: string;
}

export type PaymentMethod =
  | "COD"
  | "bKash"
  | "Nagad"
  | "Rocket"
  | "Upay"
  | "Mobile Banking"
  | "Bank Transfer"
  | "ADVANCE_BKASH"
  | "ADVANCE_NAGAD";

export type OrderStatus =
  | "Pending (12h Window)"
  | "Confirmed"
  | "Packed"
  | "Shipped"
  | "Delivered"
  | "Cancelled"
  | "Returned";

export interface OrderItem {
  product_id: string;
  name: string;
  variant_id: string | null;
  variant_label: string;
  quantity: number;
  unit_price: number;
  final_agreed_price: number;
  specs: ProductSpecs;
  image: string;
  visualKey?: string;
  buying_cost?: number;
  package_name?: string;
  package_price?: number;
}

export interface PromoCodeRecord {
  id: string;
  store_id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_order_amount: number;
  max_discount?: number | null;
  expires_at?: string | null;
  usage_limit?: number | null;
  used_count: number;
  is_active: boolean;
}

export interface Order {
  order_id: string;
  order_code?: string;
  db_id?: string;
  store_id: string;
  customer_id: string;
  customer_name: string;
  customer_mobile: string;
  customer_email: string;
  sender_phone?: string;
  delivery_address: CustomerAddress;
  items: OrderItem[];
  subtotal: number;
  delivery_charge: number;
  advance_discount: number;
  promo_code?: string;
  promo_discount?: number;
  grand_total: number;
  payment_method: PaymentMethod;
  advance_sender_phone?: string;
  advance_trx_id?: string;
  status: OrderStatus;
  created_at: string;
  /** ISO timestamp when the 12-hour self-cancel window expires and order auto-confirms */
  pending_until?: string;
  cancelled_at?: string;
  payment_provider?: string;
  sender_bank?: string;
  sender_account_last4?: string;
  delivery_division?: string;
  delivery_district?: string;
  delivery_upazila?: string;
  landing_package_name?: string;
  landing_package_qty?: number;
  landing_package_price?: number;
  package_discount?: number;
}

export type SortOption =
  | "recommended"
  | "top_selling"
  | "top_rated"
  | "best_selling"
  | "price_asc"
  | "price_desc";

export type BannerLinkType =
  | "section"
  | "product"
  | "url"
  | "category"
  | "search";

export interface StoreBanner {
  id: string;
  kicker?: string;
  kickerBn?: string;
  title: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  cta?: string;
  ctaBn?: string;
  searchQuery?: string;
  category?: CategoryId;
  image: string;
  gradient?: string;
  linkType?: BannerLinkType;
  linkValue?: string;
  productId?: string;
  sectionKey?: string;
  customUrl?: string;
}

export type StorePolicyKey =
  | "terms"
  | "privacy"
  | "shipping"
  | "return"
  | "refund";

export interface StorePolicies {
  terms?: string;
  privacy?: string;
  shipping?: string;
  return?: string;
  refund?: string;
}

export interface CustomDeliveryArea {
  id: string;
  name: string;
  charge: number;
}

export interface SupportLinks {
  customerCare?: string;
  whatsapp?: string;
  facebook?: string;
  messenger?: string;
  email?: string;
  telegram?: string;
  liveChat?: boolean;
}

export type ReturnRequestType = "Return" | "Refund" | "Return & Refund";

export interface ReturnRequestRecord {
  id?: string;
  store_id: string;
  order_id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  product_name: string;
  request_type?: ReturnRequestType | string;
  refund_method?: string;
  refund_account?: string;
  reason: string;
  proof_images: string[];
  status?: string;
  seller_note?: string;
  refund_amount?: number;
  refund_trx_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface MobileBankingAccount {
  id: string;
  provider: string;
  number: string;
  accountType?: string;
  instruction?: string;
}

export interface BankAccountInfo {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch?: string;
  routingNumber?: string;
  instruction?: string;
}

export interface StorePaymentConfig {
  codEnabled: boolean;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  bkashNumber: string;
  nagadNumber: string;
  advanceDiscount: number;
}

export interface LandingPageCustomZone {
  id: string;
  name: string;
  fee: number;
}

export interface LandingPagePackage {
  id: string;
  title: string;
  subtitle?: string;
  price: number;
  compareAtPrice?: number;
  badge?: string;
  quantity?: number;
  free_delivery?: boolean;
  inside_dhaka_fee?: number | null;
  outside_dhaka_fee?: number | null;
  custom_zones?: LandingPageCustomZone[];
}

export interface LandingPageFaq {
  id: string;
  question: string;
  answer: string;
}

export interface LandingPageRecord {
  id: string;
  store_id: string;
  product_id: string;
  slug: string;
  title?: string;
  is_active: boolean;
  headline: string;
  subheadline: string;
  hero_image: string;
  video_url?: string;
  accent_color: string;
  cta_text: string;
  show_countdown: boolean;
  countdown_mode?: "date" | "duration";
  countdown_end_at?: string;
  countdown_days?: number;
  countdown_hours?: number;
  countdown_minutes?: number;
  benefits: string[];
  faqs: LandingPageFaq[];
  packages: LandingPagePackage[];
  fb_pixel_id?: string;
  tiktok_pixel_id?: string;
  ga4_measurement_id?: string;
  gtm_container_id?: string;
  custom_pixel_code?: string;
  views_count: number;
}

export interface StoreCustomerUpsertInput {
  store_id: string;
  name: string;
  phone: string;
  address: string;
  district?: string;
  division?: string;
  upazila?: string;
}

export type HomepageSectionKey =
  | "categories"
  | "hero"
  | "flash_sale"
  | "top_selling"
  | "just_for_you";

export interface HomepageSectionConfig {
  key: HomepageSectionKey;
  visible: boolean;
}

export type AnnouncementDirection = "rtl" | "ltr" | "static";

export interface CustomHomepageSection {
  id: string;
  title: string;
  subtitle?: string;
  layout?: "horizontal" | "grid";
  productIds: string[];
  visible: boolean;
}

export interface StoreInfo {
  id: string;
  slug: string;
  subdomain?: string;
  name: string;
  logoUrl?: string;
  bannerUrl?: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
  announcementText?: string;
  announcementDirection?: AnnouncementDirection;
  storeBanners?: StoreBanner[];
  heroBanners?: StoreBanner[];
  heroBannerIntervalSec?: number;
  customSections?: CustomHomepageSection[];
  customCategories: string[];
  storeCategories: string[];
  tagline: string;
  domain?: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  address?: string;
  bkashMerchant: string;
  nagadMerchant: string;
  codEnabled?: boolean;
  mobileBankingEnabled?: boolean;
  mobileBankingAccounts?: MobileBankingAccount[];
  bankPaymentEnabled?: boolean;
  bankAccounts?: BankAccountInfo[];
  telegramNumber?: string;
  paymentConfig?: StorePaymentConfig;
  deliveryInsideDhaka: number | null;
  deliveryOutsideDhaka: number | null;
  deliveryTimeInside?: string;
  deliveryTimeOutside?: string;
  deliveryInsideDays?: string;
  deliveryOutsideDays?: string;
  customDeliveryAreas: CustomDeliveryArea[];
  deliveryFees: {
    insideDhaka: number;
    outsideDhaka: number;
  };
  advancePaymentEnabled?: boolean;
  advancePaymentDiscount: number;
  advanceDiscountAmount?: number;
  advanceDiscountType?: "fixed" | "percent";
  freeCancelEnabled?: boolean;
  freeCancelHours?: number;
  primaryColor?: string;
  returnPolicyEnabled: boolean;
  customReturnPolicy?: string;
  customRefundPolicy?: string;
  supportLinks: SupportLinks;
  storePolicies?: StorePolicies;
  sectionOrder?: HomepageSectionConfig[];
  autoWelcomeMessage?: string;
  storePixelId?: string;
  tiktokPixelId?: string;
  ga4MeasurementId?: string;
  gtmContainerId?: string;
  customPixelCode?: string;
  createdAt?: string;
  updatedAt?: string;
}
