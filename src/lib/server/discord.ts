// src/lib/server/discord.ts
import { env } from '$env/dynamic/private';

export const DISCORD_COLORS = {
    SUCCESS: 0x57f287, // Green (Syncs / bot buys)
    ERROR: 0xed4245,   // Red (Pipeline & DB errors)
    WARNING: 0xf1c40f, // Gold/Yellow (Warzone shifts)
    CRIMSON: 0xe74c3c, // Crimson (Escrow tracker / liquidations)
    NEUTRAL: 0x9b9b9b  // Grey (Skipped / no new data)
} as const;

export type DiscordChannel = 'eve' | 'lol' | 'auto_trading' | 'database_errors';

export interface DiscordEmbedField {
    name: string;
    value: string;
    inline?: boolean;
}

export interface DiscordAlertOptions {
    channel: DiscordChannel;
    title: string;
    description?: string;
    color?: number;
    fields?: DiscordEmbedField[];
    footer?: string;
}

function getWebhookUrl(channel: DiscordChannel): string | undefined {
    const webhooks: Record<DiscordChannel, string | undefined> = {
        eve: env.DISCORD_WEBHOOK_URL_EVE,
        lol: env.DISCORD_WEBHOOK_URL_LOL,
        auto_trading: env.DISCORD_WEBHOOK_URL_BOT,
        database_errors: env.DISCORD_WEBHOOK_URL_DB
    };

    return webhooks[channel];
}

export async function sendDiscordAlert({
    channel,
    title,
    description,
    color = DISCORD_COLORS.NEUTRAL,
    fields,
    footer
}: DiscordAlertOptions): Promise<void> {
    const webhookUrl = getWebhookUrl(channel);
    if (!webhookUrl) return;

    try {
        const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                embeds: [
                    {
                        title,
                        ...(description ? { description } : {}),
                        color,
                        ...(fields && fields.length > 0 ? { fields } : {}),
                        ...(footer ? { footer: { text: footer } } : {}),
                        timestamp: new Date().toISOString()
                    }
                ]
            })
        });

        if (!res.ok) {
            console.error(`⚠️ Discord webhook (${channel}) failed with HTTP ${res.status}`);
        }
    } catch (err: any) {
        // console.error(`⚠️ Discord webhook (${channel}) network error:`, err?.message ?? err);
        console.error(`⚠️ Discord webhook (${channel}) network error:`, err?.message, err?.cause);
    }
}