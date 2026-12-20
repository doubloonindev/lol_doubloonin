import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { env } from '$env/dynamic/private';
import { scrapeWardogsMatch } from '$lib/features/wardogs/gwlScraper';
import type { WardogsMatch } from '$lib/features/wardogs/formatMatchPosts';
import type { PageServerLoad } from './$types';

export interface RecentMatchSummary {
    match_id: number;
    played_at: string;
    map_name: string;
    layout: string | null;
    summary_label: string | null;
}

function parseMatchId(raw: string | null): number | null {
    if (!raw) return null;
    const m = raw.trim().match(/\/matches\/(\d+)|^(\d+)$/);
    return m ? Number(m[1] ?? m[2]) : null;
}

export const load: PageServerLoad = async ({ url, locals: { supabase } }) => {
    const requestedId = parseMatchId(url.searchParams.get('match'));

    const { data: recentRows, error: listErr } = await supabase
        .schema('wardogs')
        .from('matches')
        .select('match_id, played_at, map_name, layout, summary_label, match_data')
        .order('played_at', { ascending: false })
        .limit(20);

    if (listErr) {
        return {
            recentMatches: [] as RecentMatchSummary[],
            match: null as WardogsMatch | null,
            error: `Supabase query failed: ${listErr.message}`
        };
    }

    const rows = recentRows ?? [];
    const selectedRow = requestedId
        ? rows.find((r) => r.match_id === requestedId)
        : rows[0];

    let match: WardogsMatch | null = selectedRow
        ? (selectedRow.match_data as unknown as WardogsMatch)
        : null;
    let errorMsg: string | undefined;

    // On-demand scrape if user explicitly asked for a match ID not yet cached
    if (requestedId && !match) {
        try {
            const bundle = await scrapeWardogsMatch(requestedId, {
                fnHash: env.GWL_STATS_FN_HASH || undefined
            });

            if (!bundle) {
                errorMsg = `Match #${requestedId} has no stats report available yet on GWL.gg.`;
            } else {
                match = bundle.match;

                // Cache it in Supabase if service role key is configured
                if (env.SUPABASE_SERVICE_ROLE_KEY) {
                    const admin = createClient(PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
                        auth: { persistSession: false, autoRefreshToken: false }
                    });
                    const { error: upsertErr } = await admin
                        .schema('wardogs')
                        .from('matches')
                        .upsert(
                            {
                                match_id: bundle.match.id,
                                played_at: bundle.match.playedAtUtc,
                                map_name: bundle.match.map,
                                layout: bundle.match.layout,
                                weather: bundle.match.weather,
                                is_rated: bundle.match.isRated,
                                summary_label: bundle.summaryLabel,
                                match_data: bundle.match,
                                updated_at: new Date().toISOString()
                            },
                            { onConflict: 'match_id' }
                        );

                    if (upsertErr) {
                        errorMsg = `Scraped match #${bundle.match.id}, but failed to cache: ${upsertErr.message}`;
                    }
                }
            }
        } catch (err) {
            errorMsg = err instanceof Error ? err.message : 'Failed to scrape match.';
        }
    }

    const recentMatches: RecentMatchSummary[] = rows.map((r) => ({
        match_id: r.match_id,
        played_at: r.played_at,
        map_name: r.map_name,
        layout: r.layout,
        summary_label: r.summary_label
    }));

    return {
        recentMatches,
        match,
        error: errorMsg
    };
};