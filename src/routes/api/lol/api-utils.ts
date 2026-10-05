import { env } from '$env/dynamic/private';

// Shared utility
export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ==========================================
// RIOT API INTEGRATION
// ==========================================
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
        console.warn("Riot API Rate limited! Sleeping for 2 seconds...");
        await delay(2000);
        return fetchRiot(url); // Retry
    }

    if (!response.ok) {
        throw new Error(`Riot API Error: ${response.status} - ${response.statusText}`);
    }

    return response.json();
}

// ==========================================
// FANDOM API INTEGRATION
// ==========================================
function extractCookies(response: Response): string {
    return response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

export async function authenticateFandom(): Promise<string> {
    const username = env.FANDOM_USERNAME as string;
    const password = env.FANDOM_PASSWORD as string;

    if (!username || !password) throw new Error('Missing Fandom credentials in .env');

    console.log('🔐 Requesting Fandom Login Token...');
    const tokenUrl = 'https://lol.fandom.com/api.php?action=query&meta=tokens&type=login&format=json';
    const tokenRes = await fetch(tokenUrl, { method: 'POST' });
    const tokenData = await tokenRes.json();
    const loginToken = tokenData.query.tokens.logintoken;
    const sessionCookies = extractCookies(tokenRes);

    console.log('🔑 Sending Bot Credentials...');
    const loginParams = new URLSearchParams({
        action: 'login',
        lgname: username,
        lgpassword: password,
        lgtoken: loginToken,
        format: 'json'
    });

    const loginRes = await fetch('https://lol.fandom.com/api.php', {
        method: 'POST',
        body: loginParams,
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Cookie': sessionCookies
        }
    });

    const loginData = await loginRes.json();
    if (loginData.login?.result !== 'Success') throw new Error('Fandom Login Failed');

    console.log('✅ Successfully authenticated with Fandom API!');
    const authCookies = extractCookies(loginRes);
    return `${sessionCookies}; ${authCookies}`;
}