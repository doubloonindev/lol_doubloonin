<!-- src/lib/features/lol/details/ChampionHeader.svelte -->
<script lang="ts">
    import ChampionAvatar from '$lib/components/lol/ChampionAvatar.svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';

    let { champ }: { champ: any } = $props();
</script>

<div class="champion-header-wrap">
    <Parchment padding="md" variant={1} class="champion-parchment">
        <div class="header-inner">
            <div class="identity">
                <div class="avatar-frame">
                    <ChampionAvatar
                        champion={{
                            displayName: champ.apiName || champ.name,
                            alias: champ.name,
                            id: champ.id,
                            image: champ.icon
                        }}
                        alt={champ.name}
                        size={96}
                        surface="header"
                        eager={true}
                    />
                </div>

                <div class="title-block">
                    <span class="eyebrow">League of Legends</span>
                    <h1>{champ.name}</h1>
                </div>
            </div>
        </div>
    </Parchment>
</div>

<style>
    .champion-header-wrap {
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
        font-size: clamp(2.2rem, 4.5vw, 3.3rem);
        font-weight: 400;
        letter-spacing: 0.03em;
        color: #2b180a;
        line-height: 1.05;
    }

    @media (max-width: 720px) {
        .header-inner {
            justify-content: center;
            text-align: center;
        }

        .identity {
            flex-direction: column;
            gap: 0.85rem;
        }
    }
</style>