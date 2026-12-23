import { redirect } from "next/navigation";

// The visitor's name in the query is dropped here: page addresses reach analytics tools.
export default function StudyAbroadThankyou() {
  redirect("/thank-you?niche=Study+Abroad");
}
