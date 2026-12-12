/**
 * Verified corporate and contact details. Every value here has a recorded
 * source; nothing is added without one. Sources are in the private evidence
 * repository (COMPANY-DETAILS.md).
 *
 * - Legal name, CIN and registered office: MCA Certificate of Incorporation,
 *   30 March 2024 (SRN AA7146489). Status Active on MCA, confirmed by the founder.
 * - US line: KrispCall purchase confirmation for the Technocrats Digimate
 *   workspace, 27 Nov 2026 (US local number).
 * - WhatsApp: the existing production number.
 *
 * GST registration is cancelled and being regularised, so no GSTIN is shown.
 * No other entity, office or country registration is claimed.
 */
export const COMPANY = {
  brand: "Technocrats Digimate",
  legalName: "Technocrats Digimate Private Limited",
  cin: "U73100HR2024PTC120278",
  registeredOffice:
    "B6/1282/A-9 Inderlok, Street Opp. Gaba Hospital, Bhatia Nagar, Jagadhri, Yamuna Nagar 135001, Haryana, India",
  email: "info@technocratsdigimate.com",
  usPhone: { display: "+1 (863) 302-9228", tel: "+18633029228" },
  whatsapp: { display: "+91 94677 44000", href: "https://wa.me/919467744000", tel: "+919467744000" },
} as const;
