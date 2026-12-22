import type {
    DistanceBucket,
    FactionName,
    MatchAwards,
    MatchPlayer,
    MatchTeam,
    MatchWeaponStat,
    WardogsMatch
} from './formatMatchPosts';

function parseIntSafe(text: string | null | undefined): number {
    if (!text) return 0;
    const cleaned = text.replace(/[,−–]/g, (m) => (m === ',' ? '' : '-')).match(/-?\d+/);
    return cleaned ? Number(cleaned[0]) : 0;
}

function parseFloatSafe(text: string | null | undefined): number {
    if (!text) return 0;
    const cleaned = text.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return cleaned ? Number(cleaned[0]) : 0;
}

function readText(el: Element | null | undefined): string {
    if (!el) return '';
    const finalSpan = el.querySelector('.cu-final');
    return (finalSpan ? finalSpan.textContent : el.textContent)?.trim() ?? '';
}

function normalizeFaction(raw: string): FactionName {
    const v = raw.toLowerCase();
    if (v.includes('valkyra')) return 'Valkyra';
    if (v.includes('manticore')) return 'Manticore';
    return 'Lonestar';
}

function teamFromLogoImg(
    img: Element | null | undefined,
    teams: MatchTeam[],
    fallbackFaction?: FactionName,
    teamByFaction?: Map<FactionName, MatchTeam>
): MatchTeam | undefined {
    const src = img?.getAttribute('src') ?? '';
    const slug = src.match(/\/logos\/([^.?/]+)\./)?.[1];
    if (slug) {
        const bySlug = teams.find((t) => t.slug === slug);
        if (bySlug) return bySlug;
    }
    if (fallbackFaction && teamByFaction?.has(fallbackFaction)) {
        return teamByFaction.get(fallbackFaction);
    }
    return teams[0];
}

export function parseWardogsMatchHtml(html: string): WardogsMatch {
    const doc = new DOMParser().parseFromString(html, 'text/html');

    // 1. Match ID
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '';
    const ogUrl = doc.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? '';
    const idMatch = (canonical || ogUrl).match(/\/matches\/(\d+)/);
    const id = idMatch ? Number(idMatch[1]) : 0;

    // 2. Map / Layout / Weather from hero chip
    const chips = [...doc.querySelectorAll('.hero .chip')].map((c) => c.textContent?.trim() ?? '');
    const mapChip = chips.find((c) => c.includes('·') && !c.includes('GMT') && !c.includes('UTC') && !c.includes('Rated')) ?? '';
    const [mapRaw = 'Unknown', layoutRaw = 'Default', weatherRaw = 'Day Clear'] = mapChip
        .split('·')
        .map((s) => s.trim());

    const isRated = chips.some((c) => c.toLowerCase().includes('rated') && !c.toLowerCase().includes('unrated'));
    const eloUpdated = chips.some((c) => c.toLowerCase().includes('elo updated'));

    // 3. Played At (UTC ISO from footer stamp or fallback)
    const footText = doc.querySelector('.mrv-foot')?.textContent ?? '';
    const utcMatch = footText.match(/(\d{1,2}:\d{2})\s*UTC/);
    const metaDesc = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    const dateMatch = metaDesc.match(/(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})\s+([A-Za-z]{3})/);
    let playedAtUtc = new Date().toISOString();
    if (dateMatch && utcMatch) {
        const year = new Date().getUTCFullYear();
        const parsed = new Date(`${dateMatch[2]} ${dateMatch[3]} ${year} ${utcMatch[1]}:00 UTC`);
        if (!Number.isNaN(parsed.getTime())) playedAtUtc = parsed.toISOString();
    }

    // 4. Team K/D lookup from .mrv-fx .cells
    const fxByFaction = new Map<FactionName, { tag: string; kills: number; deaths: number; kd: number }>();
    doc.querySelectorAll('.mrv-fx .cells li').forEach((li) => {
        const faction = normalizeFaction(li.querySelector('.nm b')?.textContent ?? '');
        const tag = li.querySelector('.nm span')?.textContent?.trim() ?? '';
        const dds = [...li.querySelectorAll('dl dd')].map((d) => readText(d));
        fxByFaction.set(faction, {
            tag,
            kills: parseIntSafe(dds[0]),
            deaths: parseIntSafe(dds[1]),
            kd: parseFloatSafe(dds[2])
        });
    });

    // 5. Standings
    const teams: MatchTeam[] = [...doc.querySelectorAll('.race .lane-r')].map((lane, idx) => {
        const nameLink = lane.querySelector('h2 a');
        const name = nameLink?.textContent?.trim() ?? 'Unknown';
        const slug = (nameLink?.getAttribute('href') ?? '').split('/').pop() ?? '';
        const smallText = lane.querySelector('.who small')?.textContent ?? '';
        const faction = normalizeFaction(smallText);
        const eloText = lane.querySelector('.who small .chip')?.textContent ?? '0';
        const eloDelta = parseIntSafe(eloText);
        const score = parseIntSafe(readText(lane.querySelector('.sc')));
        const fx = fxByFaction.get(faction);

        return {
            rank: idx + 1,
            tag: fx?.tag || slug.slice(0, 4).toUpperCase(),
            name,
            slug,
            faction,
            score,
            kills: fx?.kills ?? 0,
            deaths: fx?.deaths ?? 0,
            kd: fx?.kd ?? 0,
            eloDelta
        };
    });

    const teamByFaction = new Map<FactionName, MatchTeam>();
    teams.forEach((t) => teamByFaction.set(t.faction, t));

    // 6. Totals
    const boardStats = [...doc.querySelectorAll('.mrp-board .mrp-stat')];
    const getStatVal = (label: string) =>
        boardStats.find((s) => (s.querySelector('.k')?.textContent ?? '').toLowerCase().includes(label));

    const killsEl = getStatVal('kills');
    const kills = parseIntSafe(readText(killsEl?.querySelector('.v')));
    const killsSmall = killsEl?.querySelector('small')?.textContent ?? '';
    const deaths = parseIntSafe(killsSmall.match(/(\d[\d,]*)\s*deaths?/i)?.[1]);
    const suicides = parseIntSafe(killsSmall.match(/(\d[\d,]*)\s*suicides?/i)?.[1]);

    const hsEl = getStatVal('headshots');
    const headshots = parseIntSafe(readText(hsEl?.querySelector('.v')));
    const headshotPct = parseIntSafe(hsEl?.querySelector('small')?.textContent);

    const paceEl = getStatVal('kill pace');
    const killsPerMin = parseFloatSafe(readText(paceEl?.querySelector('.v')));
    const durationMinutes = parseIntSafe(paceEl?.querySelector('small')?.textContent?.match(/(\d+)\s*min/i)?.[1]);

    const players = parseIntSafe(readText(getStatVal('players')?.querySelector('.v')));
    const teamkills = parseIntSafe(readText(getStatVal('teamkills')?.querySelector('.v')));

    // Peak bar
    const peakCol = doc.querySelector('.mrp-bars .mrp-col.peak');
    const peakKills = peakCol ? parseIntSafe(readText(peakCol.querySelector('em'))) : undefined;
    const stepText = doc.querySelector('[aria-label="Kills over time"] .mrp-h small')?.textContent ?? '';
    const peakMinutes = parseIntSafe(stepText) || undefined;

    // 7. Distance buckets
    const distHeader = doc.querySelector('[aria-label="Distance"] .mrp-h small')?.textContent ?? '';
    const avgDistanceMeters = parseFloatSafe(distHeader);
    const distanceBuckets: DistanceBucket[] = [
        ...doc.querySelectorAll('[aria-label="Distance"] .mrp-hbars li')
    ].map((li) => ({
        range: li.querySelector('span')?.textContent?.trim() ?? '',
        kills: parseIntSafe(li.querySelector('em')?.childNodes[0]?.textContent),
        sharePct: parseIntSafe(li.querySelector('em small')?.textContent)
    }));

    // 8. Weapons
    const weapons: MatchWeaponStat[] = [
        ...doc.querySelectorAll('.mrp-weapons li')
    ].map((li) => ({
        name: li.querySelector('.mrp-wn .a')?.textContent?.trim() ?? 'Unknown',
        kills: parseIntSafe(li.querySelector('em')?.childNodes[0]?.textContent),
        headshots: parseIntSafe(li.querySelector('em small')?.textContent)
    }));

    // 9. Top 10 Players (podium 1–3 + rail 4–10)
    const topPlayers: MatchPlayer[] = [];
    doc.querySelectorAll('.mrp-podium li').forEach((li, idx) => {
        const faction = normalizeFaction(li.querySelector('.fname')?.textContent ?? '');
        const team = teamFromLogoImg(li.querySelector('img.team-mark'), teams, faction, teamByFaction);
        const dds = [...li.querySelectorAll('.st dd')].map((d) => parseIntSafe(readText(d)));
        topPlayers.push({
            rank: idx + 1,
            name: li.querySelector('h4')?.textContent?.trim() ?? '',
            teamTag: team?.tag ?? faction,
            teamSlug: team?.slug ?? '',
            faction: team?.faction ?? faction,
            kills: dds[0] ?? 0,
            deaths: dds[1] ?? 0,
            headshots: dds[2] ?? 0,
            kd: parseFloatSafe(readText(li.querySelector('.kd')))
        });
    });

    doc.querySelectorAll('.mrp-rail li').forEach((li, idx) => {
        const faction = normalizeFaction(li.querySelector('.sr')?.textContent ?? '');
        const team = teamFromLogoImg(li.querySelector('img.team-mark'), teams, faction, teamByFaction);
        const smallText = li.querySelector('small')?.textContent ?? '';
        topPlayers.push({
            rank: idx + 4,
            name: li.querySelector('.nm')?.textContent?.trim() ?? '',
            teamTag: team?.tag ?? faction,
            teamSlug: team?.slug ?? '',
            faction: team?.faction ?? faction,
            kills: parseIntSafe(smallText.match(/(\d+)\s*K/i)?.[1]),
            deaths: parseIntSafe(smallText.match(/(\d+)\s*D/i)?.[1]),
            headshots: parseIntSafe(smallText.match(/(\d+)\s*HS/i)?.[1]),
            kd: parseFloatSafe(readText(li.querySelector('.kd')))
        });
    });

    // 10. Awards from Match Honours & Highlights
    const awards: MatchAwards = {};
    doc.querySelectorAll('.mh-grid .mh-card').forEach((card) => {
        const kind = (card.querySelector('.mh-k')?.textContent ?? '').toLowerCase();
        const player = card.querySelector('.mh-name')?.textContent?.trim() ?? '';
        const faction = normalizeFaction(card.querySelector('.mh-fac')?.textContent ?? '');
        const team = teamFromLogoImg(card.querySelector('img.team-mark'), teams, faction, teamByFaction);
        const base = {
            player,
            teamTag: team?.tag ?? faction,
            teamSlug: team?.slug ?? '',
            faction: team?.faction ?? faction
        };
        const valText = readText(card.querySelector('.mh-v b'));

        if (kind === 'mvp') {
            const dds = [...card.querySelectorAll('.mh-stats dd')].map((d) => parseIntSafe(readText(d)));
            const k = dds[0] ?? 0;
            const d = dds[3] ?? 0;
            awards.mvp = { ...base, kills: k, deaths: d, kd: d > 0 ? k / d : k };
        } else if (kind.includes('longest streak')) {
            awards.longestStreak = { ...base, streak: parseIntSafe(valText) };
        } else if (kind.includes('most headshots')) {
            awards.mostHeadshots = { ...base, headshots: parseIntSafe(valText) };
        } else if (kind.includes('sharpshooter')) {
            const weapon = card.querySelector('.mh-meta span:nth-child(2)')?.textContent?.trim() ?? '';
            awards.longestShot = { ...base, distanceMeters: parseIntSafe(valText), weapon };
        } else if (kind.includes('wallbanger')) {
            awards.wallbanger = { ...base, coverKills: parseIntSafe(valText) };
        } else if (kind.includes('survivor')) {
            awards.survivor = { ...base, deaths: parseIntSafe(valText) };
        }
    });

    doc.querySelectorAll('.mrv-hl .mrv-hlc').forEach((hl) => {
        const kind = (hl.querySelector('.k')?.textContent ?? '').toLowerCase();
        if (kind.includes('first blood')) {
            const player = hl.querySelector('.v .plink, .v span:last-child')?.textContent?.trim() ?? '';
            const victim = hl.querySelector('.fbv span:last-child')?.textContent?.trim() ?? '';
            const team = teamFromLogoImg(hl.querySelector('.fbk img.team-mark'), teams, undefined, teamByFaction);
            awards.firstBlood = {
                player,
                teamTag: team?.tag ?? '',
                teamSlug: team?.slug ?? '',
                faction: team?.faction ?? 'Valkyra',
                victim
            };
        } else if (kind.includes('best k/d')) {
            const player = hl.querySelector('.who .plink, .who > span:last-child')?.textContent?.trim() ?? '';
            const small = hl.querySelector('small')?.textContent ?? '';
            const k = parseIntSafe(small.match(/(\d+)\s*kills?/i)?.[1]);
            const d = parseIntSafe(small.match(/(\d+)\s*deaths?/i)?.[1]);
            const team = teamFromLogoImg(hl.querySelector('.who img.team-mark'), teams, undefined, teamByFaction);
            awards.bestKd = {
                player,
                teamTag: team?.tag ?? '',
                teamSlug: team?.slug ?? '',
                faction: team?.faction ?? 'Valkyra',
                kills: k,
                deaths: d,
                kd: parseFloatSafe(readText(hl.querySelector('.v')))
            };
        } else if (kind.includes('most vehicle kills')) {
            const player = hl.querySelector('.who > span:last-child')?.textContent?.trim() ?? '';
            const vKills = parseIntSafe(readText(hl.querySelector('.v')));
            const team = teamFromLogoImg(hl.querySelector('.who img.team-mark'), teams, undefined, teamByFaction);
            if (vKills > 0 && (!kills || vKills <= kills)) {
                awards.mostVehicleKills = {
                    player,
                    teamTag: team?.tag ?? '',
                    teamSlug: team?.slug ?? '',
                    faction: team?.faction ?? 'Valkyra',
                    kills: vKills
                };
            }
            if (awards.mvp && awards.mvp.player === player && vKills > 0 && (!kills || vKills <= kills)) {
                awards.mvp.vehicleKills = vKills;
            }
        }
    });

    return {
        id,
        map: mapRaw,
        layout: layoutRaw,
        weather: weatherRaw,
        playedAtUtc,
        isRated,
        eloUpdated,
        teams,
        awards,
        topPlayers,
        totals: {
            kills,
            deaths,
            suicides,
            headshots,
            headshotPct,
            teamkills,
            players,
            durationMinutes,
            killsPerMin,
            peakKills,
            peakMinutes,
            avgDistanceMeters
        },
        weapons,
        distanceBuckets
    };
}