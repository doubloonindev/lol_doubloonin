// src/routes/test/[name]/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
    // This is whatever gets typed in the URL (e.g., "Xerath", "Lee Sin", "K'Sante")
    const searchParam = params.name; 

    // TEST 1: Only check champion_name using standard .ilike()
    const { data: nameMatch, error: nameError } = await supabase
        .schema('lol')
        .from('champion_market_30d_aggregated')
        .select('champion_id, champion_name, champion_alias')
        .ilike('champion_name', searchParam);

    // TEST 2: Only check champion_alias using standard .ilike()
    const { data: aliasMatch, error: aliasError } = await supabase
        .schema('lol')
        .from('champion_market_30d_aggregated')
        .select('champion_id, champion_name, champion_alias')
        .ilike('champion_alias', searchParam);

    // TEST 3: The original .or() string syntax that failed
    const { data: orMatch, error: orError } = await supabase
        .schema('lol')
        .from('champion_market_30d_aggregated')
        .select('champion_id, champion_name, champion_alias')
        .or(`champion_alias.ilike.${searchParam},champion_name.ilike.${searchParam}`);

    // Return everything straight to the frontend to inspect
    return {
        searchParam,
        results: {
            test1_NameOnly: { data: nameMatch, error: nameError },
            test2_AliasOnly: { data: aliasMatch, error: aliasError },
            test3_OrSyntax: { data: orMatch, error: orError }
        }
    };
};