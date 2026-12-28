/**
 * Verified, distinct real high-resolution banner photographs for every Jomvera
 * scholarship & opportunity slug (all verified HTTP 200 image/jpeg or local).
 */
export const SCHOLARSHIP_PHOTO_BY_SLUG: Record<string, string> = {
  "chevening-scholarship":
    "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=85",
  "commonwealth-masters-scholarship":
    "https://images.unsplash.com/photo-1580537659466-0a9bfa916a54?auto=format&fit=crop&w=1200&q=85",
  "daad-epos-scholarship":
    "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1200&q=85",
  "erasmus-mundus-joint-masters":
    "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=85",
  "fulbright-foreign-student":
    "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85",
  "canada-scholarship":
    "https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=1200&q=85",
  "mtn-foundation-scholarship":
    "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85",
  "nlng-undergraduate-scholarship":
    "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=85",
  "ptdf-overseas-scholarship":
    "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&q=85",
  "shell-spdc-scholarship":
    "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=1200&q=85",
  "mastercard-foundation-scholars": "/images/students-reading-together.jpg",
  "tony-elumelu-entrepreneurship":
    "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=85",
  "hult-prize-campus":
    "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=1200&q=85",
  "startup-competition":
    "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=1200&q=85",
  "remote-swe-internship":
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85",
  "graphic-design-contract":
    "https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=1200&q=85",
  "founder-networking":
    "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=85",
  "free-certification":
    "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=85",
  "international-exchange":
    "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=85",
  "small-business-grant":
    "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85",
};

export function resolveScholarshipCardPhoto(params: {
  slug?: string | null;
  title?: string | null;
  location?: string | null;
  sponsor?: string | null;
}): string {
  const slugKey = (params.slug || "").trim().toLowerCase();
  if (slugKey && SCHOLARSHIP_PHOTO_BY_SLUG[slugKey]) {
    return SCHOLARSHIP_PHOTO_BY_SLUG[slugKey];
  }

  const hay = [params.title, params.location, params.sponsor]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/chevening|london/.test(hay)) return SCHOLARSHIP_PHOTO_BY_SLUG["chevening-scholarship"];
  if (/commonwealth|oxford|cambridge|\buk\b|united kingdom/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["commonwealth-masters-scholarship"];
  if (/daad|germany|berlin|munich/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["daad-epos-scholarship"];
  if (/erasmus|europe|paris|france/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["erasmus-mundus-joint-masters"];
  if (/fulbright|\busa\b|united states|america/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["fulbright-foreign-student"];
  if (/canada|toronto|mcgill/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["canada-scholarship"];
  if (/ptdf|petroleum|oil/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["ptdf-overseas-scholarship"];
  if (/shell|energy|power|renewable/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["shell-spdc-scholarship"];
  if (/nlng|lng|science|lab/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["nlng-undergraduate-scholarship"];
  if (/mtn/.test(hay)) return SCHOLARSHIP_PHOTO_BY_SLUG["mtn-foundation-scholarship"];
  if (/mastercard/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["mastercard-foundation-scholars"];
  if (/elumelu|tef/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["tony-elumelu-entrepreneurship"];
  if (/hult|pitch/.test(hay)) return SCHOLARSHIP_PHOTO_BY_SLUG["hult-prize-campus"];
  if (/startup|founder|venture/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["startup-competition"];
  if (/software|remote|intern|tech|coding|engineer/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["remote-swe-internship"];
  if (/design|graphic|creative/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["graphic-design-contract"];
  if (/mixer|network/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["founder-networking"];
  if (/certif|course|bootcamp/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["free-certification"];
  if (/exchange|mobility/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["international-exchange"];
  if (/small business|micro.?grant|sme/.test(hay))
    return SCHOLARSHIP_PHOTO_BY_SLUG["small-business-grant"];

  return "/images/students-reading-together.jpg";
}
