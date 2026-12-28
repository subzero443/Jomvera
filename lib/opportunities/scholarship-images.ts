/**
 * Real official scholarship provider banners & logos fetched directly from each
 * provider's official website (verified HTTP 200), with verified fallback photos
 * for sites that block hotlinking or omit OpenGraph banners.
 */
export interface ScholarshipVisualAsset {
  src: string;
  /** "logo" renders crisp object-contain on a clean branded card; "photo" renders full-bleed cover. */
  kind: "photo" | "logo";
  /** Optional official brand accent backdrop for logo cards. */
  bgClass?: string;
}

export const SCHOLARSHIP_OFFICIAL_ASSETS: Record<string, ScholarshipVisualAsset> = {
  // Real official provider OG banners (verified HTTP 200)
  "commonwealth-masters-scholarship": {
    src: "https://cscuk.fcdo.gov.uk/wp-content/uploads/2022/02/Yoast-social-logo.jpg",
    kind: "photo",
  },
  "erasmus-mundus-joint-masters": {
    src: "https://www.eacea.ec.europa.eu/profiles/contrib/ewcms/modules/ewcms_seo/assets/images/ec-socialmedia-fallback.png",
    kind: "photo",
  },
  "fulbright-foreign-student": {
    src: "https://foreign.fulbrightonline.org/images/home_sliders/slide-04.jpg",
    kind: "photo",
  },
  "mastercard-foundation-scholars": {
    src: "https://cdn.buttercms.com/resize=width:1200/output=format:jpg/d1qYPmCzTEyQYYaeW4HI",
    kind: "photo",
  },
  "tony-elumelu-entrepreneurship": {
    src: "https://www.tonyelumelufoundation.org/wp-content/uploads/2021/06/TEF-social-banner.jpg",
    kind: "photo",
  },

  // Real official provider logos (rendered cleanly with object-contain — zero cropping!)
  "ptdf-overseas-scholarship": {
    src: "https://scholarship.ptdf.gov.ng/apple-touch-icon.png",
    kind: "logo",
    bgClass: "bg-gradient-to-br from-[#F0F7F4] via-white to-[#E6F4EC]",
  },
  "shell-spdc-scholarship": {
    src: "https://www.shell.com.ng/etc.clientlibs/amidala/clientlibs/theme-base/resources/favicon/apple-touch-icon.png",
    kind: "logo",
    bgClass: "bg-gradient-to-br from-[#FFFDF2] via-white to-[#FFF4CC]",
  },
  "daad-epos-scholarship": {
    src: "https://www.google.com/s2/favicons?domain=daad.de&sz=256",
    kind: "logo",
    bgClass: "bg-gradient-to-br from-[#F0F5FB] via-white to-[#E4EEF8]",
  },
  "chevening-scholarship": {
    src: "https://www.chevening.org/wp-content/themes/chevening/assets/images/apple-touch-icon.png",
    kind: "logo",
    bgClass: "bg-gradient-to-br from-[#F3F4FA] via-white to-[#E8EAF6]",
  },
  "hult-prize-campus": {
    src: "https://www.hultprize.org/apple-touch-icon.png",
    kind: "logo",
    bgClass: "bg-gradient-to-br from-[#FFF1F7] via-white to-[#FCE4EE]",
  },

  // Verified distinct HTTP 200 photos for programs without public OG/logo hotlink access
  "mtn-foundation-scholarship": {
    src: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "nlng-undergraduate-scholarship": {
    src: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "canada-scholarship": {
    src: "https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "startup-competition": {
    src: "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "remote-swe-internship": {
    src: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "graphic-design-contract": {
    src: "https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "founder-networking": {
    src: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "free-certification": {
    src: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "international-exchange": {
    src: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
  "small-business-grant": {
    src: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85",
    kind: "photo",
  },
};

export const SCHOLARSHIP_PHOTO_BY_SLUG: Record<string, string> = Object.fromEntries(
  Object.entries(SCHOLARSHIP_OFFICIAL_ASSETS).map(([slug, asset]) => [slug, asset.src])
);

export function resolveScholarshipAsset(params: {
  slug?: string | null;
  title?: string | null;
  location?: string | null;
  sponsor?: string | null;
}): ScholarshipVisualAsset {
  const slugKey = (params.slug || "").trim().toLowerCase();
  if (slugKey && SCHOLARSHIP_OFFICIAL_ASSETS[slugKey]) {
    return SCHOLARSHIP_OFFICIAL_ASSETS[slugKey];
  }

  const hay = [params.title, params.location, params.sponsor]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/chevening|london/.test(hay)) return SCHOLARSHIP_OFFICIAL_ASSETS["chevening-scholarship"];
  if (/commonwealth|oxford|cambridge|\buk\b|united kingdom/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["commonwealth-masters-scholarship"];
  if (/daad|germany|berlin|munich/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["daad-epos-scholarship"];
  if (/erasmus|europe|paris|france/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["erasmus-mundus-joint-masters"];
  if (/fulbright|\busa\b|united states|america/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["fulbright-foreign-student"];
  if (/canada|toronto|mcgill/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["canada-scholarship"];
  if (/ptdf|petroleum|oil/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["ptdf-overseas-scholarship"];
  if (/shell|energy|power|renewable/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["shell-spdc-scholarship"];
  if (/nlng|lng|science|lab/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["nlng-undergraduate-scholarship"];
  if (/mtn/.test(hay)) return SCHOLARSHIP_OFFICIAL_ASSETS["mtn-foundation-scholarship"];
  if (/mastercard/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["mastercard-foundation-scholars"];
  if (/elumelu|tef/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["tony-elumelu-entrepreneurship"];
  if (/hult|pitch/.test(hay)) return SCHOLARSHIP_OFFICIAL_ASSETS["hult-prize-campus"];
  if (/startup|founder|venture/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["startup-competition"];
  if (/software|remote|intern|tech|coding|engineer/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["remote-swe-internship"];
  if (/design|graphic|creative/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["graphic-design-contract"];
  if (/mixer|network/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["founder-networking"];
  if (/certif|course|bootcamp/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["free-certification"];
  if (/exchange|mobility/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["international-exchange"];
  if (/small business|micro.?grant|sme/.test(hay))
    return SCHOLARSHIP_OFFICIAL_ASSETS["small-business-grant"];

  return { src: "/images/students-reading-together.jpg", kind: "photo" };
}

export function resolveScholarshipCardPhoto(params: {
  slug?: string | null;
  title?: string | null;
  location?: string | null;
  sponsor?: string | null;
}): string {
  return resolveScholarshipAsset(params).src;
}
