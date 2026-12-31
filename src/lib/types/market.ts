export type GameId = 'lol' | 'eve';

// src/lib/types/market.ts
export interface AssetMetric {
    label: string;
    value: string;
    negative?: boolean;
    variant?: 1 | 2 | 3 | 4;
}

export interface MarketAsset {
    id: string | number;
    game: GameId;
    name: string;
    splashUrl: string;
    price: number;
    accentColor?: string;
    metrics?: AssetMetric[];
}

export interface UserFinance {
    balance: number;
    sharesOwned: number;
    avgBuyPrice?: number | null;
    isLoggedIn: boolean;
}

export type DataPoint = {
    recorded_at: string;
    [key: string]: any;
};

    export interface ChestContributor {
        id: string;
        name: string;
        category?: string;
        sourceType: 'escrow_payout' | 'daily_yield';
        dailyRate?: number;
        chestAmount: number;
        subtitle?: string;
        accentColor?: string;
    };