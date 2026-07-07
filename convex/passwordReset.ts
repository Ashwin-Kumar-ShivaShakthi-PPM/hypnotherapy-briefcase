// Forgot-password email provider (launch-blocking fix).
// 8-digit OTP, 15-minute expiry, delivered via Resend. Convex Auth stores the
// code hashed in authVerificationCodes and consumes it on use (single-use).
// The UI never reveals whether an email has an account (no enumeration).

import Resend from "@auth/core/providers/resend";

function generateNumericCode(digits: number): string {
  const array = new Uint32Array(digits);
  crypto.getRandomValues(array);
  return Array.from(array, (n) => (n % 10).toString()).join("");
}

export const ResendOTPPasswordReset = Resend({
  id: "resend-otp-password-reset",
  apiKey: process.env.RESEND_API_KEY,
  maxAge: 60 * 15, // 15 minutes
  async generateVerificationToken() {
    return generateNumericCode(8);
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    const fromEmail = process.env.FROM_EMAIL;
    if (!provider.apiKey || !fromEmail) {
      console.error(
        "[passwordReset] Email service not configured — reset code not sent."
      );
      throw new Error("Could not send the reset code.");
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: "Your Briefcase password reset code",
        text:
          `Your password reset code is: ${token}\n\n` +
          "It expires in 15 minutes. If you didn't ask to reset your " +
          "password, you can ignore this email — nothing changes without the code.\n\n" +
          "— The Hypnotherapy Briefcase",
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(
        `[passwordReset] Resend rejected reset email (${res.status}): ${body.slice(0, 300)}`
      );
      throw new Error("Could not send the reset code.");
    }
  },
});
