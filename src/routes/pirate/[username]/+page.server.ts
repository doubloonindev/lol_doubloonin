import { error } from '@sveltejs/kit';
import type { PageServerLoad } from '../$types';

interface PublicHoldingRow {
    id: string;
    name: string;
    alias: string;
    category: string;
    externalId: string | null;
    shares: number;
    avgBuyPrice: number;
    currentPrice: number;
    payout: number;
}

interface PublicProfileRpcResult {
    displayName: string;
    avatarUrl: string | null;
    balance: number;
    currentStreak: number;
    isSelf: boolean;
    holdings: PublicHoldingRow[];
}

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
    const { data, error: rpcError } = await supabase.rpc('get_public_pirate_profile', {
        p_username: params.username
    });

    if (rpcError) {
        console.error('[trader] RPC error:', rpcError);
        throw error(500, 'Failed to load captain profile.');
    }

    if (!data) {
        throw error(404, 'Captain not found.');
    }

    const raw = data as unknown as PublicProfileRpcResult;
    let totalPortfolioValue = 0;
    let dailyYield = 0;

    const portfolio = (raw.holdings ?? []).map((h) => {
        const shares = Number(h.shares || 0);
        const currentPrice = Number(h.currentPrice || 0);
        const avgBuyPrice = Number(h.avgBuyPrice || 0);
        const payout = Number(h.payout || 0);
        const totalValue = shares * currentPrice;
        const dailyContribution = shares * payout;

        totalPortfolioValue += totalValue;
        dailyYield += dailyContribution;

        return {
            id: h.id,
            name: h.name,
            alias: h.alias,
            category: h.category,
            shares,
            avgBuyPrice,
            currentPrice,
            totalValue,
            payout,
            dailyContribution
        };
    });

    const balance = Number(raw.balance || 0);

    return {
        trader: {
            displayName: raw.displayName,
            avatarUrl: raw.avatarUrl,
            balance,
            portfolioValue: totalPortfolioValue,
            netWorth: balance + totalPortfolioValue,
            dailyYield,
            currentStreak: Number(raw.currentStreak || 0),
            isSelf: Boolean(raw.isSelf),
            portfolio
        }
    };
};