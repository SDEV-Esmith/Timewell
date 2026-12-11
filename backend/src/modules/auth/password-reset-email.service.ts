export async function sendPasswordResetEmail(email: string, token: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error("Email sending is not configured.");
  }

  const dashboardUrl = (
    process.env.DASHBOARD_APP_URL ?? "http://localhost:5173"
  ).replace(/\/$/, "");

  const resetUrl = `${dashboardUrl}/reset-password?token=${encodeURIComponent(token)}`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Reset your Timewell password",
      text: [
        "We received a request to reset your Timewell password.",
        "",
        `Choose a new password: ${resetUrl}`,
        "",
        "This link expires in 30 minutes and can only be used once.",
        "If you didn’t request this, you can ignore this email.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error(
      `Password reset email failed (Resend HTTP ${response.status}):`,
      details,
    );
    throw new Error("Unable to send password reset email.");
  }
}
