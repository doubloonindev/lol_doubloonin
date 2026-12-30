export interface SystemNode {
    system_id: number;
    owner_faction_id: number | null;
    occupier_faction_id: number | null;
    corruption_state: number | null;
    suppression_state: number | null;
}

export interface CampaignEscrow {
    campaign_id: number;
    pirate_faction_id: number;
    status: string;
    accumulated_dbln: number;
    victim_breakdown: unknown;
    win_threshold?: number | null;
    started_at?: string | null;
    created_at?: string | null;
}

export interface FactionPayout {
    faction_id: number | null;
    daily_payout: number | null;
}

export interface EmpireNodeConfig {
    name: string;
    href: string;
    ariaLabel: string;
    fillId: string;
    stroke: string;
    textFill: string;
    coinVariant: 1 | 2 | 3 | 4;
    cx: number;
    cy: number;
    r: number;
    systems: number;
    dailyPayout: number;
    label: { x: number; y: number };
}

export interface PirateNodeConfig {
    name: string;
    href: string;
    ariaLabel: string;
    fillId: string;
    stroke: string;
    nameFill: string;
    subFill: string;
    coinVariant: 1 | 2 | 3 | 4;
    cx: number;
    cy: number;
    r: number;
    status: string;
    corruption: number;
    stolen: number;
    startedAt: string | null;
    label: { x: number; y: number };
}

export interface WarzoneHalfLayout {
    side: 'left' | 'right';
    top: EmpireNodeConfig;
    bottom: EmpireNodeConfig;
    pirate: PirateNodeConfig;
}

export const FACTIONS = {
    CALDARI: 500001,
    MINMATAR: 500002,
    AMARR: 500003,
    GALLENTE: 500004,
    GURISTAS: 500010,
    ANGEL: 500011
} as const;

const HALF_VIEW_WIDTH = 800;
const Y_MID = 500;
const EMPIRE_INSET_X = 200;
const EMPIRE_BASE_SCALE = 460;
const OVERLAP_FACTOR = 0.84;
const FORECAST_X = 560;
const FORECAST_HOURS = 16;

const MIN_PIRATE_R = 115; // Forecast / 0 corruption
const MAX_PIRATE_R = 250; // At win threshold
const DEFAULT_WIN_THRESHOLD = 12;

const leftBaseX = EMPIRE_INSET_X;
const rightBaseX = HALF_VIEW_WIDTH - EMPIRE_INSET_X;

const isPirate = (id: number | null) =>
    id === FACTIONS.GURISTAS || id === FACTIONS.ANGEL;

const getActiveEmpire = (ownerId: number | null, occupierId: number | null) =>
    occupierId && occupierId !== 0 && !isPirate(occupierId) ? occupierId : ownerId;

function parseBreakdown(raw: unknown): Record<string, number> {
    return raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, number>)
        : {};
}

function getLatestCampaign(escrows: CampaignEscrow[], pirateId: number): CampaignEscrow | null {
    const matching = escrows
        .filter((e) => Number(e.pirate_faction_id) === pirateId)
        .sort((a, b) => {
            const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
            const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
            return bTime - aTime || Number(b.campaign_id) - Number(a.campaign_id);
        });
    return matching[0] ?? null;
}

export function formatForecastRemaining(
    startedAt: string | null | undefined,
    currentNow = Date.now()
): string {
    if (!startedAt) return 'Forecast';
    const endMs = new Date(startedAt).getTime() + FORECAST_HOURS * 60 * 60 * 1000;
    const diffMs = Math.max(endMs - currentNow, 0);
    if (diffMs === 0) return 'Forecast • Imminent';

    const totalMins = Math.floor(diffMs / 60_000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `Forecast • ${hrs}h ${mins}m`;
}

export function formatPrice(rawPrice: unknown): string {
    const safeNumber = Number(rawPrice);
    return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(isNaN(safeNumber) ? 0 : safeNumber);
}

export function formatCoinYield(val: number): string {
    const normalized = Math.abs(val) < 0.005 ? 0 : val;
    const sign = normalized > 0 ? '+' : normalized < 0 ? '-' : '';
    const formatted = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Math.abs(normalized));
    return `${sign}${formatted}`;
}

const getShareRadius = (share: number) =>
    Math.sqrt(Math.max(share, 0.04)) * EMPIRE_BASE_SCALE;

function getPirateProgress(
    corruption: number,
    status: string,
    winThreshold?: number | null
): number {
    if (status === 'PIRATE_VICTORY') return 1;
    if (status === 'FORECAST') return 0;

    if (winThreshold && winThreshold > 0) {
        return Math.min(1, Math.max(0, corruption / winThreshold));
    }
    return 1 - Math.exp(-Math.max(0, corruption) / (DEFAULT_WIN_THRESHOLD * 0.65));
}

function getPirateRadius(
    corruption: number,
    status = 'ACTIVE',
    winThreshold?: number | null
): number {
    const progress = getPirateProgress(corruption, status, winThreshold);
    const eased = Math.pow(progress, 1.35);
    return Math.round(MIN_PIRATE_R + (MAX_PIRATE_R - MIN_PIRATE_R) * eased);
}

function getPiratePos(
    rTop: number,
    rBot: number,
    yTop: number,
    yBot: number,
    corruptedCount: number,
    status: string,
    winThreshold: number | null,
    topVictims: number,
    bottomVictims: number,
    baseX: number,
    isLeft: boolean
) {
    const totalVictims = topVictims + bottomVictims;
    if (totalVictims === 0) {
        return {
            x: isLeft ? FORECAST_X : HALF_VIEW_WIDTH - FORECAST_X,
            y: (yTop + yBot) / 2
        };
    }

    const d = yBot - yTop;
    const rPirate = getPirateRadius(corruptedCount, status, winThreshold);

    let intX: number;
    let intY: number;
    if (rTop + rBot < d) {
        intY = yTop + rTop + (d - rTop - rBot) / 2;
        intX = baseX;
    } else {
        intY = (rTop ** 2 - rBot ** 2 - yTop ** 2 + yBot ** 2) / (2 * d);
        const xSq = rTop ** 2 - (intY - yTop) ** 2;
        const xOff = xSq > 0 ? Math.sqrt(xSq) : 0;
        intX = isLeft ? baseX + xOff : baseX - xOff;
    }

    const isTopMain = topVictims >= bottomVictims;
    const mainCy = isTopMain ? yTop : yBot;
    const mainR = isTopMain ? rTop : rBot;
    const minorVictims = isTopMain ? bottomVictims : topVictims;

    const rTopTouch = isTopMain ? rTop : rTop + rPirate;
    const rBotTouch = isTopMain ? rBot + rPirate : rBot;

    let touchX: number;
    let touchY: number;
    if (rTopTouch + rBotTouch < d) {
        touchY = mainCy;
        touchX = isLeft ? baseX + mainR : baseX - mainR;
    } else {
        touchY = (rTopTouch ** 2 - rBotTouch ** 2 - yTop ** 2 + yBot ** 2) / (2 * d);
        const xSqTouch = mainR ** 2 - (touchY - mainCy) ** 2;
        const xOffTouch = xSqTouch > 0 ? Math.sqrt(xSqTouch) : 0;
        touchX = isLeft ? baseX + xOffTouch : baseX - xOffTouch;
    }

    const targetAngle = Math.atan2(intY - mainCy, intX - baseX);
    const startAngle = Math.atan2(touchY - mainCy, touchX - baseX);
    const progress = (minorVictims / totalVictims) / 0.5;

    let angleDiff = targetAngle - startAngle;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

    const finalAngle = startAngle + angleDiff * progress;
    const pullProgress = getPirateProgress(corruptedCount, status, winThreshold);
    const currentRadiusDistance = mainR * (1.0 - pullProgress * 0.32);

    return {
        x: baseX + currentRadiusDistance * Math.cos(finalAngle),
        y: mainCy + currentRadiusDistance * Math.sin(finalAngle)
    };
}

interface LabelBox {
    x: number;
    y: number;
    hw: number;
    hh: number;
    weight: number;
}

function resolveHalfLabels(top: LabelBox, bottom: LabelBox, pirate: LabelBox) {
    const nodes = [{ ...top }, { ...bottom }, { ...pirate }];

    for (let iter = 0; iter < 12; iter++) {
        let moved = false;

        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const a = nodes[i];
                const b = nodes[j];
                const overlapX = a.hw + b.hw - Math.abs(b.x - a.x);
                const overlapY = a.hh + b.hh - Math.abs(b.y - a.y);

                if (overlapX > 0 && overlapY > 0) {
                    const dy = b.y - a.y;
                    const dir = dy === 0 ? (i < j ? 1 : -1) : Math.sign(dy);
                    const totalWeight = a.weight + b.weight;
                    a.y -= dir * overlapY * (a.weight / totalWeight);
                    b.y += dir * overlapY * (b.weight / totalWeight);
                    moved = true;
                }
            }
        }

        for (const n of nodes) {
            n.y = Math.max(-70 + n.hh, Math.min(1090 - n.hh, n.y));
        }

        if (!moved) break;
    }

    return {
        top: { x: nodes[0].x, y: nodes[0].y },
        bottom: { x: nodes[1].x, y: nodes[1].y },
        pirate: { x: nodes[2].x, y: nodes[2].y }
    };
}

const LABEL_EDGE_MARGIN = 145; // Keeps empire names from clipping the screen edge

function getEmpireLabelX(
    baseX: number,
    r: number,
    inwardFactor: number,
    isLeft: boolean,
    pirateShare: number, // 0..1 of how much this empire is being targeted
    pirateProgress: number
): number {
    const defaultX = isLeft ? baseX + r * inwardFactor : baseX - r * inwardFactor;
    const outwardShift = 110 * pirateShare * pirateProgress;
    const shiftedX = isLeft ? defaultX - outwardShift : defaultX + outwardShift;

    return Math.max(LABEL_EDGE_MARGIN, Math.min(HALF_VIEW_WIDTH - LABEL_EDGE_MARGIN, shiftedX));
}

export function buildWarzoneLayouts(
    systems: SystemNode[],
    escrows: CampaignEscrow[],
    payouts: FactionPayout[]
): { left: WarzoneHalfLayout; right: WarzoneHalfLayout } {
    const payoutByFaction = new Map<number, number>();
    for (const p of payouts) {
        if (p.faction_id !== null && p.faction_id !== undefined) {
            payoutByFaction.set(Number(p.faction_id), Number(p.daily_payout ?? 0));
        }
    }

    let gallenteSystems = 0;
    let caldariSystems = 0;
    let amarrSystems = 0;
    let minmatarSystems = 0;

    for (const sys of systems) {
        const activeEmpire = getActiveEmpire(sys.owner_faction_id, sys.occupier_faction_id);
        if (activeEmpire === FACTIONS.GALLENTE) gallenteSystems++;
        if (activeEmpire === FACTIONS.CALDARI) caldariSystems++;
        if (activeEmpire === FACTIONS.AMARR) amarrSystems++;
        if (activeEmpire === FACTIONS.MINMATAR) minmatarSystems++;
    }

    const extractPirate = (pirateId: number, topId: number, botId: number) => {
        const latest = getLatestCampaign(escrows, pirateId);
        let corruption = 0;
        let stolen = 0;
        let topVictims = 0;
        let botVictims = 0;
        const status = latest?.status ?? 'NONE';
        const startedAt = latest?.started_at ?? latest?.created_at ?? null;
        const winThreshold = latest?.win_threshold ?? null;

        if (latest && (status === 'ACTIVE' || status === 'PIRATE_VICTORY')) {
            const breakdown = parseBreakdown(latest.victim_breakdown);
            corruption = Object.values(breakdown).reduce((sum, c) => sum + Number(c || 0), 0);
            topVictims = Number(breakdown[String(topId)] ?? 0);
            botVictims = Number(breakdown[String(botId)] ?? 0);
            stolen = Number(latest.accumulated_dbln ?? 0);
        }

        return { status, startedAt, winThreshold, corruption, stolen, topVictims, botVictims };
    };

    const guristas = extractPirate(FACTIONS.GURISTAS, FACTIONS.GALLENTE, FACTIONS.CALDARI);
    const angel = extractPirate(FACTIONS.ANGEL, FACTIONS.MINMATAR, FACTIONS.AMARR);

    // Left geometry
    const leftTotal = Math.max(gallenteSystems + caldariSystems, 1);
    const rGallente = getShareRadius(gallenteSystems / leftTotal);
    const rCaldari = getShareRadius(caldariSystems / leftTotal);
    const leftDist = (rGallente + rCaldari) * OVERLAP_FACTOR;
    const yGallente = Y_MID - leftDist / 2;
    const yCaldari = Y_MID + leftDist / 2;
    const guristasPos = getPiratePos(
        rGallente, rCaldari, yGallente, yCaldari,
        guristas.corruption, guristas.status, guristas.winThreshold,
        guristas.topVictims, guristas.botVictims,
        leftBaseX, true
    );
    const guristasLabelX = Math.max(150 - guristasPos.x, 0);
    // Left geometry
    const guristasProgress = getPirateProgress(
        guristas.corruption,
        guristas.status,
        guristas.winThreshold
    );
    const leftVictimsTotal = Math.max(guristas.topVictims + guristas.botVictims, 1);

    const leftLabels = resolveHalfLabels(
        {
            x: getEmpireLabelX(leftBaseX, rGallente, 0.14, true, guristas.topVictims / leftVictimsTotal, guristasProgress),
            y: yGallente - rGallente * 0.16,
            hw: 165,
            hh: 92,
            weight: 1
        },
        {
            x: getEmpireLabelX(leftBaseX, rCaldari, 0.16, true, guristas.botVictims / leftVictimsTotal, guristasProgress),
            y: yCaldari + rCaldari * 0.18,
            hw: 165,
            hh: 92,
            weight: 1
        },
        { x: guristasPos.x + guristasLabelX, y: guristasPos.y, hw: 165, hh: 98, weight: 0 }
    );

    // Right geometry
    const rightTotal = Math.max(minmatarSystems + amarrSystems, 1);
    const rMinmatar = getShareRadius(minmatarSystems / rightTotal);
    const rAmarr = getShareRadius(amarrSystems / rightTotal);
    const rightDist = (rMinmatar + rAmarr) * OVERLAP_FACTOR;
    const yMinmatar = Y_MID - rightDist / 2;
    const yAmarr = Y_MID + rightDist / 2;
    const angelPos = getPiratePos(
        rMinmatar, rAmarr, yMinmatar, yAmarr,
        angel.corruption, angel.status, angel.winThreshold,
        angel.topVictims, angel.botVictims,
        rightBaseX, false
    );
    const angelLabelX = Math.min(HALF_VIEW_WIDTH - 150 - angelPos.x, 0);
    // Right geometry
    const angelProgress = getPirateProgress(
        angel.corruption,
        angel.status,
        angel.winThreshold
    );
    const rightVictimsTotal = Math.max(angel.topVictims + angel.botVictims, 1);

    const rightLabels = resolveHalfLabels(
        {
            x: getEmpireLabelX(rightBaseX, rMinmatar, 0.14, false, angel.topVictims / rightVictimsTotal, angelProgress),
            y: yMinmatar - rMinmatar * 0.16,
            hw: 165,
            hh: 92,
            weight: 1
        },
        {
            x: getEmpireLabelX(rightBaseX, rAmarr, 0.16, false, angel.botVictims / rightVictimsTotal, angelProgress),
            y: yAmarr + rAmarr * 0.18,
            hw: 165,
            hh: 92,
            weight: 1
        },
        { x: angelPos.x + angelLabelX, y: angelPos.y, hw: 165, hh: 98, weight: 0 }
    );

    return {
        left: {
            side: 'left',
            top: {
                name: 'Gallente',
                href: '/eve/gallente',
                ariaLabel: 'View Gallente Federation details',
                fillId: 'territory-gallente',
                stroke: '#0B2420',
                textFill: '#6EE7B7',
                coinVariant: 1,
                cx: leftBaseX,
                cy: yGallente,
                r: rGallente,
                dailyPayout: payoutByFaction.get(FACTIONS.GALLENTE) ?? 0,
                label: leftLabels.top,
                systems: gallenteSystems
            },
            bottom: {
                name: 'Caldari',
                href: '/eve/caldari',
                ariaLabel: 'View Caldari State details',
                fillId: 'territory-caldari',
                stroke: '#0A1B2E',
                textFill: '#7DD3FC',
                coinVariant: 2,
                cx: leftBaseX,
                cy: yCaldari,
                r: rCaldari,
                dailyPayout: payoutByFaction.get(FACTIONS.CALDARI) ?? 0,
                label: leftLabels.bottom,
                systems: caldariSystems
            },
            pirate: {
                name: 'Guristas',
                href: '/eve/guristas',
                ariaLabel: 'View Guristas Pirates details',
                fillId: 'territory-guristas',
                stroke: '#1A1308',
                nameFill: '#FCD34D',
                subFill: '#FDE68A',
                coinVariant: 3,
                cx: guristasPos.x,
                cy: guristasPos.y,
                r: getPirateRadius(guristas.corruption, guristas.status, guristas.winThreshold),
                status: guristas.status,
                corruption: guristas.corruption,
                stolen: guristas.stolen,
                startedAt: guristas.startedAt,
                label: leftLabels.pirate
            }
        },
        right: {
            side: 'right',
            top: {
                name: 'Minmatar',
                href: '/eve/minmatar',
                ariaLabel: 'View Minmatar Republic details',
                fillId: 'territory-minmatar',
                stroke: '#290A09',
                textFill: '#FCA5A5',
                coinVariant: 4,
                cx: rightBaseX,
                cy: yMinmatar,
                r: rMinmatar,
                dailyPayout: payoutByFaction.get(FACTIONS.MINMATAR) ?? 0,
                label: rightLabels.top,
                systems: minmatarSystems
            },
            bottom: {
                name: 'Amarr',
                href: '/eve/amarr',
                ariaLabel: 'View Amarr Empire details',
                fillId: 'territory-amarr',
                stroke: '#291A05',
                textFill: '#FDE68A',
                coinVariant: 1,
                cx: rightBaseX,
                cy: yAmarr,
                r: rAmarr,
                dailyPayout: payoutByFaction.get(FACTIONS.AMARR) ?? 0,
                label: rightLabels.bottom,
                systems: amarrSystems
            },
            pirate: {
                name: 'Angel Cartel',
                href: '/eve/angel',
                ariaLabel: 'View Angel Cartel details',
                fillId: 'territory-angel',
                stroke: '#11141A',
                nameFill: '#FDBA74',
                subFill: '#FED7AA',
                coinVariant: 2,
                cx: angelPos.x,
                cy: angelPos.y,
                r: getPirateRadius(angel.corruption, angel.status, angel.winThreshold),
                status: angel.status,
                corruption: angel.corruption,
                stolen: angel.stolen,
                startedAt: angel.startedAt,
                label: rightLabels.pirate
            }
        }
    };
}