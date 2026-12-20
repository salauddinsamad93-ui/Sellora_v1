import { CategoryId } from "../types/store";

export type AppLanguage = "en" | "bn";

export interface TranslationDictionary {
  // Header & Search
  searchPlaceholder: string;
  searchBtn: string;
  imageSearchTitle: string;
  imageSearchSubtitle: string;
  uploadPhotoTitle: string;
  uploadPhotoDesc: string;
  choosePhoto: string;
  trySamplePhoto: string;
  analyzingImage: string;
  newPhoto: string;
  detectedItem: string;
  exactMatchesFound: string;
  noExactMatchFound: string;
  visuallySimilarProducts: string;
  relatedProducts: string;
  noRelatedProducts: string;
  browseAllProducts: string;
  searchSuggestions: string;
  findSimilar: string;
  similarProducts: string;
  matchBadge: (pct: number) => string;
  rankedByVisualMatch: string;
  searchHistoryTitle: string;
  noSearchHistory: string;
  typeToSearch: string;

  // Notifications Bell Drawer
  notificationsTitle: string;
  noNotificationsYet: string;
  unreadLabel: string;

  // Reorder & Reviews
  reorder: string;
  writeAReview: string;
  editReview: string;
  updateReview: string;
  updatingReview: string;
  yourReview: string;
  submitReview: string;
  submittingReview: string;
  reviewPlaceholder: string;
  reviewSubmitted: string;
  reviewUpdated: string;
  addPhotosVideo: string;
  addPhotosOnly: string;
  maxOneVideoError: string;
  videoSize15MbError: string;
  uploadingMedia: string;
  selectStarRatingPrompt: string;
  editedLabel: string;
  sellerReplyLabel: string;
  tapForDetails: string;

  // Bottom Nav
  navHome: string;
  navMessages: string;
  navCart: string;
  navAccount: string;

  // Homepage
  flashSale: string;
  shopMore: string;
  topRanking: string;
  viewAll: string;
  justForYou: string;
  showingItems: (shown: number, total: number) => string;
  loadMoreProducts: string;
  loadingMore: string;
  allProductsViewed: string;
  onlyLeft: (n: number) => string;
  soldCount: (n: number) => string;

  // Product Card & Detail
  addToCart: string;
  buyNow: string;
  addToWishlist: string;
  inWishlist: string;
  emptyWishlist: string;
  inStock: (n: number) => string;
  outOfStock: string;
  quantity: string;
  deliveryAndPayment: string;
  nationwideDelivery: string;
  insideDhakaFee: string;
  outsideDhakaFee: string;
  advanceDiscountTitle: string;
  advanceDiscountDesc: string;
  freeCancelTitle: string;
  freeCancelDesc: string;
  detailsAndSpecs: string;
  description: string;
  keySpecs: string;
  ratingsAndReviews: string;
  withPhotosVideos: (n: number) => string;
  viewAllReviews: (n: number) => string;
  sellerResponse: string;
  verifiedPurchase: string;
  relatedInCategory: (cat: string) => string;
  back: string;
  warrantyLabel: string;
  skuLabel: string;
  fullScreen: string;
  exitFullScreen: string;
  watchVideoOnFacebook: string;

  // Search Results
  home: string;
  filters: string;
  clearAll: string;
  sortRecommended: string;
  sortTopSelling: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  relatedResults: string;
  noExactTextMatch: string;
  itemsFound: (shown: number, total: number) => string;

  // Cart & Checkout
  shoppingCart: string;
  emptyCartTitle: string;
  emptyCartDesc: string;
  deliveryLocation: string;
  advancePaymentLabel: string;
  advancePaymentSub: string;
  subtotal: string;
  deliveryCharge: string;
  advanceDiscount: string;
  grandTotal: string;
  proceedCheckout: string;
  checkout: string;
  continueShopping: string;
  deliveryAddress: string;
  changeAddress: string;
  doneEditing: string;
  paymentMethod: string;
  cashOnDelivery: string;
  advanceBkash: string;
  advanceNagad: string;
  orderSummary: string;
  placeOrder: string;
  promoPlaceholder: string;
  promoApply: string;
  promoApplying: string;
  promoRemove: string;
  promoCouponDiscount: (code: string) => string;
  promoInvalid: string;
  promoExpired: string;
  promoLimitReached: string;
  promoMinOrderError: (amountFormatted: string) => string;
  promoAutoRemovedMinOrder: (amountFormatted: string) => string;

  // Account Hub & Orders
  welcomeGuest: (store: string) => string;
  signInRegister: string;
  verifiedCustomer: string;
  wishlist: string;
  myOrders: string;
  viewAllOrders: string;
  statusPending12h: string;
  statusToShip: string;
  statusToReceive: string;
  statusToReview: string;
  statusReturns: string;
  statusCancellationsOnly: string;
  recentlyViewed: string;
  allOrders: string;
  noOrdersInSection: string;
  startShopping: string;
    cancelOrder: string;
    autoConfirmsIn: (time: string) => string;
    cancelWindowNote: string;
    keepOrder: string;
    yesCancel: string;
    changePhoto: string;
    select: string;
    cancel: string;
    confirm: string;
    selectAll: string;
    deselectAll: string;
    selectedCount: (n: number) => string;
    today: string;
    yesterday: string;
    allDates: string;
    filterByDate: string;
    noRecentlyViewed: string;
    noItemsOnDate: string;
    deleteViewedConfirmTitle: string;
    deleteViewedConfirmBody: string;
    deleteOrdersConfirmTitle: string;
    deleteOrdersConfirmBody: string;
    autoCleanupNote: string;

  // Messages
  messagesTitle: string;
  messagesSubtitle: string;
  markAllRead: string;
  tabAll: string;
  tabOrderUpdates: string;
  tabPromos: string;
  noMessagesYet: string;
  viewOrder: string;
  exploreOffer: string;

  // Settings
  settings: string;
  accountInfo: string;
  accountInfoSub: string;
  addressBook: string;
  addressBookSub: string;
  notifPrefs: string;
  notifPrefsSub: string;
  languageTitle: string;
  accountSecurity: string;
  accountSecuritySub: string;
  policiesHelp: string;
  policiesHelpSub: string;
  logOut: string;
  saveChanges: string;
  saveAddress: string;
  updatePassword: string;
  preferenceSaved: string;
  testAlert: string;
  toggleOffSuppressed: string;

  // Checkout Custom Delivery Areas
  deliveryZoneLabel: string;
  standardDistrictRate: string;

  // Return & Refund Request Modal
  returnAndRefundBtn: string;
  returnRequestedBadge: string;
  returnModalTitle: string;
  returnRulesHeading: string;
  returnReasonLabel: string;
  returnReasonPlaceholder: string;
  returnPhotosLabel: string;
  returnPhotosHelp: string;
  returnPhotosCountError: string;
  returnReasonError: string;
  submitReturnRequest: string;
  submittingReturnRequest: string;
  returnRequestSuccess: string;
  returnRequestUpdatedSuccess: string;
  returnTypeLabel: string;
  returnTypeReturn: string;
  returnTypeRefund: string;
  returnTypeBoth: string;
  refundMethodLabel: string;
  refundMethodPlaceholder: string;
  refundMethodOptional: string;
  refundAccountLabel: string;
  refundAccountPlaceholder: string;
  updateAndResubmitBtn: string;
  updatingReturnRequest: string;
  needInfoPrompt: string;
  sellerNoteLabel: string;
  rejectedNotePrefix: string;
  refundedAmountLabel: string;
  refundTrxIdLabel: string;
  returnStatusPending: string;
  returnStatusNeedInfo: string;
  returnStatusApproved: string;
  returnStatusRefunded: string;
  returnStatusNotEligible: string;
  returnStatusRejected: string;

  // Live Chat (Messenger-style)
  liveChatTab: string;
  alertsTab: string;
  liveChatWithStore: (store: string) => string;
  liveChatOnlineSub: string;
  liveChatPlaceholder: string;
  liveChatSend: string;
  liveChatEmptyTitle: string;
  liveChatEmptyDesc: string;
  liveChatGuestPrompt: string;
  liveChatYourName: string;
  liveChatYourPhone: string;
  liveChatStartChat: string;

  // Footer & Legal Policies & Customer Support
  categoriesHeading: string;
  moreDepartments: string;
  customerCare: string;
  customerSupportHeading: string;
  customerCareBtn: string;
  whatsappBtn: string;
  facebookPageBtn: string;
  messengerBtn: string;
  emailSupportBtn: string;
  telegramBtn: string;
  liveChatBtn: string;
  legalPoliciesHeading: string;
  termsAndConditions: string;
  privacyPolicy: string;
  shippingDeliveryPolicy: string;
  returnPolicy: string;
  refundPolicy: string;
  returnRefundPolicy: string;
  close: string;
  allRightsReserved: string;

  // Landing Page
  lpOrderNow: string;
  lpOfferEndsIn: string;
  lpWhyChooseUs: string;
  lpCustomerReviews: string;
  lpFaqTitle: string;
  lpOrderFormTitle: string;
  lpSelectPackage: string;
  lpFullName: string;
  lpFullNamePlaceholder: string;
  lpMobileNumber: string;
  lpMobilePlaceholder: string;
  lpCompleteAddress: string;
  lpCompleteAddressPlaceholder: string;
  lpConfirmOrderBtn: string;
  lpSubmittingOrder: string;
  lpOrderSuccessTitle: string;
  lpOrderSuccessSubtitle: string;
  lpOrderCodeLabel: string;
  lpTrackOrder: string;
  lpBackToStore: string;
  lpNotFoundTitle: string;
  lpNotFoundDesc: string;

  // Public Order Tracking
  trackOrderNav: string;
  trackOrderTitle: string;
  trackOrderSubtitle: string;
  trackOrderCodeLabel: string;
  trackOrderCodePlaceholder: string;
  trackOrderPhoneLabel: string;
  trackOrderPhonePlaceholder: string;
  trackOrderSubmitBtn: string;
  trackOrderSearching: string;
  trackOrderNotFound: string;
  trackOrderRequiredFields: string;
  trackOrderStepPending: string;
  trackOrderStepConfirmed: string;
  trackOrderStepPacked: string;
  trackOrderStepShipped: string;
  trackOrderStepDelivered: string;
  trackOrderCancelledTitle: string;
  trackOrderReturnedTitle: string;
  trackOrderItemsHeading: string;
  trackOrderDeliveryHeading: string;
  trackOrderAnotherBtn: string;

  // Hard Delete & Account Removal
  deleteReview: string;
  deleteReviewConfirmTitle: string;
  deleteReviewConfirmBody: string;
  cancelReturnRequest: string;
  deleteReturnConfirmTitle: string;
  deleteReturnConfirmBody: string;
  clearReadAlerts: string;
  deleteAlertLabel: string;
  deleteMessageBtn: string;
  deleteMessageConfirmTitle: string;
  deleteMessageConfirmBody: string;
  deleteAccountTitle: string;
  deleteAccountDesc: string;
  deleteAccountBtn: string;
  deleteAccountConfirmTitle: string;
  deleteAccountConfirmBody: string;
  deleteAccountConfirmBtn: string;
  deletingLabel: string;
  returnEligibleBadgeTitle: string;
  returnEligibleBadgeDesc: string;
  clearAllNotifications: string;
  clearAllNotifsConfirmTitle: string;
  clearAllNotifsConfirmBody: string;
  visualAndKeywordMatches: string;
  topMatchPrefix: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  en: {
    searchPlaceholder: "Search products...",
    searchBtn: "Search",
    imageSearchTitle: "Image Search",
    imageSearchSubtitle: "Upload a photo to find matching products",
    uploadPhotoTitle: "Upload or Take a Product Photo",
    uploadPhotoDesc: "Select any JPG, PNG, or WebP photo from your phone or computer",
    choosePhoto: "Choose Photo",
    trySamplePhoto: "Or try a quick sample photo",
    analyzingImage: "Analyzing image against store catalog...",
    newPhoto: "New Photo",
    detectedItem: "Detected in image",
    exactMatchesFound: "Exact Matching Products",
    noExactMatchFound: "No exact match found",
    visuallySimilarProducts: "Visually Similar & Related Products",
    relatedProducts: "Related Products",
    noRelatedProducts: "No related products found in our current catalog.",
    browseAllProducts: "Browse All Store Products",
    searchSuggestions: "Search suggestions",
    findSimilar: "Find Similar",
    similarProducts: "Similar Products",
    matchBadge: (pct) => `${pct}% Match`,
    rankedByVisualMatch: "Ranked by Visual Match (Highest to Lowest)",
    searchHistoryTitle: "Search History",
    noSearchHistory: "Your recent searches will appear here",
    typeToSearch: "Type product name, brand, or category...",

    notificationsTitle: "Notifications",
    noNotificationsYet: "No notifications yet",
    unreadLabel: "Unread",

    reorder: "Reorder",
    writeAReview: "Write a Review",
    editReview: "Edit Review",
    updateReview: "Update Review",
    updatingReview: "Updating...",
    yourReview: "Your Review",
    submitReview: "Submit Review",
    submittingReview: "Submitting...",
    reviewPlaceholder: "Share your experience with this product...",
    reviewSubmitted: "Review submitted! Thank you.",
    reviewUpdated: "Review updated! Thank you.",
    addPhotosVideo: "Add Photos / Video",
    addPhotosOnly: "Add Photos",
    maxOneVideoError: "Maximum 1 video per review (15MB max).",
    videoSize15MbError: "Video file must be under 15MB.",
    uploadingMedia: "Uploading media...",
    selectStarRatingPrompt: "Select a star rating (1–5)",
    editedLabel: "Edited",
    sellerReplyLabel: "Seller Reply",
    tapForDetails: "Details",

    navHome: "Home",
    navMessages: "Messages",
    navCart: "Cart",
    navAccount: "Account",

    flashSale: "Flash Sale",
    shopMore: "Shop More",
    topRanking: "Top Selling · Top Ranking",
    viewAll: "View All",
    justForYou: "Just For You",
    showingItems: (shown, total) => `Showing ${shown} of ${total} items`,
    loadMoreProducts: "Load More Products",
    loadingMore: "Loading more products...",
    allProductsViewed: "You have viewed all available products",
    onlyLeft: (n) => `Only ${n} left`,
    soldCount: (n) => `${n} sold`,

    addToCart: "Add to Cart",
    buyNow: "Buy Now",
    addToWishlist: "Add to Wishlist",
    inWishlist: "In Wishlist ✓",
    emptyWishlist: "Your wishlist is empty",
    inStock: (n) => `In Stock (${n} units available)`,
    outOfStock: "Out of Stock",
    quantity: "Quantity",
    deliveryAndPayment: "Delivery & Payment",
    nationwideDelivery: "Nationwide Delivery",
    insideDhakaFee: "Inside Dhaka: ৳60 (1–2 days)",
    outsideDhakaFee: "Outside Dhaka: ৳120 (2–4 days)",
    advanceDiscountTitle: "৳30 Instant Advance Discount",
    advanceDiscountDesc:
      "Save ৳30 automatically on grand total via bKash or Nagad advance payment.",
    freeCancelTitle: "12-Hour Free Cancellation",
    freeCancelDesc:
      "Self-cancel anytime within 12 hours before order confirmation.",
    detailsAndSpecs: "Product Details & Specifications",
    description: "Description",
    keySpecs: "Key Specifications",
    ratingsAndReviews: "Ratings & Verified Customer Reviews",
    withPhotosVideos: (n) => `With Photos & Videos (${n})`,
    viewAllReviews: (n) => `View All ${n} Customer Reviews`,
    sellerResponse: "Seller Response",
    verifiedPurchase: "Verified Purchase",
    relatedInCategory: (cat) => `Related Products in ${cat}`,
    back: "Back",
    warrantyLabel: "Warranty",
    skuLabel: "SKU",
    fullScreen: "Full Screen",
    exitFullScreen: "Exit Full Screen",
    watchVideoOnFacebook: "Watch Video on Facebook",

    home: "Home",
    filters: "Filters",
    clearAll: "Clear All",
    sortRecommended: "Mixed / Recommended",
    sortTopSelling: "Top Selling",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    relatedResults: "Related Results",
    noExactTextMatch: "No exact product match found. Showing related results:",
    itemsFound: (shown, total) => `${shown} of ${total} items found`,

    shoppingCart: "Shopping Cart",
    emptyCartTitle: "Your cart is empty",
    emptyCartDesc: "Browse our categories and add products to see delivery totals.",
    deliveryLocation: "Delivery Location",
    advancePaymentLabel: "Advance Payment via bKash / Nagad",
    advancePaymentSub: "Get instant ৳30 discount on your grand total",
    subtotal: "Subtotal",
    deliveryCharge: "Delivery Charge",
    advanceDiscount: "Advance Payment Discount",
    grandTotal: "Grand Total",
    proceedCheckout: "Proceed to Checkout",
    checkout: "Checkout",
    continueShopping: "Continue Shopping",
    deliveryAddress: "Delivery Address",
    changeAddress: "Change Address",
    doneEditing: "Done Editing",
    paymentMethod: "Payment Method",
    cashOnDelivery: "Cash on Delivery (COD)",
    advanceBkash: "Advance Payment via bKash",
    advanceNagad: "Advance Payment via Nagad",
    orderSummary: "Order Summary",
    placeOrder: "Place Order",
    promoPlaceholder: "Have a promo code?",
    promoApply: "Apply",
    promoApplying: "Applying...",
    promoRemove: "Remove",
    promoCouponDiscount: (code) => `Coupon Discount (${code})`,
    promoInvalid: "Invalid promo code",
    promoExpired: "This coupon has expired",
    promoLimitReached: "Coupon usage limit reached",
    promoMinOrderError: (amountFormatted) =>
      `Minimum order ${amountFormatted} required`,
    promoAutoRemovedMinOrder: (amountFormatted) =>
      `Coupon removed: Minimum order ${amountFormatted} required`,

    welcomeGuest: (store) => `Welcome to ${store}`,
    signInRegister: "Sign In / Register",
    verifiedCustomer: "Verified Customer Account",
    wishlist: "Wishlist",
    myOrders: "My Orders",
    viewAllOrders: "View All Orders",
    statusPending12h: "Pending (12h)",
    statusToShip: "To Ship",
    statusToReceive: "To Receive",
    statusToReview: "To Review",
    statusReturns: "Returns & Cancellations",
    statusCancellationsOnly: "Cancellations",
    recentlyViewed: "Recently Viewed (সম্প্রতি দেখা)",
    allOrders: "All Orders",
    noOrdersInSection: "No orders in this section",
    startShopping: "Start Shopping",
    cancelOrder: "Cancel Order",
    autoConfirmsIn: (time) => `Auto-confirms in ${time}`,
    cancelWindowNote:
      "You can cancel this order within 12 hours before it auto-confirms.",
    keepOrder: "Keep Order",
    yesCancel: "Yes, Cancel",
    changePhoto: "Change Photo",
    select: "Select",
    cancel: "Cancel",
    confirm: "Confirm",
    selectAll: "Select All",
    deselectAll: "Clear",
    selectedCount: (n) => `${n} Selected`,
    today: "Today",
    yesterday: "Yesterday",
    allDates: "All Dates",
    filterByDate: "Filter by Date",
    noRecentlyViewed: "No recently viewed products",
    noItemsOnDate: "No viewed products on this date",
    deleteViewedConfirmTitle: "Delete Selected Products?",
    deleteViewedConfirmBody:
      "By clicking Confirm, you are permanently deleting the selected products.",
    deleteOrdersConfirmTitle: "Delete Selected Orders?",
    deleteOrdersConfirmBody:
      "By clicking Confirm, you are permanently deleting the selected orders from your history.",
    autoCleanupNote: "Items older than 30 days are automatically removed",

    messagesTitle: "Messages & Notifications",
    messagesSubtitle: "Order updates, delivery alerts & store offers",
    markAllRead: "Mark all read",
    tabAll: "All",
    tabOrderUpdates: "Order Updates",
    tabPromos: "Promos & Alerts",
    noMessagesYet: "No messages yet",
    viewOrder: "View Order",
    exploreOffer: "Explore Offer",

    settings: "Settings",
    accountInfo: "Account Information",
    accountInfoSub: "Edit Photo, Name, Phone, Email",
    addressBook: "Address Book",
    addressBookSub: "Saved Delivery Address (8 Divisions · 64 Districts · 495 Upazilas)",
    notifPrefs: "Notifications & Message Preferences",
    notifPrefsSub: "Order alerts, 12h reminders & promo switches",
    languageTitle: "Language",
    accountSecurity: "Account Security",
    accountSecuritySub: "Change Password",
    policiesHelp: "Policies & Help Center",
    policiesHelpSub: "Delivery, 12h cancellation & support hotline",
    logOut: "Log Out",
    saveChanges: "Save Changes",
    saveAddress: "Save Delivery Address",
    updatePassword: "Update Password",
    preferenceSaved: "Preference saved",
    testAlert: "Test Alert",
    toggleOffSuppressed: "Turn this switch ON to receive live alerts",

    deliveryZoneLabel: "Delivery Zone / Area",
    standardDistrictRate: "Standard District Delivery",

    returnAndRefundBtn: "Return & Refund",
    returnRequestedBadge: "Return Requested",
    returnModalTitle: "Return & Refund Request",
    returnRulesHeading: "Seller Return & Refund Policy",
    returnReasonLabel: "Reason for Return / Refund *",
    returnReasonPlaceholder:
      "Describe the issue clearly (e.g., damaged item, wrong size, defective product)...",
    returnPhotosLabel: "Verification Photos (2 to 4 photos required) *",
    returnPhotosHelp:
      "Upload 2–4 clear photos from different angles showing the product & issue. Photos are compressed automatically.",
    returnPhotosCountError:
      "Please upload between 2 and 4 verification photos before submitting.",
    returnReasonError: "Please explain the reason for your return request.",
    submitReturnRequest: "Submit Return Request",
    submittingReturnRequest: "Submitting Request...",
    returnRequestSuccess: "Return & refund request sent to seller!",
    returnRequestUpdatedSuccess: "Return & refund request updated and resubmitted!",
    returnTypeLabel: "Request Type",
    returnTypeReturn: "Return",
    returnTypeRefund: "Refund",
    returnTypeBoth: "Return & Refund",
    refundMethodLabel: "Refund Method (Optional)",
    refundMethodPlaceholder: "Select bKash / Nagad / Rocket",
    refundMethodOptional: "Not specified (Optional)",
    refundAccountLabel: "Refund Account Number (Optional)",
    refundAccountPlaceholder: "e.g. 017XXXXXXXX",
    updateAndResubmitBtn: "Update & Resubmit",
    updatingReturnRequest: "Resubmitting...",
    needInfoPrompt:
      "The seller requested additional information. Please update your details or photos and resubmit.",
    sellerNoteLabel: "Seller Note",
    rejectedNotePrefix: "Seller explanation",
    refundedAmountLabel: "Refunded",
    refundTrxIdLabel: "TrxID",
    returnStatusPending: "Pending",
    returnStatusNeedInfo: "Need Info",
    returnStatusApproved: "Approved",
    returnStatusRefunded: "Refunded",
    returnStatusNotEligible: "Not Eligible",
    returnStatusRejected: "Rejected",

    liveChatTab: "Live Chat",
    alertsTab: "Alerts & Updates",
    liveChatWithStore: (store) => `Chat with ${store}`,
    liveChatOnlineSub: "Live Store Support · Auto-updates every 4s",
    liveChatPlaceholder: "Write a message to seller...",
    liveChatSend: "Send",
    liveChatEmptyTitle: "Start a conversation",
    liveChatEmptyDesc:
      "Ask about product details, sizes, stock, or your order. Seller replies appear here automatically.",
    liveChatGuestPrompt: "Enter your name & mobile number so the seller can reply:",
    liveChatYourName: "Your Name",
    liveChatYourPhone: "Mobile (01XXXXXXXXX)",
    liveChatStartChat: "Save",

    categoriesHeading: "Categories",
    moreDepartments: "More Departments",
    customerCare: "Customer Care",
    customerSupportHeading: "Customer Support",
    customerCareBtn: "Customer Care",
    whatsappBtn: "WhatsApp",
    facebookPageBtn: "Facebook Page",
    messengerBtn: "Messenger",
    emailSupportBtn: "Email Support",
    telegramBtn: "Telegram",
    liveChatBtn: "Live Chat",
    legalPoliciesHeading: "Legal & Policies",
    termsAndConditions: "Terms & Conditions",
    privacyPolicy: "Privacy Policy",
    shippingDeliveryPolicy: "Shipping & Delivery Policy",
    returnPolicy: "Return Policy",
    refundPolicy: "Refund Policy",
    returnRefundPolicy: "Return & Refund Policy",
    close: "Close",
    allRightsReserved: "All rights reserved.",

    lpOrderNow: "অর্ডার করুন",
    lpOfferEndsIn: "Limited Time Offer Ends In",
    lpWhyChooseUs: "Why Choose This Product",
    lpCustomerReviews: "Verified Customer Reviews",
    lpFaqTitle: "Frequently Asked Questions",
    lpOrderFormTitle: "Complete Your Order",
    lpSelectPackage: "Select Your Package",
    lpFullName: "Full Name *",
    lpFullNamePlaceholder: "Enter your full name",
    lpMobileNumber: "Mobile Number (11 digits) *",
    lpMobilePlaceholder: "01XXXXXXXXX",
    lpCompleteAddress: "Complete Delivery Address *",
    lpCompleteAddressPlaceholder: "House, Road, Area, Thana / District",
    lpConfirmOrderBtn: "অর্ডার কনফার্ম করুন",
    lpSubmittingOrder: "Submitting Order...",
    lpOrderSuccessTitle: "Order Confirmed!",
    lpOrderSuccessSubtitle:
      "Thank you for your order. Our team will verify and process it shortly.",
    lpOrderCodeLabel: "Order Code",
    lpTrackOrder: "Track Order",
    lpBackToStore: "Visit Full Store",
    lpNotFoundTitle: "Offer Page Not Found or Inactive",
    lpNotFoundDesc:
      "This promotional landing page may have ended or is currently unavailable.",

    trackOrderNav: "Track Order",
    trackOrderTitle: "Track Your Order",
    trackOrderSubtitle:
      "Enter your order code and phone number to check live delivery progress.",
    trackOrderCodeLabel: "Order Code *",
    trackOrderCodePlaceholder: "e.g. ORD-508005",
    trackOrderPhoneLabel: "Mobile Number *",
    trackOrderPhonePlaceholder: "01XXXXXXXXX",
    trackOrderSubmitBtn: "Track Order",
    trackOrderSearching: "Searching order...",
    trackOrderNotFound:
      "No matching order was found. Please double-check your Order Code and Mobile Number.",
    trackOrderRequiredFields:
      "Please enter both your Order Code and Mobile Number.",
    trackOrderStepPending: "Pending",
    trackOrderStepConfirmed: "Confirmed",
    trackOrderStepPacked: "Packed",
    trackOrderStepShipped: "Shipped",
    trackOrderStepDelivered: "Delivered",
    trackOrderCancelledTitle: "This order has been cancelled",
    trackOrderReturnedTitle: "This order has been returned",
    trackOrderItemsHeading: "Ordered Items",
    trackOrderDeliveryHeading: "Delivery & Payment Details",
    trackOrderAnotherBtn: "Track Another Order",

    deleteReview: "Delete",
    deleteReviewConfirmTitle: "Delete This Review?",
    deleteReviewConfirmBody:
      "This will permanently delete your review and any attached photos or videos.",
    cancelReturnRequest: "Cancel Request",
    deleteReturnConfirmTitle: "Cancel Return Request?",
    deleteReturnConfirmBody:
      "This will permanently delete your return/refund request and uploaded verification photos.",
    clearReadAlerts: "Clear Read",
    deleteAlertLabel: "Delete alert",
    deleteMessageBtn: "Delete",
    deleteMessageConfirmTitle: "Delete Message?",
    deleteMessageConfirmBody:
      "This will permanently delete this chat message.",
    deleteAccountTitle: "Delete Account & Data",
    deleteAccountDesc:
      "Permanently delete your profile photo, customer record, chat history, and alerts for this store.",
    deleteAccountBtn: "Delete My Account & Data",
    deleteAccountConfirmTitle: "Permanently Delete Account?",
    deleteAccountConfirmBody:
      "This action cannot be undone. Your profile picture, saved customer details, live chat messages, and notifications will be permanently deleted.",
    deleteAccountConfirmBtn: "Yes, Delete Permanently",
    deletingLabel: "Deleting...",
    returnEligibleBadgeTitle: "Return & Refund Protection",
    returnEligibleBadgeDesc:
      "Eligible for return or refund under store policy after delivery.",
    clearAllNotifications: "Clear All",
    clearAllNotifsConfirmTitle: "Clear all notifications?",
    clearAllNotifsConfirmBody:
      "This will permanently delete all notifications in your inbox from the store.",
    visualAndKeywordMatches: "Visual & Keyword Matches",
    topMatchPrefix: "Top match",
  },

  bn: {
    searchPlaceholder: "পণ্য খুঁজুন...",
    searchBtn: "খুঁজুন",
    imageSearchTitle: "ছবি দিয়ে খুঁজুন",
    imageSearchSubtitle: "সঠিক পণ্য খুঁজে পেতে ছবি আপলোড করুন",
    uploadPhotoTitle: "পণ্যের ছবি আপলোড বা তুলুন",
    uploadPhotoDesc: "আপনার ফোন বা কম্পিউটার থেকে JPG, PNG বা WebP ছবি বাছুন",
    choosePhoto: "ছবি বাছুন",
    trySamplePhoto: "অথবা একটি নমুনা ছবি দিয়ে চেষ্টা করুন",
    analyzingImage: "স্টোরের পণ্যের সাথে ছবি মিলিয়ে দেখা হচ্ছে...",
    newPhoto: "নতুন ছবি",
    detectedItem: "ছবিতে শনাক্তকৃত পণ্য",
    exactMatchesFound: "হুবহু মিলে যাওয়া পণ্য",
    noExactMatchFound: "হুবহু কোনো মিল পাওয়া যায়নি",
    visuallySimilarProducts: "দৃশ্যত অনুরূপ ও সম্পর্কিত পণ্য",
    relatedProducts: "সম্পর্কিত পণ্য",
    noRelatedProducts: "বর্তমান স্টোরে সম্পর্কিত কোনো পণ্য পাওয়া যায়নি।",
    browseAllProducts: "সব পণ্য দেখুন",
    searchSuggestions: "সার্চ সাজেশন",
    findSimilar: "অনুরূপ পণ্য",
    similarProducts: "অনুরূপ পণ্যসমূহ",
    matchBadge: (pct) => `${pct}% মিল`,
    rankedByVisualMatch: "ছবির মিল অনুযায়ী সাজানো (সর্বোচ্চ থেকে সর্বনিম্ন)",
    searchHistoryTitle: "অনুসন্ধানের ইতিহাস",
    noSearchHistory: "আপনার সাম্প্রতিক অনুসন্ধানগুলো এখানে দেখা যাবে",
    typeToSearch: "পণ্যের নাম, ব্র্যান্ড বা ক্যাটাগরি লিখুন...",

    notificationsTitle: "নোটিফিকেশন",
    noNotificationsYet: "এখনো কোনো নোটিফিকেশন নেই",
    unreadLabel: "অপঠিত",

    reorder: "পুনরায় অর্ডার",
    writeAReview: "রিভিউ দিন",
    editReview: "রিভিউ এডিট করুন",
    updateReview: "রিভিউ আপডেট করুন",
    updatingReview: "আপডেট হচ্ছে...",
    yourReview: "আপনার রিভিউ",
    submitReview: "রিভিউ জমা দিন",
    submittingReview: "জমা হচ্ছে...",
    reviewPlaceholder: "পণ্যটি কেমন লেগেছে তা লিখুন...",
    reviewSubmitted: "রিভিউ সফলভাবে জমা হয়েছে! ধন্যবাদ।",
    reviewUpdated: "রিভিউ সফলভাবে আপডেট হয়েছে! ধন্যবাদ।",
    addPhotosVideo: "ছবি বা ভিডিও যুক্ত করুন",
    addPhotosOnly: "ছবি যুক্ত করুন",
    maxOneVideoError: "প্রতি রিভিউতে সর্বোচ্চ ১টি ভিডিও দেওয়া যাবে (সর্বোচ্চ ১৫MB)।",
    videoSize15MbError: "ভিডিও ফাইল সর্বোচ্চ ১৫MB-এর মধ্যে হতে হবে।",
    uploadingMedia: "মিডিয়া আপলোড হচ্ছে...",
    selectStarRatingPrompt: "অনুগ্রহ করে স্টার রেটিং দিন (১–৫)",
    editedLabel: "সম্পাদিত",
    sellerReplyLabel: "বিক্রেতার উত্তর",
    tapForDetails: "বিস্তারিত",

    navHome: "হোম",
    navMessages: "মেসেজ",
    navCart: "কার্ট",
    navAccount: "অ্যাকাউন্ট",

    flashSale: "ফ্ল্যাশ সেল",
    shopMore: "আরও দেখুন",
    topRanking: "টপ সেলিং · টপ র‍্যাঙ্কিং",
    viewAll: "সব দেখুন",
    justForYou: "শুধু আপনার জন্য",
    showingItems: (shown, total) => `${total}টি পণ্যের মধ্যে ${shown}টি দেখানো হচ্ছে`,
    loadMoreProducts: "আরও পণ্য দেখুন",
    loadingMore: "আরও পণ্য লোড হচ্ছে...",
    allProductsViewed: "সব পণ্য দেখা হয়ে গেছে",
    onlyLeft: (n) => `মাত্র ${n}টি বাকি`,
    soldCount: (n) => `${n} বিক্রি`,

    addToCart: "কার্টে যোগ করুন",
    buyNow: "এখনই কিনুন",
    addToWishlist: "উইশলিস্টে যোগ করুন",
    inWishlist: "উইশলিস্টে আছে ✓",
    emptyWishlist: "আপনার উইশলিস্ট খালি",
    inStock: (n) => `স্টকে আছে (${n}টি পাওয়া যাচ্ছে)`,
    outOfStock: "স্টক শেষ",
    quantity: "পরিমাণ",
    deliveryAndPayment: "ডেলিভারি ও পেমেন্ট",
    nationwideDelivery: "সারাদেশে ডেলিভারি",
    insideDhakaFee: "ঢাকার ভেতরে: ৳৬০ (১–২ দিন)",
    outsideDhakaFee: "ঢাকার বাইরে: ৳১২০ (২–৪ দিন)",
    advanceDiscountTitle: "৳৩০ তাৎক্ষণিক অগ্রিম পেমেন্ট ছাড়",
    advanceDiscountDesc:
      "বিকাশ বা নগদ অগ্রিম পেমেন্টে মোট বিলে স্বয়ংক্রিয়ভাবে ৳৩০ ছাড় পান।",
    freeCancelTitle: "১২ ঘণ্টা ফ্রি অর্ডার বাতিল",
    freeCancelDesc:
      "অর্ডার কনফার্ম হওয়ার আগে ১২ ঘণ্টার মধ্যে যেকোনো সময় নিজেই বাতিল করুন।",
    detailsAndSpecs: "পণ্যের বিবরণ ও স্পেসিফিকেশন",
    description: "বিবরণ",
    keySpecs: "মূল বৈশিষ্ট্য",
    ratingsAndReviews: "রেটিং ও যাচাইকৃত ক্রেতার রিভিউ",
    withPhotosVideos: (n) => `ছবি ও ভিডিওসহ (${n})`,
    viewAllReviews: (n) => `সব ${n}টি রিভিউ দেখুন`,
    sellerResponse: "বিক্রেতার উত্তর",
    verifiedPurchase: "যাচাইকৃত ক্রয়",
    relatedInCategory: (cat) => `${cat} ক্যাটাগরির আরও পণ্য`,
    back: "ফিরে যান",
    warrantyLabel: "ওয়ারেন্টি",
    skuLabel: "এসকেইউ (SKU)",
    fullScreen: "ফুল স্ক্রিন",
    exitFullScreen: "সাধারণ স্ক্রিন",
    watchVideoOnFacebook: "ফেসবুকে ভিডিও দেখুন",

    home: "হোম",
    filters: "ফিল্টার",
    clearAll: "সব মুছুন",
    sortRecommended: "মিশ্র / প্রস্তাবিত",
    sortTopSelling: "সর্বোচ্চ বিক্রিত",
    sortPriceAsc: "দাম: কম থেকে বেশি",
    sortPriceDesc: "দাম: বেশি থেকে কম",
    relatedResults: "সম্পর্কিত ফলাফল",
    noExactTextMatch: "হুবহু কোনো পণ্য পাওয়া যায়নি। সম্পর্কিত ফলাফল দেখানো হচ্ছে:",
    itemsFound: (shown, total) => `${total}টির মধ্যে ${shown}টি পণ্য পাওয়া গেছে`,

    shoppingCart: "শপিং কার্ট",
    emptyCartTitle: "আপনার কার্ট খালি",
    emptyCartDesc: "পণ্য যোগ করলে এখানে ডেলিভারি চার্জসহ মোট হিসাব দেখতে পাবেন।",
    deliveryLocation: "ডেলিভারি এলাকা",
    advancePaymentLabel: "বিকাশ / নগদ অগ্রিম পেমেন্ট",
    advancePaymentSub: "মোট বিলে তাৎক্ষণিক ৳৩০ ছাড় পান",
    subtotal: "সাবটোটাল",
    deliveryCharge: "ডেলিভারি চার্জ",
    advanceDiscount: "অগ্রিম পেমেন্ট ছাড়",
    grandTotal: "সর্বমোট",
    proceedCheckout: "চেকআউট করুন",
    checkout: "চেকআউট",
    continueShopping: "শপিং চালিয়ে যান",
    deliveryAddress: "ডেলিভারি ঠিকানা",
    changeAddress: "ঠিকানা পরিবর্তন",
    doneEditing: "সম্পন্ন",
    paymentMethod: "পেমেন্ট পদ্ধতি",
    cashOnDelivery: "ক্যাশ অন ডেলিভারি (COD)",
    advanceBkash: "বিকাশ অগ্রিম পেমেন্ট",
    advanceNagad: "নগদ অগ্রিম পেমেন্ট",
    orderSummary: "অর্ডারের সারসংক্ষেপ",
    placeOrder: "অর্ডার কনফার্ম করুন",
    promoPlaceholder: "কুপন কোড আছে?",
    promoApply: "প্রয়োগ",
    promoApplying: "যাচাই হচ্ছে...",
    promoRemove: "সরান",
    promoCouponDiscount: (code) => `কুপন ছাড় (${code})`,
    promoInvalid: "অকার্যকর প্রোমো কোড",
    promoExpired: "এই কুপন কোডের মেয়াদ শেষ হয়ে গেছে",
    promoLimitReached: "কুপন ব্যবহারের সীমা শেষ হয়ে গেছে",
    promoMinOrderError: (amountFormatted) =>
      `সর্বনিম্ন ${amountFormatted} অর্ডার প্রয়োজন`,
    promoAutoRemovedMinOrder: (amountFormatted) =>
      `কুপন সরানো হয়েছে: সর্বনিম্ন ${amountFormatted} অর্ডার প্রয়োজন`,

    welcomeGuest: (store) => `${store}-এ স্বাগতম`,
    signInRegister: "সাইন ইন / রেজিস্টার",
    verifiedCustomer: "যাচাইকৃত ক্রেতা অ্যাকাউন্ট",
    wishlist: "উইশলিস্ট",
    myOrders: "আমার অর্ডার",
    viewAllOrders: "সব অর্ডার দেখুন",
    statusPending12h: "পেন্ডিং (১২ ঘণ্টা)",
    statusToShip: "শিপের অপেক্ষায়",
    statusToReceive: "রিসিভের অপেক্ষায়",
    statusToReview: "রিভিউ দিন",
    statusReturns: "রিটার্ন ও বাতিল",
    statusCancellationsOnly: "বাতিল অর্ডার",
    recentlyViewed: "সম্প্রতি দেখা (Recently Viewed)",
    allOrders: "সব অর্ডার",
    noOrdersInSection: "এই বিভাগে কোনো অর্ডার নেই",
    startShopping: "শপিং শুরু করুন",
    cancelOrder: "অর্ডার বাতিল করুন",
    autoConfirmsIn: (time) => `স্বয়ংক্রিয় কনফার্ম হবে ${time} পরে`,
    cancelWindowNote:
      "অটো-কনফার্ম হওয়ার আগে ১২ ঘণ্টার মধ্যে আপনি এই অর্ডারটি বাতিল করতে পারবেন।",
    keepOrder: "অর্ডার রাখুন",
    yesCancel: "হ্যাঁ, বাতিল করুন",
    changePhoto: "ছবি পরিবর্তন করুন",
    select: "সিলেক্ট",
    cancel: "বাতিল",
    confirm: "কনফার্ম",
    selectAll: "সব সিলেক্ট",
    deselectAll: "মুছুন",
    selectedCount: (n) => `${n}টি নির্বাচিত`,
    today: "আজ",
    yesterday: "গতকাল",
    allDates: "সব তারিখ",
    filterByDate: "তারিখ অনুযায়ী ফিল্টার",
    noRecentlyViewed: "সম্প্রতি দেখা কোনো পণ্য নেই",
    noItemsOnDate: "এই তারিখে দেখা কোনো পণ্য নেই",
    deleteViewedConfirmTitle: "নির্বাচিত প্রোডাক্ট ডিলিট করবেন?",
    deleteViewedConfirmBody:
      "কনফার্ম বাটনে ক্লিক করার মাধ্যমে আপনি নির্বাচিত প্রোডাক্টগুলো স্থায়ীভাবে ডিলিট করছেন।",
    deleteOrdersConfirmTitle: "নির্বাচিত অর্ডার ডিলিট করবেন?",
    deleteOrdersConfirmBody:
      "কনফার্ম বাটনে ক্লিক করার মাধ্যমে আপনি নির্বাচিত অর্ডারগুলো স্থায়ীভাবে ডিলিট করছেন।",
    autoCleanupNote: "৩০ দিনের বেশি পুরনো আইটেম স্বয়ংক্রিয়ভাবে মুছে যায়",

    messagesTitle: "মেসেজ ও নোটিফিকেশন",
    messagesSubtitle: "অর্ডার আপডেট, ডেলিভারি বার্তা ও স্টোরের অফার",
    markAllRead: "সব পড়া হিসেবে চিহ্নিত করুন",
    tabAll: "সব",
    tabOrderUpdates: "অর্ডার আপডেট",
    tabPromos: "অফার ও অ্যালার্ট",
    noMessagesYet: "কোনো মেসেজ নেই",
    viewOrder: "অর্ডার দেখুন",
    exploreOffer: "অফার দেখুন",

    settings: "সেটিংস",
    accountInfo: "অ্যাকাউন্টের তথ্য",
    accountInfoSub: "ছবি, নাম, মোবাইল ও ইমেইল সম্পাদনা করুন",
    addressBook: "ঠিকানা বই",
    addressBookSub: "সংরক্ষিত ডেলিভারি ঠিকানা (৮ বিভাগ · ৬৪ জেলা · ৪৯৫ উপজেলা)",
    notifPrefs: "নোটিফিকেশন ও মেসেজ পছন্দ",
    notifPrefsSub: "অর্ডার অ্যালার্ট, ১২ ঘণ্টা রিমাইন্ডার ও অফার সুইচ",
    languageTitle: "ভাষা (Language)",
    accountSecurity: "অ্যাকাউন্ট নিরাপত্তা",
    accountSecuritySub: "পাসওয়ার্ড পরিবর্তন করুন",
    policiesHelp: "পলিসি ও হেল্প সেন্টার",
    policiesHelpSub: "ডেলিভারি, ১২ ঘণ্টা বাতিল ও কাস্টমার কেয়ার",
    logOut: "লগ আউট",
    saveChanges: "পরিবর্তন সংরক্ষণ করুন",
    saveAddress: "ঠিকানা সংরক্ষণ করুন",
    updatePassword: "পাসওয়ার্ড আপডেট করুন",
    preferenceSaved: "পছন্দ সংরক্ষিত হয়েছে",
    testAlert: "টেস্ট অ্যালার্ট",
    toggleOffSuppressed: "লাইভ অ্যালার্ট পেতে এই সুইচটি চালু করুন",

    deliveryZoneLabel: "ডেলিভারি জোন / এলাকা",
    standardDistrictRate: "সাধারণ জেলা ডেলিভারি রেট",

    returnAndRefundBtn: "রিটার্ন ও রিফান্ড",
    returnRequestedBadge: "রিটার্ন অনুরোধকৃত",
    returnModalTitle: "রিটার্ন ও রিফান্ড অনুরোধ",
    returnRulesHeading: "বিক্রেতার রিটার্ন ও রিফান্ড নীতিমালা",
    returnReasonLabel: "রিটার্ন / রিফান্ডের কারণ *",
    returnReasonPlaceholder:
      "সমস্যাটি স্পষ্টভাবে লিখুন (যেমন: ভাঙা পণ্য, ভুল সাইজ, ত্রুটিপূর্ণ পণ্য)...",
    returnPhotosLabel: "যাচাইকরণ ছবি (সর্বনিম্ন ২টি, সর্বোচ্চ ৪টি ছবি বাধ্যতামূলক) *",
    returnPhotosHelp:
      "পণ্যের সমস্যা ও একাধিক কোণ থেকে ২–৪টি স্পষ্ট ছবি আপলোড করুন। ছবিগুলো স্বয়ংক্রিয়ভাবে অপ্টিমাইজ হবে।",
    returnPhotosCountError:
      "জমা দেওয়ার আগে অনুগ্রহ করে কমপক্ষে ২টি এবং সর্বোচ্চ ৪টি যাচাইকরণ ছবি আপলোড করুন।",
    returnReasonError: "অনুগ্রহ করে রিটার্নের কারণ বিস্তারিত লিখুন।",
    submitReturnRequest: "রিটার্ন অনুরোধ জমা দিন",
    submittingReturnRequest: "জমা হচ্ছে...",
    returnRequestSuccess: "রিটার্ন ও রিফান্ড অনুরোধ বিক্রেতার কাছে পাঠানো হয়েছে!",
    returnRequestUpdatedSuccess: "রিটার্ন ও রিফান্ড অনুরোধ আপডেট করে পুনরায় জমা দেওয়া হয়েছে!",
    returnTypeLabel: "অনুরোধের ধরন",
    returnTypeReturn: "রিটার্ন",
    returnTypeRefund: "রিফান্ড",
    returnTypeBoth: "রিটার্ন ও রিফান্ড",
    refundMethodLabel: "রিফান্ড মাধ্যম (ঐচ্ছিক)",
    refundMethodPlaceholder: "বিকাশ / নগদ / রকেট নির্বাচন করুন",
    refundMethodOptional: "উল্লেখ নেই (ঐচ্ছিক)",
    refundAccountLabel: "রিফান্ড অ্যাকাউন্ট নম্বর (ঐচ্ছিক)",
    refundAccountPlaceholder: "যেমন: 017XXXXXXXX",
    updateAndResubmitBtn: "আপডেট ও পুনরায় জমা দিন",
    updatingReturnRequest: "পুনরায় জমা হচ্ছে...",
    needInfoPrompt:
      "বিক্রেতা অতিরিক্ত তথ্য চেয়েছেন। অনুগ্রহ করে তথ্য বা ছবি আপডেট করে আবার জমা দিন।",
    sellerNoteLabel: "বিক্রেতার নোট",
    rejectedNotePrefix: "বিক্রেতার ব্যাখ্যা",
    refundedAmountLabel: "রিফান্ড সম্পন্ন",
    refundTrxIdLabel: "TrxID",
    returnStatusPending: "পেন্ডিং",
    returnStatusNeedInfo: "তথ্য প্রয়োজন",
    returnStatusApproved: "অনুমোদিত",
    returnStatusRefunded: "রিফান্ডেড",
    returnStatusNotEligible: "প্রযোজ্য নয়",
    returnStatusRejected: "প্রত্যাখ্যাত",

    liveChatTab: "লাইভ চ্যাট",
    alertsTab: "অ্যালার্ট ও আপডেট",
    liveChatWithStore: (store) => `${store}-এর সাথে চ্যাট`,
    liveChatOnlineSub: "লাইভ স্টোর সাপোর্ট · প্রতি ৪ সেকেন্ডে আপডেট",
    liveChatPlaceholder: "বিক্রেতাকে মেসেজ লিখুন...",
    liveChatSend: "পাঠান",
    liveChatEmptyTitle: "কথোপকথন শুরু করুন",
    liveChatEmptyDesc:
      "পণ্যের তথ্য, সাইজ, স্টক বা অর্ডার সম্পর্কে প্রশ্ন করুন। বিক্রেতার উত্তর স্বয়ংক্রিয়ভাবে এখানে দেখা যাবে।",
    liveChatGuestPrompt: "বিক্রেতা উত্তর দিতে আপনার নাম ও মোবাইল নম্বর দিন:",
    liveChatYourName: "আপনার নাম",
    liveChatYourPhone: "মোবাইল (01XXXXXXXXX)",
    liveChatStartChat: "সেভ করুন",

    categoriesHeading: "ক্যাটাগরি",
    moreDepartments: "আরও বিভাগ",
    customerCare: "কাস্টমার কেয়ার",
    customerSupportHeading: "কাস্টমার সাপোর্ট",
    customerCareBtn: "কাস্টমার কেয়ার",
    whatsappBtn: "হোয়াটসঅ্যাপ",
    facebookPageBtn: "ফেসবুক পেজ",
    messengerBtn: "মেসেঞ্জার",
    emailSupportBtn: "ইমেইল সাপোর্ট",
    telegramBtn: "টেলিগ্রাম",
    liveChatBtn: "লাইভ চ্যাট",
    legalPoliciesHeading: "নীতিমালা ও শর্তাবলী",
    termsAndConditions: "শর্তাবলী (Terms & Conditions)",
    privacyPolicy: "গোপনীয়তা নীতি (Privacy Policy)",
    shippingDeliveryPolicy: "শিপিং ও ডেলিভারি নীতি",
    returnPolicy: "রিটার্ন নীতি",
    refundPolicy: "রিফান্ড নীতি",
    returnRefundPolicy: "রিটার্ন ও রিফান্ড নীতি",
    close: "বন্ধ করুন",
    allRightsReserved: "সর্বস্বত্ব সংরক্ষিত।",

    lpOrderNow: "অর্ডার করুন",
    lpOfferEndsIn: "সীমিত সময়ের অফার শেষ হতে বাকি",
    lpWhyChooseUs: "কেন এই পণ্যটি সেরা?",
    lpCustomerReviews: "যাচাইকৃত ক্রেতাদের রিভিউ",
    lpFaqTitle: "সচরাচর জিজ্ঞাসিত প্রশ্নাবলি",
    lpOrderFormTitle: "অর্ডার সম্পন্ন করতে নিচের ফর্মটি পূরণ করুন",
    lpSelectPackage: "আপনার প্যাকেজ নির্বাচন করুন",
    lpFullName: "আপনার সম্পূর্ণ নাম *",
    lpFullNamePlaceholder: "আপনার পুরো নাম লিখুন",
    lpMobileNumber: "মোবাইল নম্বর (১১ সংখ্যা) *",
    lpMobilePlaceholder: "01XXXXXXXXX",
    lpCompleteAddress: "সম্পূর্ণ ডেলিভারি ঠিকানা *",
    lpCompleteAddressPlaceholder: "বাসা, রোড, এলাকা, থানা ও জেলা লিখুন",
    lpConfirmOrderBtn: "অর্ডার কনফার্ম করুন",
    lpSubmittingOrder: "অর্ডার সাবমিট হচ্ছে...",
    lpOrderSuccessTitle: "অর্ডার সফলভাবে সম্পন্ন হয়েছে!",
    lpOrderSuccessSubtitle:
      "আপনার অর্ডারটি গ্রহণ করা হয়েছে। শীঘ্রই কনফার্মেশন ও ডেলিভারি আপডেট পাবেন।",
    lpOrderCodeLabel: "অর্ডার কোড",
    lpTrackOrder: "অর্ডার ট্র্যাক করুন",
    lpBackToStore: "মূল স্টোরে যান",
    lpNotFoundTitle: "ল্যান্ডিং পেজটি পাওয়া যায়নি বা নিষ্ক্রিয়",
    lpNotFoundDesc:
      "এই অফার পেজটি বর্তমানে সক্রিয় নেই অথবা মেয়াদ শেষ হয়েছে।",

    trackOrderNav: "অর্ডার ট্র্যাক করুন",
    trackOrderTitle: "আপনার অর্ডার ট্র্যাক করুন",
    trackOrderSubtitle:
      "অর্ডারের সর্বশেষ অবস্থা জানতে অর্ডার কোড এবং মোবাইল নম্বর দিন।",
    trackOrderCodeLabel: "অর্ডার কোড *",
    trackOrderCodePlaceholder: "যেমন: ORD-508005",
    trackOrderPhoneLabel: "মোবাইল নম্বর *",
    trackOrderPhonePlaceholder: "01XXXXXXXXX",
    trackOrderSubmitBtn: "অর্ডার ট্র্যাক করুন",
    trackOrderSearching: "অর্ডার খোঁজা হচ্ছে...",
    trackOrderNotFound:
      "কোনো মিল পাওয়া যায়নি। অনুগ্রহ করে অর্ডার কোড ও মোবাইল নম্বর আবার যাচাই করুন।",
    trackOrderRequiredFields:
      "অনুগ্রহ করে অর্ডার কোড এবং মোবাইল নম্বর উভয়ই লিখুন।",
    trackOrderStepPending: "পেন্ডিং",
    trackOrderStepConfirmed: "কনফার্মড",
    trackOrderStepPacked: "প্যাকড",
    trackOrderStepShipped: "শিপড",
    trackOrderStepDelivered: "ডেলিভারড",
    trackOrderCancelledTitle: "এই অর্ডারটি বাতিল করা হয়েছে",
    trackOrderReturnedTitle: "এই অর্ডারটি রিটার্ন করা হয়েছে",
    trackOrderItemsHeading: "অর্ডারকৃত পণ্যসমূহ",
    trackOrderDeliveryHeading: "ডেলিভারি ও পেমেন্টের তথ্য",
    trackOrderAnotherBtn: "অন্য অর্ডার ট্র্যাক করুন",

    deleteReview: "মুছুন",
    deleteReviewConfirmTitle: "রিভিউটি ডিলিট করবেন?",
    deleteReviewConfirmBody:
      "এতে আপনার রিভিউ এবং যুক্ত করা ছবি বা ভিডিও স্থায়ীভাবে মুছে যাবে।",
    cancelReturnRequest: "অনুরোধ বাতিল করুন",
    deleteReturnConfirmTitle: "রিটার্ন অনুরোধ বাতিল করবেন?",
    deleteReturnConfirmBody:
      "এতে আপনার রিটার্ন/রিফান্ড অনুরোধ এবং আপলোড করা ছবিগুলো স্থায়ীভাবে মুছে যাবে।",
    clearReadAlerts: "পড়া অ্যালার্ট মুছুন",
    deleteAlertLabel: "অ্যালার্ট মুছুন",
    deleteMessageBtn: "মুছুন",
    deleteMessageConfirmTitle: "মেসেজটি ডিলিট করবেন?",
    deleteMessageConfirmBody:
      "এটি আপনার চ্যাট থেকে স্থায়ীভাবে মুছে ফেলা হবে।",
    deleteAccountTitle: "অ্যাকাউন্ট ও ডেটা ডিলিট করুন",
    deleteAccountDesc:
      "এই স্টোর থেকে আপনার প্রোফাইল ছবি, কাস্টমার তথ্য, চ্যাট ইতিহাস ও নোটিফিকেশন স্থায়ীভাবে মুছে ফেলা হবে।",
    deleteAccountBtn: "আমার অ্যাকাউন্ট ও ডেটা ডিলিট করুন",
    deleteAccountConfirmTitle: "স্থায়ীভাবে অ্যাকাউন্ট ডিলিট করবেন?",
    deleteAccountConfirmBody:
      "এই কাজটি আর ফিরিয়ে নেওয়া যাবে না। আপনার প্রোফাইল ছবি, সংরক্ষিত তথ্য, লাইভ চ্যাট মেসেজ এবং নোটিফিকেশন স্থায়ীভাবে মুছে ফেলা হবে।",
    deleteAccountConfirmBtn: "হ্যাঁ, স্থায়ীভাবে ডিলিট করুন",
    deletingLabel: "মুছে ফেলা হচ্ছে...",
    returnEligibleBadgeTitle: "রিটার্ন ও রিফান্ড সুরক্ষা",
    returnEligibleBadgeDesc:
      "ডেলিভারির পর স্টোরের নীতিমালা অনুযায়ী রিটার্ন বা রিফান্ডের সুবিধা রয়েছে।",
    clearAllNotifications: "সব মুছুন",
    clearAllNotifsConfirmTitle: "সব নোটিফিকেশন মুছবেন?",
    clearAllNotifsConfirmBody:
      "এতে আপনার সব নোটিফিকেশন স্থায়ীভাবে মুছে যাবে।",
    visualAndKeywordMatches: "ভিজ্যুয়াল ও কীওয়ার্ড মিল",
    topMatchPrefix: "সেরা মিল:",
  },
};

export function getTranslations(lang: AppLanguage): TranslationDictionary {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}

export function getCategoryLabel(cat: CategoryId, _lang: AppLanguage): string {
  return cat;
}
