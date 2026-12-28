/**
 * Dynamic decimal precision so live-ticking amounts update ~once per second.
 */
export function getLiveDecimals(dailyRate: number): number {
    const perSec = Math.abs(dailyRate) / 86400;
    if (perSec === 0) return 2;
    if (perSec >= 1) return 0;     // >= 86,400/day -> whole numbers
    if (perSec >= 0.1) return 1;   // >=  8,640/day -> 0.1
    if (perSec >= 0.01) return 2;  // >=    864/day -> 0.01
    return 3;                      // <     864/day -> 0.001
}

/**
 * Formats a doubloon amount (balance, chest payout, net worth, etc.).
 * Never shows "+"; only shows "-" when negative.
 */
export function formatDoubloons(val: number, decimals = 2): string {
    const epsilon = 0.5 * Math.pow(10, -decimals);
    const normalized = Math.abs(val) < epsilon ? 0 : val;
    const sign = normalized < 0 ? "-" : "";
    const formatted = Math.abs(normalized).toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
    return `${sign}${formatted}`;
}

/**
 * Formats a doubloon rate (daily yield, price change, etc.).
 * Shows "+" for positive, "-" for negative, and no sign for zero.
 */
export function formatDoubloonRate(val: number, decimals = 2): string {
    const epsilon = 0.5 * Math.pow(10, -decimals);
    const normalized = Math.abs(val) < epsilon ? 0 : val;
    const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "";
    const formatted = Math.abs(normalized).toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
    return `${sign}${formatted}`;
}