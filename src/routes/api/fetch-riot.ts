import { env } from '$env/dynamic/private';

export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchRiot(url: string): Promise<any> {
    if (!env.RIOT_API_KEY) {
        throw new Error('Missing RIOT_API_KEY in environment variables');
    }

    const response = await fetch(url, {
        headers: {
            "X-Riot-Token": env.RIOT_API_KEY,
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
    });

    if (response.status === 429) {
        console.warn("Rate limited! Sleeping for 2 seconds...");
        await delay(2000);
        return fetchRiot(url); // Retry
    }

    if (!response.ok) {
        throw new Error(`Riot API Error: ${response.status} - ${response.statusText}`);
    }

    return response.json();
}