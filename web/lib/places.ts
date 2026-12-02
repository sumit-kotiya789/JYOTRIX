// Display label for a GeoNames place in the UI language (Hindi names fall back to English).
type PlaceNames = {
  name: string;
  nameHi: string | null;
  admin1: string | null;
  admin1Hi: string | null;
  country: string;
};

export function placeLabel(p: PlaceNames, locale: string) {
  const region = new Intl.DisplayNames([locale], { type: "region" }).of(p.country) ?? p.country;
  const hi = locale === "hi";
  return [hi ? (p.nameHi ?? p.name) : p.name, hi ? (p.admin1Hi ?? p.admin1) : p.admin1, region]
    .filter(Boolean)
    .join(", ");
}
