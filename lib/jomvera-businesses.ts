export type BusinessCategoryId =
  | "food"
  | "fashion"
  | "beauty"
  | "electronics"
  | "transport"
  | "accommodation"
  | "photography"
  | "education_training"
  | "retail";

export type AdFormat =
  | "sponsored_post"
  | "featured_business"
  | "promotional_video"
  | "campus_campaign"
  | "event_promotion";

export interface BusinessCategory {
  id: BusinessCategoryId;
  label: string;
  emoji: string;
}

export interface BusinessProduct {
  id: string;
  name: string;
  price: string;
  description: string;
}

export interface BusinessUpdate {
  id: string;
  content: string;
  createdAt: string;
  isPromoted?: boolean;
}

export interface BusinessGalleryItem {
  id: string;
  type: "image" | "video";
  url: string;
  caption?: string;
}

export interface BusinessProfile {
  id: string;
  slug: string;
  name: string;
  category: BusinessCategoryId;
  categoryLabel: string;
  businessType: "Local Business" | "Corporate Brand";
  description: string;
  logoUrl: string;
  coverUrl: string;
  campus: string;
  location: string;
  phone: string;
  whatsappNumber: string;
  operatingHours: string;
  promoOffer?: string;
  isFeatured?: boolean;
  isVerified?: boolean;
  followersCount: number;
  enquiriesCount: number;
  rating: number;
  products: BusinessProduct[];
  galleryImages: string[];
  galleryMedia?: BusinessGalleryItem[];
  promoVideoUrl?: string;
  updates: BusinessUpdate[];
}

export type CampusEventCategory =
  | "Concert"
  | "Student Party"
  | "Technology Event"
  | "Hackathon"
  | "Career Fair"
  | "Seminar"
  | "Entrepreneurship"
  | "Fashion Show";

export interface CampusEventItem {
  id: string;
  title: string;
  category: CampusEventCategory;
  emoji: string;
  organizer: string;
  campus: string;
  venue: string;
  dateLabel: string;
  ticketPrice: string;
  description: string;
  imageUrl: string;
  registrationUrl: string;
  isSponsored?: boolean;
  attendeesCount: number;
}

export interface TrendingPlace {
  id: string;
  name: string;
  campus: string;
  tag: string;
  checkIns: number;
  linkedBusinessSlug?: string;
}

export const BUSINESS_CATEGORIES: BusinessCategory[] = [
  { id: "food", label: "Food & Restaurants", emoji: "🍲" },
  { id: "fashion", label: "Fashion & Clothing", emoji: "👗" },
  { id: "beauty", label: "Beauty & Personal Care", emoji: "💈" },
  { id: "electronics", label: "Electronics & Gadgets", emoji: "📱" },
  { id: "transport", label: "Transport & Delivery", emoji: "🛵" },
  { id: "accommodation", label: "Accommodation & Hostels", emoji: "🏠" },
  { id: "photography", label: "Photography & Creative", emoji: "📸" },
  { id: "education_training", label: "Education & Training", emoji: "💻" },
  { id: "retail", label: "Retail & Shopping", emoji: "🛍️" },
];

export const INITIAL_BUSINESSES: BusinessProfile[] = [
  {
    id: "biz-1",
    slug: "mama-put-campus-kitchen",
    name: "Bukka Express & Grill",
    category: "food",
    categoryLabel: "Food & Restaurants",
    businessType: "Local Business",
    description:
      "Hot smoky jollof, suya bowls, and late-night exam fuel delivered straight to hostels in 20 minutes.",
    logoUrl:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80",
    campus: "UNILAG",
    location: "New Hall Food Court, Akoka, Lagos",
    phone: "+234 803 111 2233",
    whatsappNumber: "2348031112233",
    operatingHours: "Mon–Sun · 7:30 AM – 11:30 PM",
    promoOffer: "15% Student Meal Pass on orders over ₦3,500",
    isFeatured: true,
    isVerified: true,
    followersCount: 4210,
    enquiriesCount: 980,
    rating: 4.9,
    products: [
      {
        id: "p1",
        name: "Smoky Jollof + Peppered Chicken Bowl",
        price: "₦3,200",
        description: "Generous student bowl with plantain & coleslaw.",
      },
      {
        id: "p2",
        name: "Night Study Shawarma Combo",
        price: "₦2,800",
        description: "Double sausage beef shawarma + chilled zobo.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
    ],
    promoVideoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    updates: [
      {
        id: "bu-1",
        content:
          "Exam week midnight delivery is LIVE until 11:30 PM for Moremi, Jaja & Biobaku halls!",
        createdAt: "25m ago",
        isPromoted: true,
      },
    ],
  },
  {
    id: "biz-2",
    slug: "paygrid-student-fintech",
    name: "PayGrid Student",
    category: "electronics",
    categoryLabel: "Electronics & Gadgets",
    businessType: "Corporate Brand",
    description:
      "Zero-fee campus transfers, instant virtual dollar cards for course certifications, and student cashback on data bundles.",
    logoUrl:
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80",
    campus: "Pan-African Campuses",
    location: "Victoria Island, Lagos · Nationwide Campus Hubs",
    phone: "+234 700 729 4743",
    whatsappNumber: "2347007294743",
    operatingHours: "24/7 App Support",
    promoOffer: "₦1,500 Instant Welcome Bonus for verified .edu / student IDs",
    isFeatured: true,
    isVerified: true,
    followersCount: 18400,
    enquiriesCount: 3420,
    rating: 4.8,
    products: [
      {
        id: "p3",
        name: "PayGrid Virtual USD Card",
        price: "Free Setup",
        description: "Pay for AWS, Figma, Coursera, and scholarship fees.",
      },
      {
        id: "p4",
        name: "Campus Cashback Data Bundles",
        price: "5% Off",
        description: "Discounted MTN, Airtel & Telecel student data plans.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80",
    ],
    promoVideoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    updates: [
      {
        id: "bu-2",
        content:
          "Sponsored Campus Campaign: Get ₦1,500 bonus + zero transfer fees across UNILAG, UNN, OAU & Legon.",
        createdAt: "1h ago",
        isPromoted: true,
      },
    ],
  },
  {
    id: "biz-3",
    slug: "loom-and-lagos-fashion",
    name: "Loom & Lagos Studio",
    category: "fashion",
    categoryLabel: "Fashion & Clothing",
    businessType: "Local Business",
    description:
      "Contemporary Afro-streetwear, custom varsity jackets, and tailored two-piece sets designed for students and young creatives.",
    logoUrl:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1483985988635-76728e1935b8?auto=format&fit=crop&w=1200&q=80",
    campus: "UNN",
    location: "Odim Gate Plaza, Nsukka",
    phone: "+234 809 444 7788",
    whatsappNumber: "2348094447788",
    operatingHours: "Mon–Sat · 9:00 AM – 7:00 PM",
    promoOffer: "20% off graduation & dinner outfits this month",
    isFeatured: false,
    isVerified: true,
    followersCount: 2890,
    enquiriesCount: 512,
    rating: 4.9,
    products: [
      {
        id: "p5",
        name: "Campus Varsity Oversized Tee",
        price: "₦14,500",
        description: "280gsm heavyweight cotton, breathable fit.",
      },
      {
        id: "p6",
        name: "Two-Piece Linen Dinner Set",
        price: "₦32,000",
        description: "Custom measurements ready in 72 hours.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1483985988635-76728e1935b8?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [
      {
        id: "bu-3",
        content: "New campus lookbook out now! Tap WhatsApp to book fittings.",
        createdAt: "3h ago",
      },
    ],
  },
  {
    id: "biz-4",
    slug: "fadehouse-barbers-salon",
    name: "FadeHouse Cuts & Locs",
    category: "beauty",
    categoryLabel: "Beauty & Personal Care",
    businessType: "Local Business",
    description:
      "Precision fades, locs retwist, braiding, and skincare grooming right beside campus gate—walk-ins & WhatsApp bookings welcome.",
    logoUrl:
      "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1200&q=80",
    campus: "UNILAG",
    location: "14 University Road, Akoka",
    phone: "+234 802 555 9012",
    whatsappNumber: "2348025559012",
    operatingHours: "Tue–Sun · 9:00 AM – 9:00 PM",
    promoOffer: "Freshers Friday Cut + Beard Trim for ₦3,000",
    isVerified: true,
    followersCount: 1940,
    enquiriesCount: 410,
    rating: 4.8,
    products: [
      {
        id: "p7",
        name: "Signature Skin Fade & Enhancement",
        price: "₦3,500",
        description: "Includes hot towel & scalp massage.",
      },
      {
        id: "p8",
        name: "Locs Detox & Retwist",
        price: "₦8,000",
        description: "Natural oils, neat parting, and styling.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
  {
    id: "biz-5",
    slug: "swiftdrop-campus-dispatch",
    name: "SwiftDrop & Wash Laundry + Dispatch",
    category: "transport",
    categoryLabel: "Transport & Delivery",
    businessType: "Local Business",
    description:
      "Same-day campus parcel dispatch, hostel pickup laundry wash-and-fold, and inter-hostel errands on reliable bikes.",
    logoUrl:
      "https://images.unsplash.com/photo-1526367790999-0150786686a2?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80",
    campus: "Univ. of Ghana",
    location: "Pentagon Gate & Akuafo Annex, Legon",
    phone: "+233 24 555 8899",
    whatsappNumber: "233245558899",
    operatingHours: "Mon–Sat · 8:00 AM – 8:00 PM",
    promoOffer: "First 2 campus parcel deliveries 50% off",
    isVerified: false,
    followersCount: 1320,
    enquiriesCount: 380,
    rating: 4.7,
    products: [
      {
        id: "p9",
        name: "Same-Day Campus Dispatch",
        price: "GH₵ 25 / ₦1,500",
        description: "Pickup and drop-off within 45 minutes.",
      },
      {
        id: "p10",
        name: "Weekly Student Laundry Bag (15 items)",
        price: "₦4,500",
        description: "Washed, pressed, folded, and delivered to your room.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
  {
    id: "biz-6",
    slug: "haven-student-residences",
    name: "Emerald Crest Student Hostel",
    category: "accommodation",
    categoryLabel: "Accommodation & Hostels",
    businessType: "Local Business",
    description:
      "24/7 solar-backed power, fiber Wi-Fi study lounge, CCTV security, and ensuite student rooms 4 minutes from main campus.",
    logoUrl:
      "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80",
    campus: "UNILAG",
    location: "St. Finbarr's Road, Akoka",
    phone: "+234 805 222 6644",
    whatsappNumber: "2348052226644",
    operatingHours: "Mon–Sat · 8:00 AM – 6:00 PM (Viewing)",
    promoOffer: "Free High-Speed Wi-Fi for early-bird academic year bookings",
    isFeatured: true,
    isVerified: true,
    followersCount: 3150,
    enquiriesCount: 740,
    rating: 4.8,
    products: [
      {
        id: "p11",
        name: "2-Man Ensuite Shared Suite",
        price: "₦350,000 / session",
        description: "Includes inverter backup, study desk, and water.",
      },
      {
        id: "p12",
        name: "Single Executive Studio",
        price: "₦620,000 / session",
        description: "Private kitchenette, AC, and dedicated Wi-Fi router.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
  {
    id: "biz-7",
    slug: "lenscraft-campus-studio",
    name: "LensCraft Photography & Reels",
    category: "photography",
    categoryLabel: "Photography & Creative",
    businessType: "Local Business",
    description:
      "Convocation portraits, LinkedIn headshots, brand lookbooks, and event recap reels shot on 4K cinema cameras.",
    logoUrl:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1200&q=80",
    campus: "UNN",
    location: "Student Union Arcade, Nsukka",
    phone: "+234 812 333 4455",
    whatsappNumber: "2348123334455",
    operatingHours: "Mon–Sat · 9:00 AM – 6:30 PM",
    promoOffer: "₦12,000 Graduation Shoot Bundle (10 edited portraits)",
    isVerified: true,
    followersCount: 2450,
    enquiriesCount: 620,
    rating: 4.9,
    products: [
      {
        id: "p13",
        name: "LinkedIn & Scholarship Headshot Pack",
        price: "₦8,500",
        description: "5 retouched studio portraits delivered same day.",
      },
      {
        id: "p14",
        name: "Brand Promo Video Reel (60s)",
        price: "₦35,000",
        description: "4K shoot, color grading & trending audio edit.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
  {
    id: "biz-8",
    slug: "codebridge-tech-academy",
    name: "CodeBridge Campus Academy",
    category: "education_training",
    categoryLabel: "Education & Training",
    businessType: "Local Business",
    description:
      "Weekend React, UI/UX, Data Science, and IELTS prep cohorts built for university schedules with internship placement support.",
    logoUrl:
      "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
    campus: "ABU Zaria",
    location: "Samaru Tech Hub & Live Online",
    phone: "+234 807 999 1122",
    whatsappNumber: "2348079991122",
    operatingHours: "Mon–Sat · 9:00 AM – 6:00 PM",
    promoOffer: "Free Saturday Python & UI/UX intro workshop",
    isVerified: true,
    followersCount: 3890,
    enquiriesCount: 890,
    rating: 4.8,
    products: [
      {
        id: "p15",
        name: "8-Week Full-Stack Bootcamp",
        price: "₦45,000",
        description: "Weekend live classes + 2 portfolio projects.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
  {
    id: "biz-9",
    slug: "campusmart-gadgets-retail",
    name: "CampusMart Gadgets & Essentials",
    category: "retail",
    categoryLabel: "Retail & Shopping",
    businessType: "Corporate Brand",
    description:
      "Verified UK-used laptops, power banks, ring lights, study lamps, and dorm essentials with 6-month student warranty.",
    logoUrl:
      "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      "https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=1200&q=80",
    campus: "UNILAG",
    location: "Yaba Tech Plaza & Nationwide Delivery",
    phone: "+234 818 777 3344",
    whatsappNumber: "2348187773344",
    operatingHours: "Mon–Sat · 9:00 AM – 7:00 PM",
    promoOffer: "Free laptop backpack + wireless mouse with any MacBook/ThinkPad",
    isVerified: true,
    followersCount: 6120,
    enquiriesCount: 1540,
    rating: 4.8,
    products: [
      {
        id: "p16",
        name: "Creator Ring Light + Tripod Kit",
        price: "₦24,000",
        description: "14-inch bi-color LED + phone clip.",
      },
      {
        id: "p17",
        name: "20,000mAh Fast-Charge Power Bank",
        price: "₦19,500",
        description: "Built for lecture halls & exam season.",
      },
    ],
    galleryImages: [
      "https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=900&q=80",
    ],
    updates: [],
  },
];

export const INITIAL_CAMPUS_EVENTS: CampusEventItem[] = [
  {
    id: "evt-1",
    title: "AfroCampus Tech & AI Hackathon 2026",
    category: "Hackathon",
    emoji: "⚡",
    organizer: "PayGrid & UNILAG Tech Society",
    campus: "UNILAG",
    venue: "J.F. Ade Ajayi Auditorium, Akoka",
    dateLabel: "Sat, Dec 19 · 9:00 AM",
    ticketPrice: "Free Entry (₦1.5M Prize Pool)",
    description:
      "36-hour student hackathon building campus fintech, AI study assistants, and creator monetization tools. Free meals, swag & internship interviews.",
    imageUrl:
      "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1000&q=80",
    registrationUrl: "https://jomvera.vercel.app/events/afrocampus-hackathon",
    isSponsored: true,
    attendeesCount: 640,
  },
  {
    id: "evt-2",
    title: "Lagos Campus Homecoming Concert & Party",
    category: "Concert",
    emoji: "🎤",
    organizer: "VibeCheck Campus Live",
    campus: "UNILAG",
    venue: "Indoor Sports Complex, Lagos",
    dateLabel: "Fri, Dec 18 · 6:00 PM",
    ticketPrice: "₦4,000 Early Bird",
    description:
      "Headline student artists, DJ battle, pop-up food village, and streetwear runway segment.",
    imageUrl:
      "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1000&q=80",
    registrationUrl: "https://jomvera.vercel.app/events/campus-homecoming",
    isSponsored: true,
    attendeesCount: 1420,
  },
  {
    id: "evt-3",
    title: "Pan-African Graduate Career Fair & CV Clinic",
    category: "Career Fair",
    emoji: "💼",
    organizer: "Jomvera Careers & Partner Employers",
    campus: "UNN",
    venue: "Princess Alexandra Auditorium + Virtual",
    dateLabel: "Wed, Dec 16 · 10:00 AM",
    ticketPrice: "Free with Student ID",
    description:
      "Meet 25+ hiring teams offering $500/mo remote internships, graduate trainee tracks, and portfolio reviews.",
    imageUrl:
      "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1000&q=80",
    registrationUrl: "https://jomvera.vercel.app/events/graduate-career-fair",
    attendeesCount: 890,
  },
  {
    id: "evt-4",
    title: "Loom & Lagos Streetwear Fashion Show",
    category: "Fashion Show",
    emoji: "✨",
    organizer: "Loom & Lagos Studio",
    campus: "Univ. of Ghana",
    venue: "Legon Botanical Pavilion, Accra",
    dateLabel: "Sat, Dec 26 · 5:00 PM",
    ticketPrice: "Free RSVP",
    description:
      "Campus designers, student models, creator video booths, and live merch drops.",
    imageUrl:
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1000&q=80",
    registrationUrl: "https://jomvera.vercel.app/events/loom-fashion-show",
    attendeesCount: 510,
  },
  {
    id: "evt-5",
    title: "Student Founders & Grant Readiness Seminar",
    category: "Entrepreneurship",
    emoji: "🚀",
    organizer: "Kolawole Youth Enterprise Fund",
    campus: "ABU Zaria",
    venue: "Assembly Hall & Livestream",
    dateLabel: "Thu, Dec 17 · 12:00 PM",
    ticketPrice: "Free",
    description:
      "Learn how to structure your campus side hustle to win ₦300k–₦2M non-repayable business grants.",
    imageUrl:
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80",
    registrationUrl: "https://jomvera.vercel.app/events/founders-seminar",
    attendeesCount: 430,
  },
];

export const TRENDING_PLACES: TrendingPlace[] = [
  {
    id: "tp-1",
    name: "New Hall Food Court",
    campus: "UNILAG",
    tag: "Food & Late-Night Spot",
    checkIns: 1420,
    linkedBusinessSlug: "mama-put-campus-kitchen",
  },
  {
    id: "tp-2",
    name: "Odim Gate Creative Plaza",
    campus: "UNN",
    tag: "Fashion & Photo Studios",
    checkIns: 860,
    linkedBusinessSlug: "loom-and-lagos-fashion",
  },
  {
    id: "tp-3",
    name: "Pentagon Study & Delivery Hub",
    campus: "Univ. of Ghana",
    tag: "Errands & Meetups",
    checkIns: 710,
    linkedBusinessSlug: "swiftdrop-campus-dispatch",
  },
];
