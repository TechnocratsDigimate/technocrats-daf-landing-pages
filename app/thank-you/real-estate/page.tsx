import { redirect } from "next/navigation";

// The visitor's name in the query is dropped here: page addresses reach analytics tools.
export default function RealEstateThankyou() {
  redirect("/thank-you?niche=Real+Estate");
}
