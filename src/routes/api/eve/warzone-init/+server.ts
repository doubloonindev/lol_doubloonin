// src/routes/api/eve/warzone-init/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type WarzoneSystemInsert = Database['eve']['Tables']['warzone_systems']['Insert'];

interface RawSystemCoord {
    id: number;
    name: string;
    x: number;
    y: number;
    z: number;
    owner_faction_id: number;
    occupier_faction_id: number;
}

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
        return json({ error: 'Missing Supabase environment variables' }, { status: 500 });
    }

    // Create an isolated, stateless client for this admin initialization run
    const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    try {
        console.log('🚀 Initializing EVE Warzone Systems coordinates...');
        const startTime = performance.now();

        // 1. Fetch all system IDs currently participating in Faction Warfare
        const fwRes = await fetch('https://esi.evetech.net/latest/fw/systems/');
        if (!fwRes.ok) throw new Error(`Failed to fetch FW systems from ESI (${fwRes.status})`);
        const fwSystems = await fwRes.json();

        console.log(`Found ${fwSystems.length} warzone systems. Fetching coordinates...`);

        // 2. Fetch coordinate details for each system
        const systemDetailsPromises = fwSystems.map(async (fwSys: any): Promise<RawSystemCoord | null> => {
            const res = await fetch(`https://esi.evetech.net/latest/universe/systems/${fwSys.solar_system_id}/`);
            if (!res.ok) return null;

            const data = await res.json();
            return {
                id: data.system_id,
                name: data.name,
                x: data.position.x,
                y: data.position.y,
                z: data.position.z,
                owner_faction_id: fwSys.owner_faction_id,
                occupier_faction_id: fwSys.occupier_faction_id
            };
        });

        const rawSystems = (await Promise.all(systemDetailsPromises)).filter(
            (sys): sys is RawSystemCoord => sys !== null
        );

        // 3. Calculate the Bounding Box (Min & Max for X, Y, Z)
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;

        for (const sys of rawSystems) {
            if (sys.x < minX) minX = sys.x;
            if (sys.x > maxX) maxX = sys.x;
            if (sys.y < minY) minY = sys.y;
            if (sys.y > maxY) maxY = sys.y;
            if (sys.z < minZ) minZ = sys.z;
            if (sys.z > maxZ) maxZ = sys.z;
        }

        // 4. Normalize coordinates to a 3D UI grid (-100 to 100)
        const normalize = (val: number, min: number, max: number) => {
            if (max === min) return 0;
            return ((val - min) / (max - min)) * 200 - 100;
        };

        // 5. Scale all coordinates and prep for database insertion
        const scaledSystems: WarzoneSystemInsert[] = rawSystems.map((sys) => ({
            system_id: sys.id,
            name: sys.name,
            x: normalize(sys.x, minX, maxX),
            y: normalize(sys.y, minY, maxY),
            z: normalize(sys.z, minZ, maxZ),
            owner_faction_id: sys.owner_faction_id,
            occupier_faction_id: sys.occupier_faction_id,
            corruption_state: 0,
            suppression_state: 0,
            updated_at: new Date().toISOString()
        }));

        // 6. Bulk Upsert into Supabase
        const { error } = await supabase
            .schema('eve')
            .from('warzone_systems')
            .upsert(scaledSystems, { onConflict: 'system_id' });

        if (error) throw error;

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`✅ Mapped and scaled ${scaledSystems.length} systems in ${executionTimeMs}ms`);

        await sendDiscordAlert({
            channel: 'eve',
            title: '🌌 EVE Warzone Map Initialized',
            description: `Mapped and scaled **${scaledSystems.length}** warzone systems in **${executionTimeMs}ms**.`,
            color: DISCORD_COLORS.SUCCESS
        });

        return json({
            success: true,
            message: `Successfully mapped and scaled ${scaledSystems.length} systems.`,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('❌ Warzone Init Error:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ EVE Warzone Init Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Failed to initialize', details: error.message }, { status: 500 });
    }
}