import { COMPANY } from "@/lib/site/company";

export function GET() {
  return new Response([
    "BEGIN:VCARD", "VERSION:3.0", "N:Punj;Gautam;;;", "FN:Gautam Punj",
    "TITLE:Founder", "ORG:" + COMPANY.legalName, "TEL;TYPE=WORK,VOICE:" + COMPANY.whatsapp.tel,
    "EMAIL;TYPE=WORK:" + COMPANY.email, "URL:https://technocratsdigimate.com/", "END:VCARD", "",
  ].join("\r\n"), { headers: {
    "Content-Type": "text/vcard; charset=utf-8",
    "Content-Disposition": 'attachment; filename="Gautam-Punj.vcf"',
  } });
}
