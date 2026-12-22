export interface EloLadderEntry {
    rank: number;
    name: string;
    tag: string;
    slug: string;
    region: string;
    played: number;
    first: number;
    second: number;
    third: number;
    points: number;
    elo: number;
    tier: 'gold' | 'purple' | 'blue' | 'green' | 'bronze' | 'unrated';
}

function parseIntSafe(text: string | null | undefined): number {
    if (!text) return 0;
    const cleaned = text.replace(/,/g, '').match(/-?\d+/);
    return cleaned ? Number(cleaned[0]) : 0;
}

function parseTier(el: Element | null): EloLadderEntry['tier'] {
    if (!el) return 'unrated';
    const cls = el.className;
    if (cls.includes('elo-tier-gold')) return 'gold';
    if (cls.includes('elo-tier-purple')) return 'purple';
    if (cls.includes('elo-tier-blue')) return 'blue';
    if (cls.includes('elo-tier-green')) return 'green';
    if (cls.includes('elo-tier-bronze')) return 'bronze';
    return 'unrated';
}

/**
 * Parses the rendered HTML from gwl.gg/standings (table.dt.gwl-rows),
 * filters to rated teams, and returns them sorted by Elo descending.
 */
export function parseStandingsHtml(html: string): EloLadderEntry[] {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const rows = [...doc.querySelectorAll('table.dt.gwl-rows tbody tr')];

    const entries: EloLadderEntry[] = [];

    for (const row of rows) {
        const eloTierEl = row.querySelector('td .elo-tier');
        if (!eloTierEl) continue; // skip unrated teams ("–")

        const elo = parseIntSafe(eloTierEl.childNodes[0]?.textContent ?? eloTierEl.textContent);
        if (!elo) continue;

        const nameLink = row.querySelector('td.team a.row-link');
        const name = nameLink?.textContent?.trim() ?? 'Unknown';
        const slug = (nameLink?.getAttribute('href') ?? '').split('/').filter(Boolean).pop() ?? '';
        const tag = row.querySelector('td.team small')?.textContent?.trim() ?? '';
        const region = row.querySelector('.region-label')?.textContent?.trim() ?? '';

        const cells = [...row.querySelectorAll('td')];
        // Columns: 0=#, 1=Team, 2=Region, 3=Played, 4=1st, 5=2nd, 6=3rd, 7=Score, 8=Points, 9=Elo, 10=Rep
        const played = parseIntSafe(cells[3]?.textContent);
        const first = parseIntSafe(cells[4]?.textContent);
        const second = parseIntSafe(cells[5]?.textContent);
        const third = parseIntSafe(cells[6]?.textContent);
        const points = parseIntSafe(cells[8]?.textContent);

        entries.push({
            rank: 0, // assigned after sorting by Elo
            name,
            tag,
            slug,
            region,
            played,
            first,
            second,
            third,
            points,
            elo,
            tier: parseTier(eloTierEl)
        });
    }

    // Sort by Elo descending, then League Points, then Played
    entries.sort((a, b) => b.elo - a.elo || b.points - a.points || b.played - a.played);

    return entries.map((entry, idx) => ({
        ...entry,
        rank: idx + 1
    }));
}