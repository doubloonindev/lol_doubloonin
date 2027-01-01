import { json, type RequestEvent } from '@sveltejs/kit';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';
import { signInBot, verifyCronRequest } from '$lib/server/bots/botClient';
import { BOT_STRATEGIES } from '$lib/server/bots/strategies';

export async function GET({ request, params }: RequestEvent) {
    if (!verifyCronRequest(request)) {
        console.error('❌ CRON Auth Failed: Invalid Secret');
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    const botId = params.botId ?? '';
    const strategy = BOT_STRATEGIES[botId];

    if (!strategy) {
        return json(
            { error: `Unknown botId "${botId}"`, available: Object.keys(BOT_STRATEGIES) },
            { status: 404 }
        );
    }

    console.log(`🤖 --- BOT RUN STARTED: ${strategy.name} (${botId}) ---`);

    try {
        const ctx = await signInBot(strategy.getCredentials());
        const result = await strategy.execute(ctx);

        const summaryLines = result.actions.map((a) => `• ${a.summary}`).join('\n');
        console.log(`✅ [${strategy.name}] Finished:\n${summaryLines}`);

        await sendDiscordAlert({
            channel: 'auto_trading',
            title: result.skipped
                ? `💤 ${strategy.name} Skipped`
                : `🤖 ${strategy.name} Executed`,
            description: summaryLines || 'No actions taken.',
            color: result.skipped ? DISCORD_COLORS.NEUTRAL : DISCORD_COLORS.SUCCESS
        });

        return json({
            success: true,
            botId,
            botName: strategy.name,
            skipped: result.skipped,
            actions: result.actions
        });
    } catch (error: any) {
        console.error(`❌ [${strategy.name}] Crashed:`, error);

        await sendDiscordAlert({
            channel: 'database_errors',
            title: `❌ Bot Failed: ${strategy.name}`,
            description: `**Bot ID:** \`${botId}\`\n**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });

        return json(
            { error: 'Bot execution failed', botId, details: error.message },
            { status: 500 }
        );
    }
}