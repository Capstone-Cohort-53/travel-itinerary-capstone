const ONE_DAY_MS = 24 * 60 * 60 * 1000

/**
 * The trip countdown shown under the trip's name: "103 days to go", "Starts tomorrow",
 * "Day 2 of 4", or "Trip complete". Trip dates are stored as midnight UTC, so the
 * days are counted in UTC too. Worked out in the loader, on the server, so the
 * page shows the same text before and after it loads in the browser.
 */
export function tripCountdown(startDate: Date | string, endDate: Date | string, today: Date = new Date()): { text: string, isActive: boolean } {
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    const start = new Date(startDate).getTime()
    const end = new Date(endDate).getTime()
    const daysUntil = Math.round((start - todayUtc) / ONE_DAY_MS)

    if (daysUntil > 1) return {text: `${daysUntil} days to go`, isActive: false}
    if (daysUntil === 1) return {text: 'Starts tomorrow!', isActive: false}
    if (todayUtc <= end) {
        const day = Math.round((todayUtc - start) / ONE_DAY_MS) + 1
        const length = Math.round((end - start) / ONE_DAY_MS) + 1
        return {text: day === 1 ? 'Starts today!' : `Day ${day} of ${length}`, isActive: true}
    }
    return {text: 'Trip complete', isActive: false}
}
