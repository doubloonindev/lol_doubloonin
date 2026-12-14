export type GameId = 'lol' | 'eve';

export interface MarketAsset {
    id: number | string;
    game: GameId;
    name: string;
    splashUrl: string;
    price: number;
    accentColor?: string;
}

export interface UserFinance {
    balance: number;
    sharesOwned: number;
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