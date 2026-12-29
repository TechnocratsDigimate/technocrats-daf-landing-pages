// Called only after a successful, consented enquiry. No agency or qualification
// data belongs in Pixel matching. Do not infer a person's location from an agency.
export async function agencyMatch(email: string, name: string) {
  const address = email.trim().toLowerCase();
  if (!address || !globalThis.crypto?.subtle) return null;
  const parts = name.trim().toLowerCase().split(/\s+/);
  const clean = (part: string) => part.normalize("NFC").replace(/[^\p{L}\p{M}]/gu, "");
  const first = clean(parts[0]);
  const last = parts.length > 1 ? clean(parts[parts.length - 1]) : "";
  async function hash(value: string) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  }
  try {
    return { em: await hash(address), ...(first && { fn: await hash(first) }), ...(last && { ln: await hash(last) }) };
  } catch { return null; }
}
