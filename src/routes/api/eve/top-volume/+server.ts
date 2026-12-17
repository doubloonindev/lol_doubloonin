// src/routes/api/eve/top-volume/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

interface TopVolumeFaction {
    side: 'BUY' | 'SELL';
    asset_id: string;
    asset_name: string;
    total_volume_dbl: number;
    total_shares: number;
    trade_count: number;
}

const EVE_FACTIONS_BY_ID: Record<string, { slug: string; name: string }> = {
    '500001': { slug: 'caldari', name: 'Caldari State' },
    '500002': { slug: 'minmatar', name: 'Minmatar Republic' },
    '500003': { slug: 'amarr', name: 'Amarr Empire' },
    '500004': { slug: 'gallente', name: 'Gallente Federation' },
    '500010': { slug: 'guristas', name: 'Guristas Pirates' },
    '500011': { slug: 'angel', name: 'Angel Cartel' }
};

const formatNum = (val: number) =>
    new Intl.NumberFormat('en-US').format(Math.round(Number(val) || 0));

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
    const parsed = Number.parseInt(raw ?? '', 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(Math.max(parsed, min), max);
}

function formatLeaderboardSection(rows: TopVolumeFaction[], emptyText: string): string {
    if (rows.length === 0) return `*${emptyText}*`;

    return rows
        .map((row, index) => {
            const meta = EVE_FACTIONS_BY_ID[String(row.asset_id)];
            const displayName = meta?.name ?? row.asset_name;
            const factionLink = meta
                ? `[${displayName}](https://www.doubloon.in/eve/${meta.slug})`
                : displayName;
            const totalVol = Number(row.total_volume_dbl ?? 0);
            const shares = Number(row.total_shares ?? 0);
            const trades = Number(row.trade_count ?? 0);

            return `**${index + 1}. ${factionLink}** — **${formatNum(totalVol)} DBL** (${formatNum(shares)} ${shares === 1 ? 'share' : 'shares'} • ${formatNum(trades)} ${trades === 1 ? 'trade' : 'trades'})`;
        })
        .join('\n');
}

export async function GET({ request, url }: RequestEvent) {
    console.log('📊 --- EVE TOP VOLUME DISCORD PIPELINE INITIATED ---');
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        console.error('❌ CRON Auth Failed: Invalid Secret');
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabaseUrl = env.SUPABASE_URL;
    const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_KEY;

    if (!supabaseUrl || !supabaseKey) {
        return json({ error: 'Missing Supabase environment variables' }, { status: 500 });
    }

    const hours = clampInt(url.searchParams.get('hours'), 24, 1, 720);
    const limit = clampInt(url.searchParams.get('limit'), 6, 1, 15);
    const excludeBot = url.searchParams.get('exclude_bot') === 'true';

    const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    try {
        let excludedUserId: string | undefined;

        if (excludeBot) {
            if (!env.BOT_EMAIL || !env.BOT_PASSWORD) {
                throw new Error('BOT_EMAIL / BOT_PASSWORD required when exclude_bot=true.');
            }
            const authClient = createClient<Database>(supabaseUrl, env.SUPABASE_KEY ?? supabaseKey, {
                auth: { persistSession: false, autoRefreshToken: false }
            });
            const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
                email: env.BOT_EMAIL,
                password: env.BOT_PASSWORD
            });
            if (authError || !authData.user) {
                throw new Error(`Bot lookup failed: ${authError?.message ?? 'No user returned'}`);
            }
            excludedUserId = authData.user.id;
        }

        const { data, error: rpcError } = await supabase
            .schema('eve')
            .rpc('get_top_volume_factions' as any, {
                p_hours: hours,
                p_limit: limit,
                p_exclude_user_id: excludedUserId ?? null
            });

        if (rpcError) {
            throw new Error(`RPC failed: ${rpcError.message}`);
        }

        const rows = (data ?? []) as unknown as TopVolumeFaction[];
        const topBought = rows.filter((r) => r.side === 'BUY');
        const topSold = rows.filter((r) => r.side === 'SELL');

        if (topBought.length === 0 && topSold.length === 0) {
            console.log(`💤 No EVE faction trades recorded in the last ${hours}h.`);
            await sendDiscordAlert({
                channel: 'auto_trading', // Swap to your market updates channel key when ready
                title: `📊 Top EVE Volume (${hours}h)`,
                description: `No faction trades recorded in the last **${hours} hours**${excludeBot ? ' (excluding bot)' : ''}.`,
                color: DISCORD_COLORS.NEUTRAL
            });
            return json({ success: true, windowHours: hours, excludeBot, topBought: [], topSold: [] });
        }

        const boughtSection = formatLeaderboardSection(topBought, 'No buys recorded');
        const soldSection = formatLeaderboardSection(topSold, 'No sells recorded');
        const footerNote = excludeBot
            ? `*Last ${hours}h • Player trades only (bot excluded)*`
            : `*Last ${hours}h • Includes all trades*`;

        const description =
            `🟢 **Top Bought**\n${boughtSection}\n\n` +
            `🔴 **Top Sold**\n${soldSection}\n\n` +
            footerNote;

        if (description.length > 4096) {
            throw new Error(
                `Discord embed description exceeded 4,096 chars (${description.length}). Reduce limit.`
            );
        }

        await sendDiscordAlert({
            channel: 'eve', // Swap to your market updates channel key when ready
            title: `🔥 Top Bought & Sold EVE Factions (${hours}h)`,
            description,
            color: DISCORD_COLORS.SUCCESS
        });

        return json({
            success: true,
            windowHours: hours,
            excludeBot,
            topBought,
            topSold
        });
    } catch (error: any) {
        console.error('❌ EVE top volume pipeline crashed:', error);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ EVE Top Volume Alert Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'EVE top volume pipeline failed', details: error.message }, { status: 500 });
    }
}