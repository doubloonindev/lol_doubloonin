import type { EloLadderEntry } from './parseStandingsHtml';

export type FactionName = 'Valkyra' | 'Manticore' | 'Lonestar';

export interface MatchTeam {
    rank: number;
    tag: string;
    name: string;
    slug: string;
    faction: FactionName;
    score: number;
    kills: number;
    deaths: number;
    kd: number;
    eloDelta: number; // positive or negative integer
}

export interface MatchPlayer {
    rank: number;
    name: string; // e.g. "[TAB] areugonnabackurbredrin"
    teamTag: string;
    teamSlug: string;
    faction: FactionName;
    kills: number;
    deaths: number;
    headshots: number;
    kd: number;
}

export interface MatchAwards {
    mvp?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        kills: number;
        deaths: number;
        kd: number;
        vehicleKills?: number;
        ricochets?: number;
    };
    bestKd?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        kills: number;
        deaths: number;
        kd: number;
    };
    longestStreak?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        streak: number;
    };
    firstBlood?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        victim: string;
    };
    mostHeadshots?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        headshots: number;
    };
    mostVehicleKills?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        kills: number;
    };
    longestShot?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        distanceMeters: number;
        weapon: string;
    };
    wallbanger?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        coverKills: number;
    };
    survivor?: {
        player: string;
        teamTag: string;
        teamSlug: string;
        faction: FactionName;
        deaths: number;
    };
}

export interface MatchWeaponStat {
    name: string;
    kills: number;
    headshots: number;
}

export interface DistanceBucket {
    range: string; // e.g. "<10 m", "50–100 m"
    kills: number;
    sharePct: number;
}

export interface WardogsMatch {
    id: number;
    map: string;          // e.g. "Sabatulo"
    layout: string;       // e.g. "Hospital - Default" or "Default"
    weather: string;      // e.g. "Day Late Grey", "Day Clear"
    playedAtUtc: string;  // ISO string, e.g. "2026-12-20T02:30:00Z"
    isRated: boolean;
    eloUpdated: boolean;
    teams: MatchTeam[];
    awards: MatchAwards;
    topPlayers: MatchPlayer[];
    totals: {
        kills: number;
        deaths?: number;
        suicides?: number;
        headshots: number;
        headshotPct: number;
        teamkills: number;
        players: number;
        durationMinutes: number;
        killsPerMin: number;
        peakKills?: number;
        peakMinutes?: number;
        avgDistanceMeters: number;
    };
    weapons: MatchWeaponStat[];
    distanceBuckets?: DistanceBucket[];
}

const FACTION_META: Record<FactionName, { discord: string; unicode: string }> = {
    Valkyra: { discord: ':red_circle:', unicode: '🔴' },
    Manticore: { discord: ':green_circle:', unicode: '🟢' },
    Lonestar: { discord: ':blue_circle:', unicode: '🔵' }
};

const ZH_LAYOUT_TERMS: Record<string, string> = {
    Hospital: '医院',
    Default: '默认'
};

const ZH_WEATHER: Record<string, string> = {
    'Day Late Grey': '傍晚阴天',
    'Day Clear': '白天晴朗',
    'Day Overcast': '白天阴天',
    'Night Clear': '夜晚晴朗'
};

const ZH_WEAPONS: Record<string, string> = {
    'Heli M134D Minigun': '直升机 M134D 机枪',
    'Heli B Rocket Pods': '直升机 B 型火箭巢',
    'M67 Grenade': 'M67 手雷'
};

const ZH_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const DISCORD_INTRO =
    '> New to competitive WARDOGS? **Global Wardogs League (GWL)** is an organized community league where clans face off for the fun, glory, and bragging rights!';

const KOOK_INTRO =
    '首次了解竞技向 WARDOGS？Global Wardogs League (GWL) 是一个有组织的社区联赛，各战队为荣誉、乐趣与战绩而战！欢迎任何战队加入争夺最强之师。';

function formatMapHeader(map: string, layout: string): string {
    const cleanLayout = layout.trim();
    if (!cleanLayout || cleanLayout.toLowerCase() === 'default') {
        return map;
    }
    return `${map} (${cleanLayout})`;
}

function toAsciiSafe(text: string): string {
    return text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x00-\x7F]/g, '');
}

function escapeRedditCell(text: string): string {
    return text
        .replace(/[\r\n]+/g, ' ')
        .replace(/\|/g, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/([*_~`^\[\]])/g, '\\$1')
        .trim();
}

function isMatchTeam(entry: EloLadderEntry, m: WardogsMatch): boolean {
    return m.teams.some(
        (t) =>
            (t.slug && entry.slug && t.slug === entry.slug) ||
            (t.tag && entry.tag && t.tag.toUpperCase() === entry.tag.toUpperCase())
    );
}

function buildEloDeltaMap(teams: MatchTeam[]): Map<string, number> {
    const map = new Map<string, number>();
    for (const t of teams) {
        if (t.slug) map.set(`slug:${t.slug.toLowerCase()}`, t.eloDelta);
        if (t.tag) map.set(`tag:${t.tag.toUpperCase()}`, t.eloDelta);
    }
    return map;
}

function lookupEloDelta(map: Map<string, number>, entry: EloLadderEntry): number | undefined {
    return (
        map.get(`slug:${entry.slug.toLowerCase()}`) ??
        map.get(`tag:${entry.tag.toUpperCase()}`)
    );
}

function formatBracketedTeam(tag: string, name: string): string {
    const cleanTag = tag.trim();
    const cleanName = name.trim();
    if (!cleanTag) return cleanName;
    if (!cleanName) return `[${cleanTag}]`;
    return cleanTag.toUpperCase() === cleanName.toUpperCase()
        ? `[${cleanTag}]`
        : `[${cleanTag}] ${cleanName}`;
}

function num(n: number): string {
    return n.toLocaleString('en-US');
}

function ordinal(rank: number): string {
    if (rank === 1) return '1st';
    if (rank === 2) return '2nd';
    if (rank === 3) return '3rd';
    return `${rank}th`;
}

function discordMedal(rank: number): string {
    return rank === 1 ? ':first_place:' : rank === 2 ? ':second_place:' : ':third_place:';
}

function unicodeMedal(rank: number): string {
    return rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
}

function translateLayoutZh(layout: string): string {
    return layout
        .split(' - ')
        .map((part) => ZH_LAYOUT_TERMS[part.trim()] ?? part.trim())
        .join(' - ');
}

function translateWeaponZh(weapon: string): string {
    return ZH_WEAPONS[weapon] ?? weapon;
}

function formatUtcEnglish(iso: string): string {
    const d = new Date(iso);
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(d);
    const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(d);
    const day = d.getUTCDate();
    const year = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${weekday}, ${month} ${day}, ${year} · ${hh}:${mm} UTC`;
}

function formatKookDate(iso: string): string {
    const d = new Date(iso);
    const utcY = d.getUTCFullYear();
    const utcM = d.getUTCMonth() + 1;
    const utcD = d.getUTCDate();
    const utcW = ZH_WEEKDAYS[d.getUTCDay()];
    const utcTime = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;

    const bjParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).format(d);

    return `${utcY}年${utcM}月${utcD}日（${utcW}）· ${utcTime} UTC（北京时间 ${bjParts}）`;
}

function formatEloDeltaBadge(delta: number, mode: 'discord' | 'kook' | 'reddit'): string {
    const abs = Math.abs(delta);
    if (mode === 'discord') {
        const icon = delta >= 0 ? ':green_square::small_red_triangle:' : ':red_square::small_red_triangle_down:';
        return `${icon}${abs}`;
    }
    const icon = delta >= 0 ? '🟩🔺' : '🟥🔻';
    return `${icon}${abs}`;
}

function formatElo(delta: number, mode: 'discord' | 'kook' | 'reddit'): string {
    const badge = formatEloDeltaBadge(delta, mode);
    return mode === 'reddit' ? badge : `${badge} Elo`;
}

// ============================================================================
// 1. DISCORD FORMATTER
// ============================================================================
export function formatDiscordPost(
    m: WardogsMatch,
    eloLadder?: EloLadderEntry[],
    options: { includeLinks?: boolean; asciiSafe?: boolean } = {}
): string {
    const includeLinks = options.includeLinks ?? true;
    const asciiSafe = options.asciiSafe ?? true;
    const maybeAscii = (s: string) => (asciiSafe ? toAsciiSafe(s) : s);
const ratedLabel = m.isRated ? (m.eloUpdated ? 'Rated · Elo Updated' : 'Rated') : 'Unrated';
const eloByTeam = buildEloDeltaMap(m.teams);


    const lines: string[] = [
        `## :trophy: ${formatMapHeader(m.map, m.layout)}`,
        `-# ${formatUtcEnglish(m.playedAtUtc)} · ${m.weather} · ${ratedLabel}`,
        DISCORD_INTRO,
        '',
        '### :bar_chart: Standings'
    ];

    for (const t of m.teams) {
        const dot = FACTION_META[t.faction].discord;
        const label = maybeAscii(`${t.tag} ${t.name}`);
        const teamName = includeLinks
            ? `[${label}](<https://gwl.gg/teams/${t.slug}>)`
            : label;
        lines.push(
            `${discordMedal(t.rank)} **${ordinal(t.rank)} — ${teamName}** ${dot} ${t.faction}`,
            `> **${t.score} pts** · \`${num(t.kills)}K/${num(t.deaths)}D (${t.kd.toFixed(2)} K/D)\``
        );
    }

    lines.push('', '### :military_medal: Honours');
    const a = m.awards;
    const sameMvpAndKd = a.mvp && a.bestKd && a.mvp.player === a.bestKd.player;

    // Honours
    if (a.mvp) {
        const extras: string[] = [`${a.mvp.kd.toFixed(2)} K/D`];
        if (a.mvp.vehicleKills) extras.push(`${a.mvp.vehicleKills} veh`);
        if (a.mvp.ricochets) extras.push(`${a.mvp.ricochets} ric`);
        const title = sameMvpAndKd ? 'MVP / Kills / K/D' : 'MVP / Kills';
        lines.push(`- :trophy: **${title}:** \`${maybeAscii(a.mvp.player)}\` — **${a.mvp.kills}K/${a.mvp.deaths}D** (${extras.join(' · ')})`);
    }
    if (a.bestKd && !sameMvpAndKd) {
        lines.push(`- :chart_with_upwards_trend: **Best K/D:** \`${maybeAscii(a.bestKd.player)}\` — **${a.bestKd.kd.toFixed(2)}** (${a.bestKd.kills}K/${a.bestKd.deaths}D)`);
    }
    if (a.longestStreak) {
        lines.push(`- :fire: **Streak:** \`${maybeAscii(a.longestStreak.player)}\` — **${a.longestStreak.streak}**`);
    }
    if (a.firstBlood) {
        lines.push(`- :drop_of_blood: **First Blood:** \`${maybeAscii(a.firstBlood.player)}\` *(vs ${maybeAscii(a.firstBlood.victim)})*`);
    }
    if (a.mostHeadshots) {
        lines.push(`- :dart: **Headshots:** \`${maybeAscii(a.mostHeadshots.player)}\` — **${a.mostHeadshots.headshots}**`);
    }
    if (a.longestShot) {
        lines.push(`- :telescope: **Longest:** \`${maybeAscii(a.longestShot.player)}\` — **${a.longestShot.distanceMeters}m** *(${maybeAscii(a.longestShot.weapon)})*`);
    }

    lines.push('', '### :crossed_swords: Top 5');
    // Top 5
    m.topPlayers.slice(0, 5).forEach((p, idx) => {
        const dot = FACTION_META[p.faction].discord;
        lines.push(
            `${idx + 1}. ${dot} \`${maybeAscii(p.name)}\` — **${p.kills}K/${p.deaths}D** (\`${p.kd.toFixed(2)}\` · ${p.headshots} HS)`
        );
    });

    if (m.weapons.length > 0) {
        lines.push('', '### :gun: Top Weapons');
        m.weapons.slice(0, 5).forEach((w, idx) => {
            const hs = w.headshots > 0 ? ` · ${num(w.headshots)} HS` : '';
            lines.push(`${idx + 1}. **${maybeAscii(w.name)}** — \`${num(w.kills)}K\`${hs}`);
        });
    }

    // Elo Ladder
    if (eloLadder && eloLadder.length > 0) {
        const display = eloLadder.filter((e) => e.rank <= 10 || isMatchTeam(e, m));
        lines.push('', '### :medal: Elo Ladder');
        for (const e of display) {
            const played = isMatchTeam(e, m);
            const delta = lookupEloDelta(eloByTeam, e);
            const deltaPrefix =
                delta !== undefined ? `${formatEloDeltaBadge(delta, 'discord')} ` : '';
            const teamLabel = maybeAscii(formatBracketedTeam(e.tag, e.name));
            const line = played
                ? `${e.rank}. **${deltaPrefix}${teamLabel}**`
                : `${e.rank}. ${teamLabel}`;
            lines.push(`${line} \`${num(e.elo)}\``);
        }
    }

    if (includeLinks) {
        lines.push('', `:link: **[GWL.gg Match #${m.id}](https://gwl.gg/matches/${m.id})**`);
    } else {
        lines.push('', `:link: **GWL.gg Match #${m.id}**`);
    }

    return lines.join('\n');
}

// ============================================================================
// 2. KOOK FORMATTER (CHINESE)
// ============================================================================
export function formatKookPost(m: WardogsMatch, eloLadder?: EloLadderEntry[]): string {
    const weatherZh = ZH_WEATHER[m.weather] ?? m.weather;
    const ratedZh = m.isRated ? '排位赛' : '非排位赛';
    const divider = '━━━━━━━━━━━━━━━━━━━━━━';
    const eloByTeam = buildEloDeltaMap(m.teams);

    const cleanLayoutZh = translateLayoutZh(m.layout);
    const titleZh =
        !cleanLayoutZh || cleanLayoutZh.toLowerCase() === 'default' || cleanLayoutZh === '默认'
            ? `🏆 比赛结果 — ${m.map}`
            : `🏆 比赛结果 — ${m.map}（${cleanLayoutZh}）`;

    const lines: string[] = [
        titleZh,
        `${formatKookDate(m.playedAtUtc)} · ${weatherZh} · ${ratedZh}`,
        KOOK_INTRO,
        divider,
        '',
        '【 📊 比赛排名 】'
    ];

    for (const t of m.teams) {
        const dot = FACTION_META[t.faction].unicode;
        const scoreStr = String(t.score).padEnd(3, ' ');
        lines.push(
            `${unicodeMedal(t.rank)} 第${t.rank}名 · ${t.tag} ${t.name} (${dot} ${t.faction})`,
            `▎ 得分：${scoreStr}｜ ${num(t.kills)}杀 / ${num(t.deaths)}死 (${t.kd.toFixed(2)} K/D)`,
            ''
        );
    }

    lines.push(divider, '', '【 🎖️ 比赛荣誉 】');
    const a = m.awards;
    const sameMvpAndKd = a.mvp && a.bestKd && a.mvp.player === a.bestKd.player;

    if (a.mvp) {
        const extras: string[] = [`${a.mvp.kills}杀 / ${a.mvp.deaths}死 (${a.mvp.kd.toFixed(2)} K/D)`];
        if (a.mvp.vehicleKills) extras.push(`${a.mvp.vehicleKills}次载具击杀`);
        if (a.mvp.ricochets) extras.push(`${a.mvp.ricochets}次跳弹击杀`);
        const title = sameMvpAndKd ? 'MVP / 最佳 K/D' : 'MVP / 最高击杀';
        lines.push(`- 🏆 ${title}：${a.mvp.player}`, `  ▎ ${extras.join(' · ')}`);
    }
    if (a.bestKd && !sameMvpAndKd) {
        lines.push(`- 📈 最佳 K/D：${a.bestKd.player} — ${a.bestKd.kd.toFixed(2)} K/D（${a.bestKd.kills}杀 / ${a.bestKd.deaths}死）`);
    }
    if (a.longestStreak) {
        lines.push(`- 🔥 最长连杀：${a.longestStreak.player} — ${a.longestStreak.streak}连杀`);
    }
    if (a.firstBlood) {
        lines.push(`- 🩸 一血：${a.firstBlood.player}（击杀 ${a.firstBlood.victim}）`);
    }
    if (a.mostHeadshots) {
        lines.push(`- 🎯 最多爆头：${a.mostHeadshots.player} — ${a.mostHeadshots.headshots}次爆头`);
    }
    if (a.longestShot) {
        lines.push(`- 🔭 最远击杀：${a.longestShot.player} — ${a.longestShot.distanceMeters}米（${a.longestShot.weapon}）`);
    }
    if (a.wallbanger) {
        lines.push(`- 🧱 穿墙大师：${a.wallbanger.player} — ${a.wallbanger.coverKills}次穿透掩体击杀`);
    }
    if (a.survivor) {
        lines.push(`- ❤️ 幸存者：${a.survivor.player} — 仅阵亡${a.survivor.deaths}次`);
    }

    lines.push('', divider, '', '【 ⚔️ 个人击杀榜前五 】');
    m.topPlayers.slice(0, 5).forEach((p, idx) => {
        const dot = FACTION_META[p.faction].unicode;
        lines.push(
            `${idx + 1}. ${dot} ${p.name} — ${p.kills}杀 / ${p.deaths}死 (${p.kd.toFixed(2)} · ${p.headshots}爆头)`
        );
    });

    const topWeaponsZh = m.weapons
        .slice(0, 4)
        .map((w) => `${translateWeaponZh(w.name)} (${num(w.kills)})`)
        .join(' · ');

    lines.push(
        '',
        divider,
        '',
        '【 📈 比赛数据概览 】',
        `- 总计：${num(m.totals.kills)}次击杀 · ${num(m.totals.headshots)}次爆头 (${m.totals.headshotPct}%) · ${num(m.totals.teamkills)}次误伤队友 · ${m.totals.players}名玩家`,
        `- 节奏与距离：${m.totals.killsPerMin.toFixed(1)} 击杀/分钟（时长${m.totals.durationMinutes}分钟）· 平均交战距离 ${m.totals.avgDistanceMeters.toFixed(1)}米`,
        `- 热门武器：${topWeaponsZh}`
    );

    if (eloLadder && eloLadder.length > 0) {
        lines.push('', divider, '', '【 🏆 Elo 总榜 】');
        for (const e of eloLadder) {
            const teamLabel = formatBracketedTeam(e.tag, e.name);
            const delta = lookupEloDelta(eloByTeam, e);
            const deltaBadge =
                delta !== undefined ? `${formatEloDeltaBadge(delta, 'kook')} ` : '';
            lines.push(`${e.rank}. ${deltaBadge}${teamLabel} ${num(e.elo)}（${e.played}场）`);
        }
    }

    lines.push('', '🔗 查看完整战绩数据：', `https://gwl.gg/matches/${m.id}`);

    return lines.join('\n');
}

// ============================================================================
// 3. REDDIT FORMATTER
// ============================================================================
export function formatRedditPost(m: WardogsMatch, eloLadder?: EloLadderEntry[]): string {
    const ratedLabel = m.isRated ? (m.eloUpdated ? 'Rated (Elo Updated)' : 'Rated') : 'Unrated';
    const eloByTeam = buildEloDeltaMap(m.teams);
    const topBucket = m.distanceBuckets?.reduce(
        (best, cur) => (cur.kills > best.kills ? cur : best),
        m.distanceBuckets[0]
    );
    const esc = escapeRedditCell;

    const lines: string[] = [
        `__🗓️ Match Results — ${esc(m.map)} (${esc(m.layout)} · ${esc(m.weather)})__    `,
        `*${formatUtcEnglish(m.playedAtUtc)} · ${ratedLabel}*    `,
        `[📊 Full Match Stats on GWL.gg](https://gwl.gg/matches/${m.id})    `,
        '',
        '> New to competitive WARDOGS? **Global Wardogs League (GWL)** is an organized community league where clans face off for the fun, glory, and bragging rights!  Any team is welcome to join for their chance to be a top dog.',
        '&nbsp;',
        '',
        '__🏆 Match Standings:__    ',
        '',
        '| Rank | Team | Faction | Score | Elo |',
        '|-|-|-|-|-|'
    ];

    for (const t of m.teams) {
        const dot = FACTION_META[t.faction].unicode;
        lines.push(
            `| ${unicodeMedal(t.rank)} ${t.rank} | [**${esc(t.tag)}** ${esc(t.name)}](https://gwl.gg/teams/${t.slug}) | ${dot} ${t.faction} | ${t.score} | ${formatElo(t.eloDelta, 'reddit')} |`
        );
    }

    const deathNote =
        m.totals.deaths !== undefined
            ? `${num(m.totals.deaths)} deaths${m.totals.suicides !== undefined ? ` · ${num(m.totals.suicides)} suicides` : ''}`
            : 'Confirmed eliminations';
    const paceNote =
        m.totals.peakKills && m.totals.peakMinutes
            ? `${m.totals.durationMinutes} min match (peak: ${m.totals.peakKills} in ${m.totals.peakMinutes} min)`
            : `${m.totals.durationMinutes} min match`;
    const distNote = topBucket ? `Most fights at ${topBucket.range}` : 'Across all kills';

    lines.push(
        '',
        '&nbsp;',
        '',
        '__📈 Match Totals:__    ',
        '',
        '| Stat | Value | Notes |',
        '|-|-|-|',
        `| ⚔️ Total Kills | **${num(m.totals.kills)}** | ${deathNote} |`,
        `| 🎯 Headshots | **${num(m.totals.headshots)}** | ${m.totals.headshotPct}% of kills |`,
        `| ⚡ Kill Pace | **${m.totals.killsPerMin.toFixed(1)} / min** | ${paceNote} |`,
        `| 👥 Players | **${m.totals.players}** | Captured in match |`,
        `| 💀 Teamkills | **${num(m.totals.teamkills)}** | Friendly fire |`,
        `| 📏 Avg. Distance | **${m.totals.avgDistanceMeters.toFixed(1)} m** | ${distNote} |`,
        '',
        '&nbsp;',
        '',
        '__🎖️ Match Awards:__    ',
        '',
        '| Award | Player | Team | Stat / Details |',
        '|-|-|-|-|'
    );

    const a = m.awards;
    const teamCell = (faction: FactionName, tag: string, slug: string) =>
        `${FACTION_META[faction].unicode} [${esc(tag)}](https://gwl.gg/teams/${slug})`;

    if (a.mvp) {
        lines.push(`| 🏆 **MVP / Most Kills** | ${esc(a.mvp.player)} | ${teamCell(a.mvp.faction, a.mvp.teamTag, a.mvp.teamSlug)} | ${a.mvp.kills} kills *(${a.mvp.deaths} deaths)* |`);
    }
    if (a.mostHeadshots) {
        lines.push(`| 🎯 **Most Headshots** | ${esc(a.mostHeadshots.player)} | ${teamCell(a.mostHeadshots.faction, a.mostHeadshots.teamTag, a.mostHeadshots.teamSlug)} | ${a.mostHeadshots.headshots} headshots |`);
    }
    if (a.firstBlood) {
        lines.push(`| 🩸 **First Blood** | ${esc(a.firstBlood.player)} | ${teamCell(a.firstBlood.faction, a.firstBlood.teamTag, a.firstBlood.teamSlug)} | Eliminated ${esc(a.firstBlood.victim)} |`);
    }
    if (a.bestKd) {
        lines.push(`| 📈 **Best K/D** | ${esc(a.bestKd.player)} | ${teamCell(a.bestKd.faction, a.bestKd.teamTag, a.bestKd.teamSlug)} | ${a.bestKd.kd.toFixed(2)} K/D *(${a.bestKd.kills}K / ${a.bestKd.deaths}D)* |`);
    }
    if (a.longestStreak) {
        lines.push(`| 🔥 **Longest Streak** | ${esc(a.longestStreak.player)} | ${teamCell(a.longestStreak.faction, a.longestStreak.teamTag, a.longestStreak.teamSlug)} | ${a.longestStreak.streak} kills |`);
    }
    if (a.mostVehicleKills) {
        lines.push(`| 🚜 **Most Vehicle Kills** | ${esc(a.mostVehicleKills.player)} | ${teamCell(a.mostVehicleKills.faction, a.mostVehicleKills.teamTag, a.mostVehicleKills.teamSlug)} | ${a.mostVehicleKills.kills} kills |`);
    }
    if (a.longestShot) {
        lines.push(`| 🔭 **Longest Shot** | ${esc(a.longestShot.player)} | ${teamCell(a.longestShot.faction, a.longestShot.teamTag, a.longestShot.teamSlug)} | ${a.longestShot.distanceMeters} m *(${esc(a.longestShot.weapon)})* |`);
    }
    if (a.wallbanger) {
        lines.push(`| 🧱 **Wallbanger** | ${esc(a.wallbanger.player)} | ${teamCell(a.wallbanger.faction, a.wallbanger.teamTag, a.wallbanger.teamSlug)} | ${a.wallbanger.coverKills} cover kills |`);
    }
    if (a.survivor) {
        lines.push(`| ❤️ **Survivor** | ${esc(a.survivor.player)} | ${teamCell(a.survivor.faction, a.survivor.teamTag, a.survivor.teamSlug)} | ${a.survivor.deaths} ${a.survivor.deaths === 1 ? 'death' : 'deaths'} |`);
    }

    // Map highlight badges using raw names before escaping
    const playerBadge = new Map<string, string>();
    if (a.firstBlood) playerBadge.set(a.firstBlood.player, '🩸');
    if (a.longestStreak) playerBadge.set(a.longestStreak.player, '🔥');
    if (a.mvp) playerBadge.set(a.mvp.player, '🏆');

    lines.push(
        '',
        '&nbsp;',
        '',
        '---',
        '',
        '__⚔️ Top 10 Players:__    ',
        '',
        '| Rank | Team | Player | Kills | Deaths | HS | K/D |',
        '|-|-|-|-|-|-|-|'
    );

    m.topPlayers.slice(0, 10).forEach((p, idx) => {
        const rankNum = idx + 1;
        const rankLabel = rankNum <= 3 ? `${unicodeMedal(rankNum)} ${rankNum}` : `${rankNum}`;
        const badge = playerBadge.get(p.name);
        const safeName = esc(p.name);
        const nameCell = badge ? `${badge} ${safeName}` : safeName;
        lines.push(
            `| ${rankLabel} | ${teamCell(p.faction, p.teamTag, p.teamSlug)} | ${nameCell} | ${p.kills} | ${p.deaths} | ${p.headshots} | ${p.kd.toFixed(2)} |`
        );
    });

    lines.push(
        '',
        '&nbsp;',
        '',
        '---',
        '',
        '__🔫 Top Weapons & Causes:__    ',
        '',
        '| Weapon / Cause | Kills | Headshots |',
        '|-|-|-|'
    );

    for (const w of m.weapons.slice(0, 10)) {
        lines.push(`| ${esc(w.name)} | ${num(w.kills)} | ${w.headshots > 0 ? num(w.headshots) : '—'} |`);
    }

    if (m.distanceBuckets && m.distanceBuckets.length > 0) {
        lines.push(
            '',
            '&nbsp;',
            '',
            `__📏 Engagement Distance (Avg: ${m.totals.avgDistanceMeters.toFixed(1)} m):__    `,
            '',
            '| Range | Kills | Share |',
            '|-|-|-|'
        );

        for (const b of m.distanceBuckets) {
            const isTop = topBucket && b.range === topBucket.range;
            if (isTop) {
                lines.push(`| **${b.range}** | **${num(b.kills)}** | **${b.sharePct}%** |`);
            } else {
                lines.push(`| ${b.range} | ${num(b.kills)} | ${b.sharePct}% |`);
            }
        }
    }

    if (eloLadder && eloLadder.length > 0) {
        lines.push(
            '',
            '&nbsp;',
            '',
            '---',
            '',
            '__🏆 Overall Elo Ladder:__    ',
            '',
            '| Rank | Team | Region | Played | Elo |',
            '|-|-|-|-|-|'
        );

        for (const e of eloLadder) {
            const played = isMatchTeam(e, m);
            const delta = lookupEloDelta(eloByTeam, e);
            const deltaBadge =
                delta !== undefined ? ` ${formatEloDeltaBadge(delta, 'reddit')}` : '';
            const teamLabel = esc(formatBracketedTeam(e.tag, e.name));
            const teamLink = e.slug
                ? `[${teamLabel}](https://gwl.gg/teams/${e.slug})`
                : teamLabel;
            const eloStr = `${num(e.elo)}${deltaBadge}`;
            if (played) {
                lines.push(
                    `| **${e.rank}** | **${teamLink}** | **${esc(e.region)}** | **${e.played}** | **${eloStr}** |`
                );
            } else {
                lines.push(
                    `| ${e.rank} | ${teamLink} | ${esc(e.region)} | ${e.played} | ${eloStr} |`
                );
            }
        }
    }

    return lines.join('\n');
}