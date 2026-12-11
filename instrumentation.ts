// Runs once when the Next.js server starts. Resumes lead-integration deliveries left pending by a
// previous process (restart or redeploy), so a failed HubSpot/CAPI request is retried without waiting
// for the next enquiry. Node.js runtime only.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startOutbox } = await import("./lib/site/lead-outbox");
    startOutbox();
  }
}
