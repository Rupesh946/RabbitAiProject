/**
 * emailService.js — Email delivery with dual-transport support.
 *
 * Supports TWO email transports with automatic selection:
 *   1. SMTP (Gmail / any SMTP provider) via Nodemailer
 *   2. Resend API
 *
 * Transport selection:
 *   - Set EMAIL_PROVIDER=smtp or EMAIL_PROVIDER=resend in .env
 *   - Defaults to "resend" if both keys are available
 *   - Falls back gracefully if the chosen transport fails
 *
 * The email contains:
 *   • A professional HTML header with branding
 *   • Key metrics dashboard (revenue, orders, AOV, top category)
 *   • Full AI-generated summary (markdown → HTML)
 *   • Category and region breakdown tables
 *   • Footer with generation timestamp
 */

const nodemailer = require("nodemailer");
const { Resend } = require("resend");
const { config } = require("../config");

// ─────────────────────────────────────────────────────
// MARKDOWN → HTML CONVERTER
// ─────────────────────────────────────────────────────

function markdownToHtml(markdown) {
  let html = markdown;

  // Code blocks (remove backtick fences)
  html = html.replace(/```[\s\S]*?```/g, "");

  // Headers
  html = html.replace(/^#### (.+)$/gm, '<h4 style="color:#1a1a2e;margin:16px 0 8px;">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 style="color:#1a1a2e;margin:18px 0 8px;">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 style="color:#1a1a2e;margin:20px 0 10px;">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 style="color:#1a1a2e;margin:24px 0 12px;">$1</h1>');

  // Bold and italic
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

  // Numbered lists
  html = html.replace(/^\d+\.\s+(.+)$/gm, '<li style="margin:4px 0;">$1</li>');

  // Bullet lists
  html = html.replace(/^[-•]\s+(.+)$/gm, '<li style="margin:4px 0;">$1</li>');

  // Blockquotes
  html = html.replace(
    /^>\s*(.+)$/gm,
    '<blockquote style="border-left:3px solid #6c63ff;padding:8px 16px;margin:12px 0;color:#555;background:#f8f8fc;">$1</blockquote>'
  );

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr style="border:none;border-top:1px solid #e8e8ed;margin:16px 0;">');

  // Paragraphs
  html = html.replace(/\n\n/g, "</p><p>");
  html = html.replace(/\n/g, "<br>");

  return `<p>${html}</p>`;
}

// ─────────────────────────────────────────────────────
// HTML EMAIL TEMPLATE BUILDER
// ─────────────────────────────────────────────────────

/**
 * Build a professional HTML email with key metrics cards + AI summary.
 */
function buildEmailHtml(summary, metrics) {
  const revenue = (metrics.total_revenue || 0).toLocaleString("en-US", { minimumFractionDigits: 2 });
  const orders = (metrics.total_orders || 0).toLocaleString();
  const aov = (metrics.avg_order_value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 });
  const topCat = metrics.top_selling_category || "N/A";
  const dateRange = metrics.date_range || "All time";
  const canc = metrics.cancellations || {};
  const cancRate = canc.cancellation_rate || 0;
  const revLost = (canc.revenue_lost || 0).toLocaleString("en-US", { minimumFractionDigits: 2 });
  const timestamp = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  // ── Metric card helper ──────────────────────────
  const metricCard = (emoji, label, value, color) => `
    <td style="padding:8px;">
      <div style="background:${color};border-radius:10px;padding:18px 14px;text-align:center;min-width:120px;">
        <div style="font-size:22px;margin-bottom:6px;">${emoji}</div>
        <div style="font-size:22px;font-weight:700;color:#1a1a2e;">${value}</div>
        <div style="font-size:11px;color:#6c6c80;margin-top:4px;text-transform:uppercase;letter-spacing:0.5px;">${label}</div>
      </div>
    </td>`;

  // ── Category rows ───────────────────────────────
  let categoryRows = "";
  if (metrics.categories && metrics.categories.length > 0) {
    categoryRows = metrics.categories
      .slice(0, 5)
      .map(
        (c, i) => `
      <tr style="background:${i % 2 === 0 ? "#fff" : "#f9f9fc"};">
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;">${c.category}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:right;font-weight:600;">$${c.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:center;">${c.quantity}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:center;">${c.percentage}%</td>
      </tr>`
      )
      .join("");
  }

  // ── Region rows ─────────────────────────────────
  let regionRows = "";
  if (metrics.regions && metrics.regions.length > 0) {
    regionRows = metrics.regions
      .slice(0, 5)
      .map(
        (r, i) => `
      <tr style="background:${i % 2 === 0 ? "#fff" : "#f9f9fc"};">
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;">${r.region}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:right;font-weight:600;">$${r.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:center;">${r.orders}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f5;text-align:right;">$${r.avg_order_value.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
      </tr>`
      )
      .join("");
  }

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f0f0f5;font-family:'Segoe UI',Arial,sans-serif;">
<div style="max-width:680px;margin:0 auto;padding:24px;">

  <!-- ═══ HEADER ═══ -->
  <div style="background:linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%);border-radius:16px 16px 0 0;padding:32px 30px;text-align:center;">
    <h1 style="color:#fff;margin:0;font-size:26px;font-weight:700;">📊 Sales Insight Report</h1>
    <p style="color:#a8a8c0;margin:8px 0 0;font-size:14px;">Generated by Sales Insight Automator • ${timestamp}</p>
    <p style="color:#8888a8;margin:4px 0 0;font-size:12px;">Period: ${dateRange}</p>
  </div>

  <!-- ═══ METRIC CARDS ═══ -->
  <div style="background:#fff;padding:24px 16px;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        ${metricCard("💰", "Total Revenue", `$${revenue}`, "#eef6ff")}
        ${metricCard("📦", "Total Orders", orders, "#f0faf0")}
        ${metricCard("💵", "Avg. Order Value", `$${aov}`, "#fff8ee")}
        ${metricCard("🏆", "Top Category", topCat, "#f5f0ff")}
      </tr>
    </table>
  </div>

  <!-- ═══ CANCELLATION ALERT ═══ -->
  ${cancRate > 0 ? `
  <div style="background:#fff;padding:0 24px 16px;">
    <div style="background:#fff5f5;border:1px solid #fed7d7;border-radius:10px;padding:14px 18px;display:flex;align-items:center;">
      <span style="font-size:12px;color:#c53030;">⚠️ <strong>${canc.total_cancelled} orders cancelled</strong> (${cancRate}% rate) — <strong>$${revLost}</strong> revenue lost${canc.top_cancelled_categories && canc.top_cancelled_categories.length > 0 ? ` — Most affected: ${canc.top_cancelled_categories.join(", ")}` : ""}</span>
    </div>
  </div>` : ""}

  <!-- ═══ AI SUMMARY ═══ -->
  <div style="background:#fff;padding:24px 30px;">
    <h2 style="color:#1a1a2e;margin:0 0 16px;font-size:18px;border-bottom:2px solid #6c63ff;padding-bottom:8px;">🤖 AI-Generated Executive Summary</h2>
    <div style="color:#333;font-size:14px;line-height:1.7;">
      ${markdownToHtml(summary)}
    </div>
  </div>

  <!-- ═══ CATEGORY TABLE ═══ -->
  ${categoryRows ? `
  <div style="background:#fff;padding:24px 30px;">
    <h2 style="color:#1a1a2e;margin:0 0 14px;font-size:16px;">📂 Category Breakdown</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#f5f3ff;">
          <th style="padding:10px 14px;text-align:left;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Category</th>
          <th style="padding:10px 14px;text-align:right;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Revenue</th>
          <th style="padding:10px 14px;text-align:center;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Units</th>
          <th style="padding:10px 14px;text-align:center;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Share</th>
        </tr>
      </thead>
      <tbody>${categoryRows}</tbody>
    </table>
  </div>` : ""}

  <!-- ═══ REGION TABLE ═══ -->
  ${regionRows ? `
  <div style="background:#fff;padding:24px 30px;">
    <h2 style="color:#1a1a2e;margin:0 0 14px;font-size:16px;">🌍 Region Performance</h2>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#f0faf5;">
          <th style="padding:10px 14px;text-align:left;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Region</th>
          <th style="padding:10px 14px;text-align:right;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Revenue</th>
          <th style="padding:10px 14px;text-align:center;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">Orders</th>
          <th style="padding:10px 14px;text-align:right;color:#6c6c80;font-weight:600;border-bottom:2px solid #e8e8ed;">AOV</th>
        </tr>
      </thead>
      <tbody>${regionRows}</tbody>
    </table>
  </div>` : ""}

  <!-- ═══ FOOTER ═══ -->
  <div style="background:#1a1a2e;border-radius:0 0 16px 16px;padding:20px 30px;text-align:center;">
    <p style="color:#8888a8;font-size:11px;margin:0;">
      This report was auto-generated by <strong style="color:#a8a8c0;">Sales Insight Automator</strong>
    </p>
    <p style="color:#666680;font-size:10px;margin:6px 0 0;">
      ${metrics.total_rows || 0} rows analyzed • ${(metrics.columns_found || []).length} columns detected • Do not reply to this email
    </p>
  </div>

</div>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────
// TRANSPORT: SMTP (Gmail / any provider)
// ─────────────────────────────────────────────────────

/**
 * Send email via SMTP using Nodemailer.
 * Works with Gmail (App Password), Outlook, or any SMTP server.
 */
async function sendViaSMTP(recipient, subject, htmlBody) {
  if (!config.smtpUser || !config.smtpPass) {
    throw new Error("SMTP credentials not configured (SMTP_USER / SMTP_PASS)");
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
  });

  // Verify connection before sending
  await transporter.verify();

  const info = await transporter.sendMail({
    from: `"Sales Insight Automator" <${config.smtpUser}>`,
    to: recipient,
    subject,
    html: htmlBody,
  });

  console.log(`✅ [SMTP] Email sent to ${recipient} — MessageID: ${info.messageId}`);
  return true;
}

// ─────────────────────────────────────────────────────
// TRANSPORT: RESEND API
// ─────────────────────────────────────────────────────

/**
 * Send email via Resend REST API.
 */
async function sendViaResend(recipient, subject, htmlBody) {
  if (!config.resendApiKey || config.resendApiKey === "your-resend-api-key-here") {
    throw new Error("Resend API key not configured");
  }

  const resend = new Resend(config.resendApiKey);

  const { data, error } = await resend.emails.send({
    from: config.fromEmail,
    to: [recipient],
    subject,
    html: htmlBody,
  });

  if (error) {
    throw new Error(`Resend API error: ${JSON.stringify(error)}`);
  }

  console.log(`✅ [Resend] Email sent to ${recipient} — ID: ${JSON.stringify(data)}`);
  return true;
}

// ─────────────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────────────

/**
 * Send the sales summary email with automatic transport selection.
 *
 * Transport resolution:
 *   1. Try the configured EMAIL_PROVIDER (default: "resend")
 *   2. If it fails, try the other transport
 *   3. If both fail, log the error and return false (non-fatal)
 *
 * @param {string} recipient - Destination email address
 * @param {string} summary - AI-generated markdown summary
 * @param {Object} metrics - Structured sales metrics
 * @returns {Promise<{ sent: boolean, transport: string|null }>}
 */
async function sendSummaryEmail(recipient, summary, metrics) {
  // Build email content
  const totalRevenue = (metrics.total_revenue || 0).toLocaleString("en-US", { minimumFractionDigits: 2 });
  const subject = `📊 Sales Insight Report — $${totalRevenue} Total Revenue`;
  const htmlBody = buildEmailHtml(summary, metrics);

  const primary = config.emailProvider; // "smtp" or "resend"

  // Build transport chain
  const transports = primary === "smtp"
    ? [
        { name: "smtp",   fn: () => sendViaSMTP(recipient, subject, htmlBody) },
        { name: "resend", fn: () => sendViaResend(recipient, subject, htmlBody) },
      ]
    : [
        { name: "resend", fn: () => sendViaResend(recipient, subject, htmlBody) },
        { name: "smtp",   fn: () => sendViaSMTP(recipient, subject, htmlBody) },
      ];

  // Try each transport in order
  for (const transport of transports) {
    try {
      await transport.fn();
      return { sent: true, transport: transport.name };
    } catch (err) {
      console.warn(`⚠️  [${transport.name}] failed: ${err.message}`);
    }
  }

  // All transports failed
  console.error(`❌ All email transports failed for ${recipient}`);
  return { sent: false, transport: null };
}

module.exports = { sendSummaryEmail };
