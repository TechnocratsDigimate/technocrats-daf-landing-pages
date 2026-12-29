// HTML pattern uses Unicode sets. Keep this valid in both a browser and the API.
export const agencyWebsitePattern = String.raw`(?:[Hh][Tt][Tt][Pp][Ss]?://)?(?:[a-zA-Z0-9](?:[a-zA-Z0-9\x2d]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}(?:[\/?#]\S*)?`;

const pattern = new RegExp("^(?:" + agencyWebsitePattern + ")$", "u");
export function validAgencyWebsite(value: unknown) {
  return typeof value === "string" && value.length <= 160 && pattern.test(value);
}
