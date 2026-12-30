export type GameId = 'lol' | 'eve';

export interface MarketAsset {
    id: string | number;
    game: GameId;
    name: string;
    splashUrl: string;
    price: number;
    accentColor?: string;
    payout?: number | null;
    payoutLabel?: string; // optional, useful if EVE pirates use "Stolen / share"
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