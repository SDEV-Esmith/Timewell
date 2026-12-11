export async function sendEmployeeInvitationEmail(
  email: string,
  employeeName: string,
  businessName: string,
  token: string,
) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.warn(
      "Employee invitation email was not sent. Configure RESEND_API_KEY and EMAIL_FROM.",
    );
    throw new Error("Email sending is not configured.");
  }

  const dashboardUrl = (
    process.env.DASHBOARD_APP_URL ?? "http://localhost:5173"
  ).replace(/\/$/, "");

  const invitationUrl = `${dashboardUrl}/accept-invitation?token=${encodeURIComponent(token)}`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `You’ve been invited to join ${businessName} on Timewell`,
      text: [
        `Hi ${employeeName},`,
        "",
        `${businessName} invited you to join their team on Timewell.`,
        "",
        `Accept the invitation: ${invitationUrl}`,
        "",
        "This invitation link expires in 7 days. If you weren’t expecting it, you can ignore this email.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error(
      `Employee invitation email failed (Resend HTTP ${response.status}):`,
      details,
    );
    throw new Error("Unable to send the invitation email.");
  }
}
