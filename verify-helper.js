// Calls the Netlify Function that verifies a Paystack transaction server-side.
// Nothing sensitive lives in this file — the secret key stays server-side.
async function verifyPaymentServerSide(reference) {
  try {
    const res = await fetch("/.netlify/functions/verify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });
    if (!res.ok) return { verified: false, reason: "request_failed" };
    return await res.json();
  } catch (e) {
    return { verified: false, reason: "network_error" };
  }
}
