import type { PeriodReportSummary } from "./aggregate";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderWeeklyDigestEmail(params: {
  userName: string;
  report: PeriodReportSummary;
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const { userName, report, appUrl } = params;
  const firstName = userName.trim().split(/\s+/)[0] || "there";
  const baseUrl = appUrl.replace(/\/$/, "");
  const subject = `Your FitSync Weekly Report (${report.startDate} → ${report.endDate})`;

  const deltaLabel =
    report.weightDeltaKg !== null
      ? `${report.weightDeltaKg > 0 ? "+" : ""}${report.weightDeltaKg} kg`
      : "—";

  const sleepLabel = report.avgSleepHours !== null ? `${report.avgSleepHours}h` : "—";
  const waterLabel = report.avgWaterMl !== null ? `${(report.avgWaterMl / 1000).toFixed(1)} L` : "—";

  const highlightsHtml = report.highlights
    .map(
      (h) =>
        `<li style="margin:0 0 8px;color:#cbd5e1;font-size:14px;line-height:1.5;">${escapeHtml(h)}</li>`
    )
    .join("");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#07111a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#07111a;padding:32px 16px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0d1a26;border:1px solid #1e3346;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px;border-bottom:1px solid #1e3346;">
                <div style="font-size:13px;font-weight:700;letter-spacing:0.08em;color:#34d399;text-transform:uppercase;">FitSync Weekly Digest</div>
                <h1 style="margin:8px 0 4px;font-size:22px;color:#ffffff;">Hey ${escapeHtml(firstName)}, here&rsquo;s your week</h1>
                <p style="margin:0;font-size:13px;color:#94a3b8;">${escapeHtml(report.startDate)} to ${escapeHtml(report.endDate)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px;">
                  <tr>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Avg Steps</div>
                      <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${report.avgSteps.toLocaleString("en-IN")}</div>
                    </td>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Workouts</div>
                      <div style="font-size:20px;font-weight:700;color:#34d399;margin-top:4px;">${report.workoutsCompleted}/${report.workoutsTarget}</div>
                    </td>
                  </tr>
                  <tr>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Avg Sleep</div>
                      <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${sleepLabel}</div>
                    </td>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Meal Adherence</div>
                      <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${report.mealAdherencePct}%</div>
                    </td>
                  </tr>
                  <tr>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Weight Change</div>
                      <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${deltaLabel}</div>
                    </td>
                    <td width="50%" style="background:#07111a;border:1px solid #1e3346;border-radius:12px;padding:14px;">
                      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Avg Water</div>
                      <div style="font-size:20px;font-weight:700;color:#ffffff;margin-top:4px;">${waterLabel}</div>
                    </td>
                  </tr>
                </table>

                <div style="margin-top:20px;">
                  <div style="font-size:12px;font-weight:700;color:#34d399;text-transform:uppercase;margin-bottom:8px;">Highlights</div>
                  <ul style="margin:0;padding-left:18px;">${highlightsHtml}</ul>
                </div>

                <div style="margin-top:24px;text-align:center;">
                  <a href="${baseUrl}/reports" style="display:inline-block;background:#10b981;color:#052e16;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">Open Full Report</a>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;border-top:1px solid #1e3346;font-size:12px;color:#64748b;text-align:center;">
                Manage or pause weekly digests in <a href="${baseUrl}/settings" style="color:#34d399;text-decoration:none;">FitSync Settings</a>.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `FitSync Weekly Digest (${report.startDate} to ${report.endDate})`,
    `Hey ${firstName},`,
    "",
    `- Avg Steps: ${report.avgSteps.toLocaleString("en-IN")}`,
    `- Workouts: ${report.workoutsCompleted}/${report.workoutsTarget}`,
    `- Avg Sleep: ${sleepLabel}`,
    `- Meal Adherence: ${report.mealAdherencePct}%`,
    `- Weight Change: ${deltaLabel}`,
    `- Avg Water: ${waterLabel}`,
    "",
    "Highlights:",
    ...report.highlights.map((h) => `* ${h}`),
    "",
    `Full Report: ${baseUrl}/reports`,
    `Manage notifications: ${baseUrl}/settings`,
  ].join("\n");

  return { subject, html, text };
}
