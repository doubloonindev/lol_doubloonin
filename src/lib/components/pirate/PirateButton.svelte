<script lang="ts">
    import type { Snippet } from "svelte";

    export type PirateButtonVariant =
        | "primary"
        | "nav"
        | "danger"
        | "warning"
        | "processing"
        | "success"
        | "error"
        | "negative"
        | "locked";

    let {
        variant = "primary",
        type = "submit",
        href,
        disabled = false,
        name,
        value,
        subtext,
        fullWidth = true,
        onclick,
        class: className = "",
        children
    }: {
        variant?: PirateButtonVariant;
        type?: "submit" | "button" | "reset";
        href?: string;
        disabled?: boolean;
        name?: string;
        value?: string;
        subtext?: string;
        fullWidth?: boolean;
        onclick?: (event: MouseEvent) => void;
        class?: string;
        children?: Snippet;
    } = $props();
</script>

{#if href && !disabled}
    <a
        {href}
        {onclick}
        class="pirate-btn variant-{variant} {className}"
        class:full-width={fullWidth}
        class:has-subtext={Boolean(subtext)}
    >
        <span class="btn-main">
            {@render children?.()}
        </span>

        {#if subtext}
            <span class="btn-sub" aria-live="off">{subtext}</span>
        {/if}
    </a>
{:else}
    <button
        {type}
        {name}
        {value}
        {disabled}
        {onclick}
        class="pirate-btn variant-{variant} {className}"
        class:full-width={fullWidth}
        class:has-subtext={Boolean(subtext)}
    >
        <span class="btn-main">
            {@render children?.()}
        </span>

        {#if subtext}
            <span class="btn-sub" aria-live="off">{subtext}</span>
        {/if}
    </button>
{/if}

<style>
    .pirate-btn {
        min-height: 48px;
        padding: 0.45rem 1rem;
        box-sizing: border-box;
        text-decoration: none;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.15rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        border: 2px solid #2b180a;
        border-radius: 6px;
        cursor: pointer;
        transition: transform 0.12s ease, filter 0.2s ease, opacity 0.2s ease;
    }

    .pirate-btn.full-width {
        width: 100%;
    }

    .btn-main {
        line-height: 1.15;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    .btn-sub {
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 0.85rem;
        font-weight: 400;
        letter-spacing: 0.02em;
        text-transform: none;
        font-variant-numeric: tabular-nums;
        opacity: 0.88;
        line-height: 1.1;
    }

    /* Primary (Emerald Green — Claim / Buy) */
    .variant-primary {
        background: linear-gradient(180deg, #2d6f4e 0%, #1d4e35 100%);
        color: #f6ead2;
        box-shadow:
            inset 0 1px 0 rgba(255, 240, 200, 0.25),
            0 3px 0 #143624,
            0 6px 12px rgba(36, 18, 5, 0.3);
    }
    .variant-nav {
        background: linear-gradient(180deg, #211710 0%, #120c08 100%);
        color: #f5cf76;
        border-color: rgba(212, 175, 55, 0.6);
        box-shadow:
            inset 0 1px 0 rgba(245, 207, 118, 0.18),
            0 3px 0 #090604,
            0 6px 14px rgba(0, 0, 0, 0.45);
    }

    .variant-nav:not(:disabled):hover {
        border-color: rgba(245, 207, 118, 0.9);
        color: #fce39c;
    }

    /* Danger (Crimson — Sell) */
    .variant-danger {
        background: linear-gradient(180deg, #9c2b24 0%, #731c17 100%);
        color: #f6ead2;
        box-shadow:
            inset 0 1px 0 rgba(255, 220, 200, 0.22),
            0 3px 0 #4a100c,
            0 6px 12px rgba(36, 18, 5, 0.35);
    }

    .pirate-btn:not(:disabled):hover {
        filter: brightness(1.08);
        transform: translateY(-1px);
    }

    .pirate-btn:not(:disabled):active {
        transform: translateY(1px) scale(0.98);
    }

    /* Default disabled state */
    .pirate-btn:disabled {
        background: rgba(74, 42, 16, 0.18);
        color: #5e3e22;
        border-color: rgba(74, 42, 16, 0.35);
        box-shadow: none;
        cursor: not-allowed;
    }

    /* Status variants (override default disabled look when disabled) */
    .variant-processing,
    .variant-processing:disabled {
        background: rgba(168, 112, 20, 0.22);
        color: #4a2a08;
        border-color: rgba(130, 82, 12, 0.55);
        box-shadow: none;
        animation: pirate-btn-pulse 1.5s infinite ease-in-out;
    }

    .variant-success,
    .variant-success:disabled {
        background: rgba(29, 78, 53, 0.18);
        color: #163d29;
        border: 1.5px solid rgba(29, 78, 53, 0.55);
        box-shadow: none;
    }

    .variant-error,
    .variant-error:disabled,
    .variant-negative,
    .variant-negative:disabled {
        background: rgba(139, 29, 24, 0.14);
        color: #7a120d;
        border: 1.5px solid rgba(139, 29, 24, 0.45);
        box-shadow: none;
    }

    .variant-locked,
    .variant-locked:disabled {
        background: rgba(74, 42, 16, 0.12);
        color: #6b4c30;
        border: 1.5px dashed rgba(74, 42, 16, 0.4);
        box-shadow: none;
    }

    .variant-warning,
    .variant-warning:disabled {
        background: rgba(180, 114, 16, 0.16);
        color: #6b3d04;
        border: 1.5px solid rgba(150, 92, 12, 0.55);
        box-shadow: none;
    }

    @keyframes pirate-btn-pulse {
        0% { opacity: 0.65; }
        50% { opacity: 1; }
        100% { opacity: 0.65; }
    }
</style>