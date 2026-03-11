/**
 * aiEngine.js — AI summary generation with multi-provider support.
 *
 * Supports TWO LLM providers with automatic failover:
 *   1. Google Gemini 2.0 Flash (primary)
 *   2. Groq Llama 3 (secondary / fallback)
 *
 * The system tries the primary provider first. If it fails, it
 * automatically tries the secondary. If both fail, it returns a
 * deterministic template-based summary so the API never errors.
 *
 * Provider selection:
 *   - Set AI_PROVIDER=gemini (default) or AI_PROVIDER=groq in .env
 *   - If the chosen provider's key is missing, the other is tried
 *   - If both keys are missing, the fallback template is used
 */

const { GoogleGenAI } = require("@google/genai");
const { config } = require("../config");

// ─────────────────────────────────────────────────────
// STRUCTURED PROMPT BUILDER
// ─────────────────────────────────────────────────────

/**
 * Build a highly structured prompt from parsed sales metrics.
 * The prompt is organized into labeled sections so the LLM
 * produces consistent, data-driven output.
 */
function buildStructuredPrompt(metrics) {
  // ── Section 1: Context & Role ───────────────────
  const systemContext = `You are a senior business intelligence analyst at a Fortune 500 company. You are writing an executive summary for the C-suite leadership team based on the latest sales data.`;

  // ── Section 2: Key Figures ──────────────────────
  const keyFigures = `
### KEY FIGURES
- Total Revenue: $${(metrics.total_revenue || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
- Total Orders: ${(metrics.total_orders || 0).toLocaleString()}
- Average Order Value (AOV): $${(metrics.avg_order_value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
- Top Selling Category: ${metrics.top_selling_category || "N/A"}
- Reporting Period: ${metrics.date_range || "Not specified"}
- Data Rows Analyzed: ${metrics.total_rows || 0}`;

  // ── Section 3: Category Breakdown ───────────────
  let categorySection = "\n### CATEGORY PERFORMANCE\n";
  if (metrics.categories && metrics.categories.length > 0) {
    for (const cat of metrics.categories) {
      categorySection += `- ${cat.category}: $${cat.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })} revenue (${cat.percentage}% share, ${cat.quantity} units)\n`;
    }
  } else {
    categorySection += "- No category data available\n";
  }

  // ── Section 4: Region Performance ───────────────
  let regionSection = "\n### REGION PERFORMANCE\n";
  if (metrics.regions && metrics.regions.length > 0) {
    for (const reg of metrics.regions) {
      regionSection += `- ${reg.region}: $${reg.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })} revenue, ${reg.orders} orders, $${reg.avg_order_value.toLocaleString("en-US", { minimumFractionDigits: 2 })} AOV\n`;
    }
  } else {
    regionSection += "- No region data available\n";
  }

  // ── Section 5: Cancellation Analysis ────────────
  const canc = metrics.cancellations || {};
  let cancSection = "\n### CANCELLATION ANALYSIS\n";
  cancSection += `- Cancelled Orders: ${canc.total_cancelled || 0}\n`;
  cancSection += `- Cancellation Rate: ${canc.cancellation_rate || 0}%\n`;
  cancSection += `- Revenue Lost to Cancellations: $${(canc.revenue_lost || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}\n`;
  if (canc.top_cancelled_categories && canc.top_cancelled_categories.length > 0) {
    cancSection += `- Most Cancelled Categories: ${canc.top_cancelled_categories.join(", ")}\n`;
  }

  // ── Section 6: Output Instructions ──────────────
  const instructions = `
### YOUR TASK
Write a professional executive summary (300–400 words) with these sections:

1. **📊 Executive Headline** — One bold sentence capturing the most critical insight.

2. **💰 Revenue Overview** — Summarize total revenue, order volume, and AOV. Note any notable patterns.

3. **🏆 Category Analysis** — Which category led sales and by how much? Why does it matter? Call out underperformers.

4. **🌍 Regional Performance** — Compare regions head-to-head. Identify the strongest and weakest performers with specific numbers.

5. **⚠️ Cancellation Risk** — Analyze the cancellation rate and its revenue impact. Which categories/regions are most affected?

6. **✅ Strategic Recommendations** — Provide exactly 3 specific, actionable recommendations backed by the data above.

### FORMATTING RULES
- Use clean markdown with headers (##) and bullet points.
- Reference EXACT numbers from the data — no vague statements like "sales were strong."
- Write in a confident, executive-appropriate tone.
- Do NOT include raw JSON or code blocks in the output.`;

  return `${systemContext}\n\n---\n\n## SALES DATA REPORT\n${keyFigures}\n${categorySection}\n${regionSection}\n${cancSection}\n${instructions}`;
}


// ─────────────────────────────────────────────────────
// PROVIDER: GOOGLE GEMINI
// ─────────────────────────────────────────────────────

/**
 * Generate summary using Google Gemini 2.0 Flash.
 */
async function generateWithGemini(prompt) {
  if (!config.geminiApiKey || config.geminiApiKey === "your-gemini-api-key-here") {
    throw new Error("Gemini API key not configured");
  }

  console.log("🤖 Generating summary with Gemini 2.0 Flash...");
  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: prompt,
  });

  const text = response.text;
  if (!text || text.trim().length < 50) {
    throw new Error("Gemini returned an empty or too-short response");
  }

  console.log("✅ Gemini summary generated successfully.");
  return text;
}


// ─────────────────────────────────────────────────────
// PROVIDER: GROQ (Llama 3)
// ─────────────────────────────────────────────────────

/**
 * Generate summary using Groq's Llama 3 70B model.
 * Groq uses an OpenAI-compatible REST API.
 */
async function generateWithGroq(prompt) {
  if (!config.groqApiKey || config.groqApiKey === "your-groq-api-key-here") {
    throw new Error("Groq API key not configured");
  }

  console.log("🤖 Generating summary with Groq Llama 3 70B...");

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${config.groqApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: "You are a senior business intelligence analyst writing executive summaries.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.4,
      max_tokens: 1024,
      top_p: 0.9,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Groq API returned ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;

  if (!text || text.trim().length < 50) {
    throw new Error("Groq returned an empty or too-short response");
  }

  console.log("✅ Groq summary generated successfully.");
  return text;
}


// ─────────────────────────────────────────────────────
// FALLBACK: TEMPLATE-BASED SUMMARY
// ─────────────────────────────────────────────────────

/**
 * Generate a deterministic template-based summary when all AI providers fail.
 * This ensures the API always returns a useful response.
 */
function fallbackSummary(metrics) {
  const c = metrics.cancellations || {};
  const topCat = metrics.top_selling_category || "N/A";
  const topRegion = metrics.regions && metrics.regions.length > 0
    ? metrics.regions[0].region
    : "N/A";
  const weakRegion = metrics.regions && metrics.regions.length > 1
    ? metrics.regions[metrics.regions.length - 1].region
    : "N/A";

  return `## 📊 Executive Summary

### 💰 Revenue Overview
Total revenue reached **$${(metrics.total_revenue || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}** across **${(metrics.total_orders || 0).toLocaleString()} orders**, yielding an average order value of **$${(metrics.avg_order_value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}**.${metrics.date_range ? ` This data covers the period **${metrics.date_range}**.` : ""}

### 🏆 Category Analysis
**${topCat}** emerged as the top-performing category${metrics.categories && metrics.categories.length > 0 ? `, generating $${metrics.categories[0].revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })} (${metrics.categories[0].percentage}% of total revenue)` : ""}.${metrics.categories && metrics.categories.length > 1 ? ` Other categories include ${metrics.categories.slice(1).map(c => c.category).join(", ")}.` : ""}

### 🌍 Regional Breakdown
${metrics.regions && metrics.regions.length > 0 ? metrics.regions.map(r => `- **${r.region}**: $${r.revenue.toLocaleString("en-US", { minimumFractionDigits: 2 })} (${r.orders} orders, $${r.avg_order_value.toLocaleString("en-US", { minimumFractionDigits: 2 })} AOV)`).join("\n") : "- No regional data available"}

### ⚠️ Cancellation Impact
- **${c.total_cancelled || 0}** orders were cancelled (**${c.cancellation_rate || 0}%** cancellation rate)
- Revenue lost to cancellations: **$${(c.revenue_lost || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}**${c.top_cancelled_categories && c.top_cancelled_categories.length > 0 ? `\n- Most affected categories: **${c.top_cancelled_categories.join(", ")}**` : ""}

### ✅ Recommendations
1. **Double down on ${topCat}** — As the revenue leader, allocate more marketing budget and inventory to this category.
2. **Investigate cancellations** — A ${c.cancellation_rate || 0}% cancellation rate suggests potential issues with fulfillment or product expectations.
3. **Expand in ${topRegion}** — The strongest region shows high demand; consider targeted campaigns and expanded logistics.

> *This summary was auto-generated from a template. For AI-powered analysis, configure a Gemini or Groq API key.*`;
}


// ─────────────────────────────────────────────────────
// MAIN ENTRY POINT
// ─────────────────────────────────────────────────────

/**
 * Generate an AI-powered narrative summary with automatic failover.
 *
 * Provider resolution order:
 *   1. Try the configured AI_PROVIDER (default: "gemini")
 *   2. If it fails, try the other provider
 *   3. If both fail, return the deterministic fallback
 *
 * @param {Object} metrics - Structured sales metrics from the parser
 * @returns {Promise<{ summary: string, provider: string }>}
 */
async function generateSummary(metrics) {
  const prompt = buildStructuredPrompt(metrics);
  const primary = config.aiProvider; // "gemini" or "groq"

  // Build the provider chain: [primary, secondary]
  const providers = primary === "groq"
    ? [
        { name: "groq",   fn: () => generateWithGroq(prompt) },
        { name: "gemini", fn: () => generateWithGemini(prompt) },
      ]
    : [
        { name: "gemini", fn: () => generateWithGemini(prompt) },
        { name: "groq",   fn: () => generateWithGroq(prompt) },
      ];

  // Try each provider in order
  for (const provider of providers) {
    try {
      const summary = await provider.fn();
      return { summary, provider: provider.name };
    } catch (err) {
      console.warn(`⚠️  ${provider.name} failed: ${err.message}`);
    }
  }

  // All providers failed — use fallback
  console.warn("⚠️  All AI providers failed. Using template fallback.");
  return { summary: fallbackSummary(metrics), provider: "fallback" };
}

module.exports = { generateSummary, buildStructuredPrompt };
