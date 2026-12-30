<!-- src/lib/features/market/AssetHeader.svelte -->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import PirateButton from '$lib/components/pirate/PirateButton.svelte';

    let {
        title,
        eyebrow,
        backHref = '/',
        backLabel = '← Back to Market',
        avatar,
        extra
    }: {
        title: string;
        eyebrow: string;
        backHref?: string;
        backLabel?: string;
        avatar: Snippet;
        extra?: Snippet;
    } = $props();
</script>

<div class="asset-header-wrap">
    <Parchment padding="md" variant={1} class="asset-parchment">
        <div class="header-inner">
            <div class="identity">
                <div class="avatar-frame">
                    {@render avatar()}
                </div>

                <div class="title-block">
                    <span class="eyebrow">{eyebrow}</span>
                    <h1>{title}</h1>
                </div>
            </div>

            <div class="header-actions">
                {#if extra}
                    {@render extra()}
                {/if}

                <PirateButton href={backHref} variant="nav" fullWidth={false}>
                    {backLabel}
                </PirateButton>
            </div>
        </div>
    </Parchment>
</div>

<style>
    .asset-header-wrap {
        margin-bottom: 2.25rem;
    }

    .header-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.5rem;
        flex-wrap: wrap;
    }

    .identity {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        min-width: 0;
    }

    .avatar-frame {
        flex-shrink: 0;
        border-radius: 50%;
        box-shadow: 0 4px 14px rgba(28, 14, 4, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .title-block {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 0;
    }

    .eyebrow {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7c4a03;
    }

    h1 {
        margin: 0;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(2.1rem, 4.5vw, 3.25rem);
        font-weight: 400;
        letter-spacing: 0.03em;
        color: #2b180a;
        line-height: 1.05;
    }

    .header-actions {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        flex-wrap: wrap;
    }

    @media (max-width: 720px) {
        .header-inner {
            flex-direction: column;
            align-items: center;
            text-align: center;
        }

        .identity {
            flex-direction: column;
            gap: 0.85rem;
        }

        .header-actions {
            justify-content: center;
        }
    }
</style>