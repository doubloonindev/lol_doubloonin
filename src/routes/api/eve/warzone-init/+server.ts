// src/routes/api/eve/warzone-init/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }: RequestEvent) {
    try {
        console.log("🚀 Initializing EVE Warzone Systems coordinates...");
        const startTime = performance.now();

        // 1. Fetch all system IDs currently participating in Faction Warfare
        const fwRes = await fetch('https://esi.evetech.net/latest/fw/systems/');
        if (!fwRes.ok) throw new Error('Failed to fetch FW systems from ESI');
        const fwSystems = await fwRes.json();

        console.log(`Found ${fwSystems.length} warzone systems. Fetching coordinates...`);

        // 2. Fetch coordinate details for each system
        // The ESI API allows up to 150-200 concurrent requests, so Promise.all works perfectly here.
        const systemDetailsPromises = fwSystems.map(async (fwSys: any) => {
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

        const rawSystems = (await Promise.all(systemDetailsPromises)).filter(Boolean) as any[];

        // 3. Calculate the Bounding Box (Min & Max for X, Y, Z)
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;

        rawSystems.forEach(sys => {
            if (sys.x < minX) minX = sys.x;
            if (sys.x > maxX) maxX = sys.x;
            if (sys.y < minY) minY = sys.y;
            if (sys.y > maxY) maxY = sys.y;
            if (sys.z < minZ) minZ = sys.z;
            if (sys.z > maxZ) maxZ = sys.z;
        });

        // 4. Helper function to normalize coordinates to a 3D UI grid (-100 to 100)
        const normalize = (val: number, min: number, max: number) => {
            if (max === min) return 0;
            return ((val - min) / (max - min)) * 200 - 100;
        };

        // 5. Scale all coordinates and prep for database insertion
        const scaledSystems = rawSystems.map(sys => ({
            system_id: sys.id,
            name: sys.name,
            x: normalize(sys.x, minX, maxX),
            y: normalize(sys.y, minY, maxY),
            z: normalize(sys.z, minZ, maxZ),
            owner_faction_id: sys.owner_faction_id,
            occupier_faction_id: sys.occupier_faction_id,
            corruption_state: 0,
            suppression_state: 0
        }));

        // 6. Bulk Upsert into Supabase
        const { error } = await supabase
            .schema('eve')
            .from('warzone_systems')
            .upsert(scaledSystems, { onConflict: 'system_id' });

        if (error) throw error;

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`✅ Mapped and scaled ${scaledSystems.length} systems in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Successfully mapped and scaled ${scaledSystems.length} systems.`,
            executionTimeMs
        });

    } catch (error: any) {
        console.error("❌ Warzone Init Error:", error.message);
        return json({ error: 'Failed to initialize', details: error.message }, { status: 500 });
    }
}