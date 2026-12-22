import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { fetchRecentMatchIds, scrapeWardogsMatch } from '$lib/features/wardogs/gwlScraper';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import type { RequestHandler } from './$types';
import type { Json } from '$lib/models/database.types';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isAuthorized(request: Request, url: URL): boolean {
    const secret = env.CRON_SECRET;
    if (!secret) return true; // Allow unauthenticated runs when CRON_SECRET is unset (e.g. local dev)

    const authHeader = request.headers.get('authorization');
    const querySecret = url.searchParams.get('secret');
    return authHeader === `Bearer ${secret}` || querySecret === secret;
}

async function runSync(url: URL) {
    let supabase: ReturnType<typeof getSupabaseAdmin>;
    try {
        supabase = getSupabaseAdmin();
    } catch (err) {
        return json(
            { error: err instanceof Error ? err.message : 'Missing Supabase service role key' },
            { status: 500 }
        );
    }

    const singleMatchParam = url.searchParams.get('matchId');
    const force = url.searchParams.get('force') === 'true';
    const parsedLimit = Number(url.searchParams.get('limit') ?? 12);
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 25) : 12;
    const fnHash = env.GWL_STATS_FN_HASH || undefined;

    const candidateIds = singleMatchParam
        ? [Number(singleMatchParam)].filter((n) => Number.isFinite(n) && n > 0)
        : await fetchRecentMatchIds(limit);

    let idsToScrape = candidateIds;

    if (!force && candidateIds.length > 0) {
        const { data: existing, error: existingErr } = await supabase
            .schema('wardogs')
            .from('matches')
            .select('match_id')
            .in('match_id', candidateIds);

        if (existingErr) {
            return json({ error: existingErr.message }, { status: 500 });
        }

        const existingSet = new Set(
            (existing ?? []).map((r: { match_id: number }) => r.match_id)
        );
        idsToScrape = candidateIds.filter((id) => !existingSet.has(id));
    }

    const synced: number[] = [];
    const skipped: number[] = [];
    const errors: Array<{ matchId: number; error: string }> = [];

    for (let i = 0; i < idsToScrape.length; i++) {
        const id = idsToScrape[i];
        try {
            const bundle = await scrapeWardogsMatch(id, { fnHash });
            if (!bundle || bundle.status !== 'confirmed') {
                skipped.push(id);
                continue;
            }

            const { match, summaryLabel } = bundle;
            const matchDataJson = JSON.parse(JSON.stringify(match)) as NonNullable<Json>;

            const { error: upsertErr } = await supabase
                .schema('wardogs')
                .from('matches')
                .upsert(
                    {
                        match_id: match.id,
                        played_at: match.playedAtUtc,
                        map_name: match.map,
                        layout: match.layout,
                        weather: match.weather,
                        is_rated: match.isRated,
                        summary_label: summaryLabel,
                        match_data: matchDataJson,
                        updated_at: new Date().toISOString()
                    },
                    { onConflict: 'match_id' }
                );

            if (upsertErr) {
                errors.push({ matchId: id, error: upsertErr.message });
            } else {
                synced.push(id);
            }
        } catch (err) {
            errors.push({
                matchId: id,
                error: err instanceof Error ? err.message : String(err)
            });
        }

        // Polite 350ms pause between requests to GWL.gg
        if (i < idsToScrape.length - 1) await sleep(350);
    }

    return json({
        ok: true,
        checked: candidateIds.length,
        synced,
        skipped,
        errors
    });
}

export const GET: RequestHandler = async ({ request, url }) => {
    if (!isAuthorized(request, url)) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }
    return runSync(url);
};

export const POST: RequestHandler = async ({ request, url }) => {
    if (!isAuthorized(request, url)) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }
    return runSync(url);
};