export async function sendEmailVerificationEmail(email: string, token: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error("Email sending is not configured.");
  }

  const dashboardUrl = (
    process.env.DASHBOARD_APP_URL ?? "http://localhost:5173"
  ).replace(/\/$/, "");

  const verificationUrl = `${dashboardUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Verify your Timewell email",
      text: [
        "Please verify your email address to finish setting up your Timewell account.",
        "",
        `Verify your email: ${verificationUrl}`,
        "",
        "This link expires in 24 hours and can only be used once.",
        "If you didn’t create a Timewell account, you can ignore this email.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error(
      `Verification email failed (Resend HTTP ${response.status}):`,
      details,
    );
    throw new Error("Unable to send verification email.");
  }
}
