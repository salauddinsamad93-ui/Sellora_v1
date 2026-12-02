import { CategoryId } from "../types/store";

export const STORE_CONFIG = {
  store_id: "store_bd_1001",
  storeName: "DeshBazaar",
  tagline: "Everyday Essentials Across Bangladesh",
  supportPhone: "01711-000000",
  supportEmail: "care@deshbazaar.com.bd",
  bkashMerchant: "01711-223344",
  nagadMerchant: "01811-223344",
  deliveryFees: {
    insideDhaka: 60,
    outsideDhaka: 120,
  },
  advancePaymentDiscount: 30,
};

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  bnName: string;
  iconName: "Fan" | "Utensils" | "Shirt" | "HeartPulse" | "BookOpen" | "Gamepad2";
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "Home Appliances",
    name: "Home Appliances",
    bnName: "হোম অ্যাপ্লায়েন্স",
    iconName: "Fan",
  },
  {
    id: "Kitchen Appliances",
    name: "Kitchen Appliances",
    bnName: "কিচেন অ্যাপ্লায়েন্স",
    iconName: "Utensils",
  },
  {
    id: "Fashion",
    name: "Fashion",
    bnName: "ফ্যাশন",
    iconName: "Shirt",
  },
  {
    id: "Health & Body Care",
    name: "Health & Body Care",
    bnName: "হেলথ ও বডি কেয়ার",
    iconName: "HeartPulse",
  },
  {
    id: "Study & Stationery",
    name: "Study & Stationery",
    bnName: "পড়াশোনা ও স্টেশনারি",
    iconName: "BookOpen",
  },
  {
    id: "Kids Toys & Appliances",
    name: "Kids Toys & Appliances",
    bnName: "শিশুদের খেলনা",
    iconName: "Gamepad2",
  },
];
