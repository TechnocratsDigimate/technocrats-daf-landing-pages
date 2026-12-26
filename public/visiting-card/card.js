const form = document.querySelector("form");
const message = document.querySelector('[role="status"]');
const button = form.querySelector("button");

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = "Sending…";
  message.textContent = "";
  const answers = Object.fromEntries(new FormData(form));
  answers.consent = form.elements.consent.checked;
  try {
    const response = await fetch("/api/leads", {
      method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formType: "tdx_visiting_card", answers }),
    });
    const result = await response.json();
    if (response.ok && result.ok === true) {
      form.hidden = true;
      form.reset();
      message.textContent = "Thank you! Your details have been received. Gautam’s team will be in touch.";
    } else if (response.status === 400 || response.status === 429) {
      message.textContent = result.message;
    } else throw new Error();
  } catch {
    message.textContent = "We couldn’t confirm your submission. Please retry or use WhatsApp above.";
  } finally {
    button.disabled = false;
    button.textContent = "Connect with Gautam";
    message.focus();
  }
});
