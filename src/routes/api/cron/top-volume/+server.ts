// src/routes/api/cron/top-volume/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

interface SubJobResult {
    ok: boolean;
    status: number;
    body: unknown;
}

export async function GET({ request, url, fetch }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        console.error('❌ CRON Auth Failed: Invalid Secret');
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    const baseParams = new URLSearchParams();
    if (url.searchParams.has('hours')) {
        baseParams.set('hours', url.searchParams.get('hours')!);
    }
    if (url.searchParams.has('exclude_bot')) {
        baseParams.set('exclude_bot', url.searchParams.get('exclude_bot')!);
    }

    const lolParams = new URLSearchParams(baseParams);
    lolParams.set('limit', url.searchParams.get('lol_limit') ?? '5');

    const eveParams = new URLSearchParams(baseParams);
    eveParams.set('limit', url.searchParams.get('eve_limit') ?? '6');

    async function runEndpoint(path: string): Promise<SubJobResult> {
        try {
            const res = await fetch(path, {
                headers: { Authorization: authHeader! }
            });
            const body = await res.json().catch(() => null);
            return { ok: res.ok, status: res.status, body };
        } catch (err: any) {
            return { ok: false, status: 500, body: { error: err?.message ?? 'Request failed' } };
        }
    }

    // Run sequentially so LoL always posts before EVE in Discord
    const lol = await runEndpoint(`/api/lol/top-volume?${lolParams.toString()}`);
    const eve = await runEndpoint(`/api/eve/top-volume?${eveParams.toString()}`);

    const allOk = lol.ok && eve.ok;

    return json(
        {
            success: allOk,
            lol,
            eve
        },
        { status: allOk ? 200 : 500 }
    );
}