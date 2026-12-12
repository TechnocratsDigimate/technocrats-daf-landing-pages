// Wires the outbox's "receiver" provider to this deployment's receiver destinations. Imported by the
// routes that enqueue receiver jobs (and by /api/leads, whose GET drains the outbox after a restart), so
// every process that can drain a receiver job knows where it goes and how to sign it.
// The URL and key are read at send time from the job's environment and are never written to disk.
import { destinations } from "./deploy-env";
import { setReceiverTarget } from "./lead-outbox";
import { receiverBody } from "./receiver-auth";

let installed = false;

export function installReceiverDelivery() {
  if (installed) return;
  installed = true;
  setReceiverTarget((env) => {
    const dest = destinations(env);
    if (!dest.webhookUrl) return null;
    return { url: dest.webhookUrl, body: (payload) => receiverBody(payload, { env, secret: dest.receiverSecret }) };
  });
}
