/**
 * parser.js — CSV/XLSX file parser and sales metrics extractor.
 *
 * Uses the `xlsx` library to parse both CSV and XLSX files into a
 * uniform JSON array, then extracts structured sales metrics via
 * fuzzy column-name matching.
 *
 * Extracts:
 *   • Total revenue, order count, average order value
 *   • Category breakdown (revenue, quantity, % share)
 *   • Region performance (revenue, orders, AOV)
 *   • Cancellation statistics (count, rate, revenue lost)
 *   • Date range (if date columns exist)
 */

const XLSX = require("xlsx");

// ── Column detection keywords ───────────────────────
const COLUMN_HINTS = {
  revenue: ["revenue", "sales", "amount", "total", "price", "value"],
  category: ["category", "product", "item", "type", "group"],
  region: ["region", "area", "territory", "location", "city", "state", "country", "zone"],
  quantity: ["quantity", "qty", "units", "count", "volume"],
  status: ["status", "state", "cancelled", "canceled", "order_status"],
  date: ["date", "order_date", "created", "timestamp", "time"],
};

/**
 * Find the first column whose name contains any of the hint keywords.
 */
function findColumn(columns, hints) {
  for (const col of columns) {
    const lower = col.toLowerCase().trim();
    for (const hint of hints) {
      if (lower.includes(hint)) return col;
    }
  }
  return null;
}

/**
 * Parse a CSV or XLSX file buffer and extract structured sales metrics.
 *
 * @param {Buffer} fileBuffer - Raw file content
 * @param {string} filename - Original filename (used to determine format)
 * @returns {Object} Structured sales metrics
 */
function parseSalesFile(fileBuffer, filename) {
  // ── Read into JSON array ────────────────────────
  let rows;
  try {
    const workbook = XLSX.read(fileBuffer, { type: "buffer", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("No sheets found in the file.");
    rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
  } catch (err) {
    throw { status: 422, message: `Failed to parse file: ${err.message}` };
  }

  if (!rows || rows.length === 0) {
    throw { status: 422, message: "The uploaded file contains no data rows." };
  }

  const columns = Object.keys(rows[0]);

  // ── Detect columns ─────────────────────────────
  const revenueCol = findColumn(columns, COLUMN_HINTS.revenue);
  const categoryCol = findColumn(columns, COLUMN_HINTS.category);
  const regionCol = findColumn(columns, COLUMN_HINTS.region);
  const quantityCol = findColumn(columns, COLUMN_HINTS.quantity);
  const statusCol = findColumn(columns, COLUMN_HINTS.status);
  const dateCol = findColumn(columns, COLUMN_HINTS.date);

  // ── Revenue metrics ─────────────────────────────
  let totalRevenue = 0;
  if (revenueCol) {
    for (const row of rows) {
      const val = parseFloat(row[revenueCol]);
      if (!isNaN(val)) totalRevenue += val;
    }
    totalRevenue = Math.round(totalRevenue * 100) / 100;
  }

  const totalOrders = rows.length;
  const avgOrderValue = totalOrders > 0
    ? Math.round((totalRevenue / totalOrders) * 100) / 100
    : 0;

  // ── Category breakdown ──────────────────────────
  const categoryMap = new Map();
  if (categoryCol) {
    for (const row of rows) {
      const cat = String(row[categoryCol] || "Unknown");
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, { revenue: 0, quantity: 0 });
      }
      const entry = categoryMap.get(cat);
      if (revenueCol) entry.revenue += parseFloat(row[revenueCol]) || 0;
      if (quantityCol) entry.quantity += parseInt(row[quantityCol]) || 0;
      else entry.quantity += 1;
    }
  }

  const categories = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      revenue: Math.round(data.revenue * 100) / 100,
      quantity: data.quantity,
      percentage: totalRevenue > 0
        ? Math.round((data.revenue / totalRevenue) * 10000) / 100
        : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const topSellingCategory = categories.length > 0 ? categories[0].category : "N/A";

  // ── Region performance ──────────────────────────
  const regionMap = new Map();
  if (regionCol && revenueCol) {
    for (const row of rows) {
      const region = String(row[regionCol] || "Unknown");
      if (!regionMap.has(region)) {
        regionMap.set(region, { revenue: 0, orders: 0 });
      }
      const entry = regionMap.get(region);
      entry.revenue += parseFloat(row[revenueCol]) || 0;
      entry.orders += 1;
    }
  }

  const regions = Array.from(regionMap.entries())
    .map(([region, data]) => ({
      region,
      revenue: Math.round(data.revenue * 100) / 100,
      orders: data.orders,
      avg_order_value: data.orders > 0
        ? Math.round((data.revenue / data.orders) * 100) / 100
        : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // ── Cancellation stats ──────────────────────────
  let totalCancelled = 0;
  let revenueLost = 0;
  const cancelledCategoryCount = new Map();

  if (statusCol) {
    for (const row of rows) {
      const statusVal = String(row[statusCol] || "").toLowerCase();
      if (statusVal.includes("cancel")) {
        totalCancelled++;
        if (revenueCol) revenueLost += parseFloat(row[revenueCol]) || 0;
        if (categoryCol) {
          const cat = String(row[categoryCol] || "Unknown");
          cancelledCategoryCount.set(cat, (cancelledCategoryCount.get(cat) || 0) + 1);
        }
      }
    }
  }

  const topCancelledCategories = Array.from(cancelledCategoryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  const cancellations = {
    total_cancelled: totalCancelled,
    cancellation_rate: totalOrders > 0
      ? Math.round((totalCancelled / totalOrders) * 10000) / 100
      : 0,
    revenue_lost: Math.round(revenueLost * 100) / 100,
    top_cancelled_categories: topCancelledCategories,
  };

  // ── Date range ──────────────────────────────────
  let dateRange = null;
  if (dateCol) {
    const dates = [];
    for (const row of rows) {
      const d = new Date(row[dateCol]);
      if (!isNaN(d.getTime())) dates.push(d);
    }
    if (dates.length > 0) {
      dates.sort((a, b) => a - b);
      const fmt = (d) => d.toISOString().split("T")[0];
      dateRange = `${fmt(dates[0])} to ${fmt(dates[dates.length - 1])}`;
    }
  }

  // ── Build result ────────────────────────────────
  return {
    total_revenue: totalRevenue,
    total_orders: totalOrders,
    avg_order_value: avgOrderValue,
    top_selling_category: topSellingCategory,
    categories,
    regions,
    cancellations,
    date_range: dateRange,
    total_rows: totalOrders,
    columns_found: columns,
  };
}

module.exports = { parseSalesFile };
