import { ServicePage, serviceMetadata } from "@/components/tdx/ServicePage";
import { getService } from "@/lib/site/services";

const s = getService("social-media-marketing")!;

export const metadata = serviceMetadata(s);

export default function Page() {
  return <ServicePage s={s} />;
}
