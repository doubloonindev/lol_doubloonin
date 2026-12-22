import type {
    DistanceBucket,
    FactionName,
    MatchAwards,
    MatchPlayer,
    MatchTeam,
    MatchWeaponStat,
    WardogsMatch
} from './formatMatchPosts';

const GWL_BASE = 'https://gwl.gg';
const DEFAULT_STATS_FN_HASH =
    'daad5c1cd7303c6e9af0e116e6969a5e2ea647cbbebe453d0d312db821443e22';

const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MAP_DISPLAY_NAMES: Record<string, string> = {
    sabatulo: 'Sabatulo',
    'north-america': 'Zestafona',
    kavkazi: 'Bakurani',
    europe: 'Ozeti'
};

const WEAPON_DISPLAY_NAMES: Record<string, string> = {
    'Id.Item.M4': 'M4',
    'Id.Item.WEPN_029': 'Galil',
    'Id.Item.SV98': 'SV98',
    'Id.Item.M67Grenade': 'M67 Grenade',
    'Id.Item.CGM4': 'Carl Gustaf M4',
    'Id.Item.AK74M': 'AK-74M',
    'Id.Item.SKS': 'SKS',
    'Id.Item.TAR21': 'TAR-21',
    'Id.Item.MP9': 'AMP-9',
    'Id.Item.M500': 'M500',
    'Id.Item.RPG7': 'RPG-7',
    'Id.Item.Claymore': 'Claymore',
    'Id.Item.C4Explosive': 'C4 Explosive',
    'ID.Item.ATMine': 'AT Mine',
    'Id.Item.Launcher_04': 'Stingray Launcher',
    'Id.Vehicle.WeaponExtension.ROT_03.MountedMachineGun': 'Heli M134D Minigun',
    'Id.Vehicle.WeaponExtension.ROT_02.30mmCannon': 'Heli 30mm Cannon',
    'Id.Vehicle.WeaponExtension.ROT_02.122mm': 'Heli B Rocket Pods',
    'Id.Vehicle.WeaponExtension.TNK_01.Artillery': 'Artillery',
    'Id.Vehicle.WeaponExtension.TNK_01.MountedMachineGun': 'Tank MG',
    'Id.Vehicle.WeaponExtension.STN_02.MainCannon': '2A6 120mm Cannon',
    'Id.Vehicle.WeaponExtension.STN_03.MainBarrel': 'Tank Main Barrel',
    'Id.Vehicle.WeaponExtension.STN_06.MountedMachineGun': 'Mounted MG',
    'Id.Vehicle.WeaponExtension.WHL_05.RingMinigun': 'Vehicle Ring Minigun'
};

// ============================================================================
// 1. SEROVAL WIRE-FORMAT DECODER
// ============================================================================
function unescapeSerovalString(str: string): string {
    return str.replace(/\\x([0-9A-Fa-f]{2})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
    );
}

export function decodeSeroval(root: any): any {
    const refs = new Map<number, any>();

    function walk(node: any): any {
        if (!node || typeof node !== 'object') return node;

        switch (node.t) {
            case 0: // Number
                return node.s;
            case 1: // String
                return unescapeSerovalString(String(node.s ?? ''));
            case 2: // Primitive constant
                if (node.s === 0) return null;
                if (node.s === 1) return undefined;
                if (node.s === 2) return true;
                if (node.s === 3) return false;
                if (node.s === 4) return NaN;
                if (node.s === 5) return Infinity;
                if (node.s === 6) return -Infinity;
                return 0;
            case 3: // BigInt
                return Number(node.s);
            case 4: // Back-reference
                return refs.get(node.i);
            case 5: // Date -> keep ISO string for JSONB storage
                refs.set(node.i, node.s);
                return node.s;
            case 9: {
                // Array
                const arr: any[] = [];
                if (typeof node.i === 'number') refs.set(node.i, arr);
                for (const item of node.a ?? []) arr.push(walk(item));
                return arr;
            }
            case 10: {
                // Plain object
                const obj: Record<string, any> = {};
                if (typeof node.i === 'number') refs.set(node.i, obj);
                const keys: string[] = node.p?.k ?? [];
                const vals: any[] = node.p?.v ?? [];
                for (let idx = 0; idx < keys.length; idx++) {
                    obj[keys[idx]] = walk(vals[idx]);
                }
                return obj;
            }
            default:
                return node.s ?? null;
        }
    }

    return walk(root);
}

// ============================================================================
// 2. HELPERS FOR DISPLAY FORMATTING
// ============================================================================
function normalizeFaction(raw: string | null | undefined): FactionName {
    const v = (raw ?? '').toLowerCase();
    if (v === 'valkyra') return 'Valkyra';
    if (v === 'manticore') return 'Manticore';
    return 'Lonestar';
}

function formatWeather(raw: string | null | undefined): string {
    if (!raw) return 'Any Weather';
    return raw.replace(/([a-z])([A-Z])/g, '$1 $2').trim();
}

function formatWeaponName(raw: string | null | undefined): string {
    if (!raw) return 'Unknown';
    if (WEAPON_DISPLAY_NAMES[raw]) return WEAPON_DISPLAY_NAMES[raw];
    const lastSegment = raw.split('.').pop() ?? raw;
    return lastSegment
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .trim();
}

function formatAwardPlayerName(name: string, teamTag?: string | null): string {
    if (!teamTag || name.startsWith('[') || name.includes(teamTag)) return name;
    return `[${teamTag}] ${name}`;
}

// Extract the balanced JS object literal for `match:$R[n]={...}` from $_TSR.router
function extractTsrMatchObject(html: string): any | null {
    const markerMatch = html.match(/match:\$R\[\d+\]=\{/);
    if (!markerMatch || markerMatch.index === undefined) return null;

    const startIdx = markerMatch.index + markerMatch[0].length - 1;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;

    for (let i = startIdx; i < html.length; i++) {
        const ch = html[i];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === '"') {
                inString = false;
            }
            continue;
        }
        if (ch === '"') {
            inString = true;
        } else if (ch === '{') {
            depth++;
        } else if (ch === '}') {
            depth--;
            if (depth === 0) {
                endIdx = i + 1;
                break;
            }
        }
    }

    if (endIdx === -1) return null;
    const rawObj = html.slice(startIdx, endIdx);

    // Convert seroval JS literal into valid JSON without touching string contents
    const jsonStr = rawObj.replace(
        /new Date\("([^"]*)"\)|"(?:\\.|[^"\\])*"|\$R\[\d+\]=|\$R\[\d+\]|!0\b|!1\b|\bvoid 0\b|\bundefined\b|([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*:)/g,
        (token, dateIso, key) => {
            if (dateIso !== undefined) return JSON.stringify(dateIso);
            if (token.startsWith('"')) return token;
            if (token.startsWith('$R[') && token.endsWith('=')) return '';
            if (token.startsWith('$R[')) return 'null';
            if (token === '!0') return 'true';
            if (token === '!1') return 'false';
            if (token === 'void 0' || token === 'undefined') return 'null';
            if (key) return `"${key}"`;
            return token;
        }
    );

    return JSON.parse(jsonStr);
}

// Pull the human-readable zone/layout label (e.g. "Hospital - Default") from meta description
function extractLayoutFromMeta(html: string, mapName: string, fallbackLayer?: string | null): string {
    const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
    if (descMatch) {
        // Example: "... 3rd Oceanic Ocelots 38. Sabatulo Hospital - Default, OCE, Sun 20 Dec."
        const re = new RegExp(`${mapName}\\s+([^,]+),`, 'i');
        const zoneMatch = descMatch[1].match(re);
        if (zoneMatch?.[1]) return zoneMatch[1].trim();
    }
    return fallbackLayer || 'Default';
}

// ============================================================================
// 3. PUBLIC FETCHERS
// ============================================================================
export async function fetchRecentMatchIds(limit = 15): Promise<number[]> {
    const res = await fetch(`${GWL_BASE}/matches?tab=results`, {
        headers: { 'user-agent': USER_AGENT }
    });
    if (!res.ok) throw new Error(`Failed to fetch results list (${res.status})`);
    const html = await res.text();

    const unique = new Set<number>();
    for (const m of html.matchAll(/\/matches\/(\d+)/g)) {
        unique.add(Number(m[1]));
        if (unique.size >= limit) break;
    }
    return [...unique];
}

async function fetchMatchStats(matchId: number, fnHash = DEFAULT_STATS_FN_HASH): Promise<any | null> {
    const payloadObj = {
        t: {
            t: 10,
            i: 0,
            p: {
                k: ['data'],
                v: [
                    {
                        t: 10,
                        i: 1,
                        p: {
                            k: ['matchId'],
                            v: [{ t: 1, s: String(matchId) }]
                        },
                        o: 0
                    }
                ]
            },
            o: 0
        },
        f: 127,
        m: []
    };

    const url = `${GWL_BASE}/_serverFn/${fnHash}?payload=${encodeURIComponent(JSON.stringify(payloadObj))}`;
    const res = await fetch(url, {
        headers: {
            accept: 'application/x-tss-framed, application/x-ndjson, application/json',
            'user-agent': USER_AGENT,
            'x-tsr-serverfn': 'true'
        }
    });

    if (!res.ok) {
        throw new Error(`GWL stats _serverFn returned ${res.status} for match ${matchId}`);
    }

    const rawJson = await res.json();
    const decoded = decodeSeroval(rawJson);
    return decoded?.result ?? null;
}

// ============================================================================
// 4. FULL MATCH SCRAPE + NORMALIZATION
// ============================================================================
export interface ScrapedMatchBundle {
    match: WardogsMatch;
    summaryLabel: string;
    status: string;
}

export async function scrapeWardogsMatch(
    matchId: number,
    options?: { fnHash?: string }
): Promise<ScrapedMatchBundle | null> {
    const pageRes = await fetch(`${GWL_BASE}/matches/${matchId}`, {
        headers: { 'user-agent': USER_AGENT }
    });
    if (!pageRes.ok) {
        throw new Error(`Failed to fetch match page ${matchId} (${pageRes.status})`);
    }
    const html = await pageRes.text();
    const meta = extractTsrMatchObject(html);
    if (!meta) return null;

    // Wait until a match is confirmed before caching final posts
    const stats = await fetchMatchStats(matchId, options?.fnHash ?? DEFAULT_STATS_FN_HASH);
    if (!stats?.report) return null;

    const report = stats.report;
    const rawTeams: any[] = stats.teams ?? [];
    const teamBySlug = new Map<string, any>();
    const teamByTag = new Map<string, any>();
    const teamByFaction = new Map<FactionName, any>();

    for (const t of rawTeams) {
        teamBySlug.set(t.teamId, t);
        if (t.tag) teamByTag.set(String(t.tag).toUpperCase(), t);
    }

    for (const ft of stats.factionTeams ?? []) {
        const team = teamBySlug.get(ft.teamId);
        if (team) teamByFaction.set(normalizeFaction(ft.faction), team);
    }

    // Build Standings sorted by placement
    const teams: MatchTeam[] = (meta.sides ?? [])
        .map((side: any) => {
            const faction = normalizeFaction(side.factionCode);
            const rosterTeam = teamBySlug.get(side.teamId) ?? teamByFaction.get(faction);
            const players: any[] = rosterTeam?.players ?? [];
            const kills = players.reduce((acc, p) => acc + Number(p.kills ?? 0), 0);
            const deaths = players.reduce((acc, p) => acc + Number(p.deaths ?? 0), 0);

            return {
                rank: Number(side.placement ?? 99),
                tag: rosterTeam?.tag ?? side.teamId.toUpperCase(),
                name: rosterTeam?.name ?? side.teamId,
                slug: side.teamId,
                faction,
                score: Number(side.score ?? 0),
                // points: side.points != null ? Number(side.points) : undefined,
                kills,
                deaths,
                kd: deaths > 0 ? kills / deaths : kills,
                eloDelta: Number(side.eloDelta ?? 0)
            } satisfies MatchTeam;
        })
        .sort((a: MatchTeam, b: MatchTeam) => a.rank - b.rank);

    // Helper to resolve team tag/slug/faction for any award entry
    const resolveAwardTeam = (teamTag?: string | null, playerName?: string) => {
        const byTag = teamTag ? teamByTag.get(String(teamTag).toUpperCase()) : undefined;
        let team = byTag;
        if (!team && playerName) {
            team = rawTeams.find((t) =>
                (t.players ?? []).some((p: any) => p.name === playerName)
            );
        }
        const matchedStanding =
            teams.find((t) => t.slug === team?.teamId) ??
            teams.find((t) => t.tag.toUpperCase() === String(teamTag ?? '').toUpperCase()) ??
            teams[0];

        return {
            teamTag: matchedStanding?.tag ?? teamTag ?? '—',
            teamSlug: matchedStanding?.slug ?? team?.teamId ?? '',
            faction: matchedStanding?.faction ?? ('Valkyra' as FactionName)
        };
    };

    const highlightsByKey = new Map<string, any>();
    for (const h of stats.highlights ?? []) highlightsByKey.set(h.key, h);

    const awardsByKey = new Map<string, any>();
    for (const a of stats.awards ?? []) awardsByKey.set(a.key, a);

    // Map Match Honours / Awards
    const awards: MatchAwards = {};
    const mvpAward = awardsByKey.get('mvp');
    const mostKillsHl = highlightsByKey.get('most_kills');
    const bestKdHl = highlightsByKey.get('best_kd');
    const vehicleHl = highlightsByKey.get('most_vehicle_kills');
    const ricochetAward = awardsByKey.get('ricochet');

    if (mvpAward || mostKillsHl) {
        const name = mvpAward?.name ?? mostKillsHl?.name;
        const teamTag = mvpAward?.teamTag ?? mostKillsHl?.teamTag;
        const kills = Number(mvpAward?.stats?.kills ?? mostKillsHl?.value ?? 0);
        const deaths = Number(mvpAward?.stats?.deaths ?? 0);
        const resolved = resolveAwardTeam(teamTag, name);

        awards.mvp = {
            player: formatAwardPlayerName(name, teamTag),
            ...resolved,
            kills,
            deaths,
            kd: deaths > 0 ? kills / deaths : kills,
            vehicleKills:
                vehicleHl?.name === name ? Number(vehicleHl.value) || undefined : undefined,
            ricochets:
                ricochetAward?.name === name ? Number(ricochetAward.value) || undefined : undefined
        };
    }

    if (bestKdHl) {
        const kdMatch = String(bestKdHl.note ?? '').match(/(\d+)\s*kills?,\s*(\d+)\s*deaths?/i);
        const kills = kdMatch ? Number(kdMatch[1]) : 0;
        const deaths = kdMatch ? Number(kdMatch[2]) : 0;
        const resolved = resolveAwardTeam(bestKdHl.teamTag, bestKdHl.name);
        awards.bestKd = {
            player: formatAwardPlayerName(bestKdHl.name, bestKdHl.teamTag),
            ...resolved,
            kills,
            deaths,
            kd: Number(bestKdHl.value ?? (deaths > 0 ? kills / deaths : kills))
        };
    }

    const streakSrc = awardsByKey.get('longest_streak') ?? highlightsByKey.get('longest_streak');
    if (streakSrc) {
        awards.longestStreak = {
            player: formatAwardPlayerName(streakSrc.name, streakSrc.teamTag),
            ...resolveAwardTeam(streakSrc.teamTag, streakSrc.name),
            streak: Number(streakSrc.value ?? streakSrc.stats?.bestStreak ?? 0)
        };
    }

    const fbHl = highlightsByKey.get('first_blood');
    if (fbHl) {
        awards.firstBlood = {
            player: formatAwardPlayerName(fbHl.name, fbHl.teamTag),
            ...resolveAwardTeam(fbHl.teamTag, fbHl.name),
            victim: String(fbHl.value ?? 'Unknown')
        };
    }

    const hsSrc = awardsByKey.get('most_headshots') ?? highlightsByKey.get('most_headshots');
    if (hsSrc) {
        awards.mostHeadshots = {
            player: formatAwardPlayerName(hsSrc.name, hsSrc.teamTag),
            ...resolveAwardTeam(hsSrc.teamTag, hsSrc.name),
            headshots: Number(hsSrc.value ?? hsSrc.stats?.headshots ?? 0)
        };
    }

    if (vehicleHl) {
        awards.mostVehicleKills = {
            player: formatAwardPlayerName(vehicleHl.name, vehicleHl.teamTag),
            ...resolveAwardTeam(vehicleHl.teamTag, vehicleHl.name),
            kills: Number(vehicleHl.value ?? 0)
        };
    }

    const longShotHl = highlightsByKey.get('longest_shot');
    const sharpAward = awardsByKey.get('sharpshooter');
    if (longShotHl || sharpAward || report.longest) {
        const name = longShotHl?.name ?? sharpAward?.name ?? report.longest?.killer;
        const teamTag = longShotHl?.teamTag ?? sharpAward?.teamTag;
        const dist = Math.round(
            Number(sharpAward?.value ?? report.longest?.metres ?? parseFloat(longShotHl?.value ?? '0'))
        );
        const rawWeapon = longShotHl?.note ?? sharpAward?.note ?? report.longest?.weapon;
        awards.longestShot = {
            player: formatAwardPlayerName(name, teamTag),
            ...resolveAwardTeam(teamTag, name),
            distanceMeters: dist,
            weapon: formatWeaponName(rawWeapon)
        };
    }

    const wallbanger = awardsByKey.get('wallbanger');
    if (wallbanger) {
        awards.wallbanger = {
            player: formatAwardPlayerName(wallbanger.name, wallbanger.teamTag),
            ...resolveAwardTeam(wallbanger.teamTag, wallbanger.name),
            coverKills: Number(wallbanger.value ?? 0)
        };
    }

    const survivor = awardsByKey.get('survivor');
    if (survivor) {
        awards.survivor = {
            player: formatAwardPlayerName(survivor.name, survivor.teamTag),
            ...resolveAwardTeam(survivor.teamTag, survivor.name),
            deaths: Number(survivor.value ?? survivor.stats?.deaths ?? 0)
        };
    }

    // Top 10 Players
    const topPlayers: MatchPlayer[] = (report.players ?? []).slice(0, 10).map((p: any, idx: number) => {
        const faction = normalizeFaction(p.faction);
        const team = teams.find((t) => t.faction === faction);
        return {
            rank: idx + 1,
            name: p.name,
            teamTag: team?.tag ?? faction,
            teamSlug: team?.slug ?? '',
            faction,
            kills: Number(p.kills ?? 0),
            deaths: Number(p.deaths ?? 0),
            headshots: Number(p.headshots ?? 0),
            kd: Number(p.kd ?? (p.deaths > 0 ? p.kills / p.deaths : p.kills))
        };
    });

    // Weapons
    const weapons: MatchWeaponStat[] = (report.weapons ?? []).map((w: any) => ({
        name: formatWeaponName(w.item),
        kills: Number(w.kills ?? 0),
        headshots: Number(w.headshots ?? 0)
    }));

    // Engagement Distance Buckets
    const rawDist: Array<{ label: string; count: number }> = report.distance ?? [];
    const totalDistKills = rawDist.reduce((sum, b) => sum + Number(b.count ?? 0), 0);
    const distanceBuckets: DistanceBucket[] = rawDist.map((b) => ({
        range: b.label.endsWith('m') ? b.label : `${b.label} m`,
        kills: Number(b.count ?? 0),
        sharePct: totalDistKills > 0 ? Math.round((Number(b.count ?? 0) / totalDistKills) * 100) : 0
    }));

    // Totals + Peak Pace
    const totalsRaw = report.totals ?? {};
    const totalKills = Number(totalsRaw.kills ?? stats.kills ?? 0);
    const totalHeadshots = Number(totalsRaw.headshots ?? 0);
    const durationMinutes = Number(report.durationMin ?? 0);
    const timelineKills: number[] = report.timeline?.kills ?? [];
    const peakKills = timelineKills.length > 0 ? Math.max(...timelineKills) : undefined;
    const peakMinutes = report.timeline?.bucketSeconds
        ? Math.round(Number(report.timeline.bucketSeconds) / 60)
        : undefined;

    const mapName = MAP_DISPLAY_NAMES[String(meta.mapId ?? '').toLowerCase()] ?? meta.mapId ?? 'Unknown';
    const layout = extractLayoutFromMeta(html, mapName, meta.layerKey);
    const weather = formatWeather(meta.weather);

    const match: WardogsMatch = {
        id: matchId,
        map: mapName,
        layout,
        weather,
        playedAtUtc: meta.startsAt ?? report.startedAt ?? new Date().toISOString(),
        isRated: Boolean(meta.rated),
        eloUpdated: Boolean(meta.rated && meta.status === 'confirmed'),
        teams,
        awards,
        topPlayers,
        totals: {
            kills: totalKills,
            deaths: totalsRaw.deaths != null ? Number(totalsRaw.deaths) : undefined,
            suicides: totalsRaw.suicides != null ? Number(totalsRaw.suicides) : undefined,
            headshots: totalHeadshots,
            headshotPct: totalKills > 0 ? Math.round((totalHeadshots / totalKills) * 100) : 0,
            teamkills: Number(totalsRaw.teamKills ?? 0),
            players: Number(totalsRaw.players ?? 0),
            durationMinutes,
            killsPerMin: durationMinutes > 0 ? totalKills / durationMinutes : 0,
            peakKills,
            peakMinutes,
            avgDistanceMeters: Number(totalsRaw.averageM ?? 0)
        },
        weapons,
        distanceBuckets
    };

    const summaryLabel = teams.map((t) => t.tag).join(' vs ');

    return {
        match,
        summaryLabel,
        status: String(meta.status ?? 'confirmed')
    };
}