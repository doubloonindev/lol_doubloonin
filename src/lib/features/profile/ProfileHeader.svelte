<script lang="ts">
    import { enhance } from '$app/forms';
    import PirateButton from '$lib/components/pirate/PirateButton.svelte';

    let {
        displayName = 'Guest Captain',
        avatarUrl = null,
        email = null,
        isAnonymous = false
    }: {
        displayName?: string;
        avatarUrl?: string | null;
        email?: string | null;
        isAnonymous?: boolean;
    } = $props();

    let isEditing = $state(false);
    let isSaving = $state(false);
    let feedback = $state<{ type: 'success' | 'error'; text: string } | null>(null);

    let draftName = $state(displayName);
    let draftAvatar = $state(avatarUrl ?? '');
    let previewError = $state(false);

    $effect(() => {
        draftName = displayName;
        draftAvatar = avatarUrl ?? '';
        previewError = false;
    });

    function openEdit() {
        draftName = displayName;
        draftAvatar = avatarUrl ?? '';
        previewError = false;
        feedback = null;
        isEditing = true;
    }

    function cancelEdit() {
        isEditing = false;
        feedback = null;
    }

    let shownAvatar = $derived(isEditing ? draftAvatar.trim() || null : avatarUrl);
    let shownName = $derived((isEditing ? draftName.trim() : displayName) || 'Captain');
</script>

<div class="profile-header">
    <div class="header-main">
        <div class="identity">
            {#if shownAvatar && !previewError}
                <img
                    src={shownAvatar}
                    alt={shownName}
                    class="avatar"
                    referrerpolicy="no-referrer"
                    onerror={() => (previewError = true)}
                />
            {:else}
                <span class="avatar avatar-fallback" aria-hidden="true">
                    {shownName.charAt(0).toUpperCase()}
                </span>
            {/if}

            <div class="identity-text">
                <div class="title-row">
                    <h1 class="captain-name">{displayName}</h1>
                    {#if !isEditing}
                        <button type="button" class="edit-toggle" onclick={openEdit}>
                            Edit Profile
                        </button>
                    {/if}
                </div>
                <p class="subtitle">
                    {#if isAnonymous}
                        Guest Account
                    {:else if email}
                        {email}
                    {:else}
                        Captain's Ledger
                    {/if}
                </p>
            </div>
        </div>

        <a href="/" class="back-link">← Back to Market</a>
    </div>

    {#if isEditing}
        <form
            method="POST"
            action="?/updateProfile"
            class="edit-form"
            use:enhance={() => {
                isSaving = true;
                feedback = null;

                return async ({ result, update }) => {
                    isSaving = false;

                    if (result.type === 'success') {
                        isEditing = false;
                        feedback = { type: 'success', text: 'Profile updated.' };
                    } else if (result.type === 'failure') {
                        const err = (result.data as { error?: string } | undefined)?.error;
                        feedback = { type: 'error', text: err || 'Failed to update profile.' };
                    } else {
                        feedback = { type: 'error', text: 'Network error while saving.' };
                    }

                    await update({ reset: false });
                };
            }}
        >
            <div class="fields-grid">
                <label class="field">
                    <span class="field-label">Display Name</span>
                    <input
                        type="text"
                        name="display_name"
                        bind:value={draftName}
                        minlength={2}
                        maxlength={24}
                        required
                        placeholder="Captain Blackbeard"
                        class="parchment-input"
                    />
                    <span class="field-hint">2–24 characters, unique on the leaderboard.</span>
                </label>

                <label class="field">
                    <span class="field-label">Image URL</span>
                    <input
                        type="url"
                        name="avatar_url"
                        bind:value={draftAvatar}
                        oninput={() => (previewError = false)}
                        placeholder="https://example.com/avatar.png"
                        class="parchment-input"
                    />
                    <span class="field-hint">Leave blank to use your initial Jolly Roger.</span>
                </label>
            </div>

            <div class="form-actions">
                <div class="save-wrap">
                    <PirateButton
                        type="submit"
                        variant={isSaving ? 'processing' : 'primary'}
                        disabled={isSaving}
                        fullWidth={false}
                    >
                        {isSaving ? 'Saving...' : 'Save Changes'}
                    </PirateButton>
                </div>
                <button type="button" class="cancel-btn" onclick={cancelEdit} disabled={isSaving}>
                    Cancel
                </button>
            </div>
        </form>
    {/if}

    {#if feedback}
        <p class="feedback" class:error={feedback.type === 'error'}>
            {feedback.text}
        </p>
    {/if}
</div>

<style>
    .profile-header {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .header-main {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 1rem;
    }

    .identity {
        display: flex;
        align-items: center;
        gap: 1rem;
        min-width: 0;
    }

    .avatar {
        width: 58px;
        height: 58px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 2px solid rgba(74, 42, 16, 0.65);
        box-shadow: 0 3px 8px rgba(36, 18, 5, 0.3);
        background: rgba(74, 42, 16, 0.14);
    }

    .avatar-fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-weight: 700;
        font-size: 1.6rem;
        color: #3a2210;
    }

    .identity-text {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 0;
    }

    .title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.65rem;
    }

    .captain-name {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: clamp(1.5rem, 3vw, 2rem);
        font-weight: 700;
        color: #2b180a;
        line-height: 1.1;
    }

    .subtitle {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1rem;
        color: #543218;
    }

    .edit-toggle {
        padding: 0.2rem 0.65rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.85rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: #3a2210;
        background: rgba(74, 42, 16, 0.12);
        border: 1px solid rgba(74, 42, 16, 0.45);
        border-radius: 4px;
        cursor: pointer;
        transition: background 0.15s ease;
    }

    .edit-toggle:hover {
        background: rgba(74, 42, 16, 0.22);
    }

    .back-link {
        padding: 0.45rem 0.95rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.92rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        text-decoration: none;
        color: #f2cf7d;
        background: rgba(29, 19, 12, 0.9);
        border: 1.5px solid rgba(212, 175, 55, 0.45);
        border-radius: 6px;
        box-shadow: 0 3px 8px rgba(24, 12, 4, 0.3);
        transition: transform 0.12s ease, filter 0.15s ease;
        white-space: nowrap;
    }

    .back-link:hover {
        filter: brightness(1.1);
        transform: translateY(-1px);
    }

    /* Inline Edit Form */
    .edit-form {
        padding-top: 1rem;
        border-top: 1.5px dashed rgba(74, 42, 16, 0.35);
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .fields-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .field-label {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #3a2210;
    }

    .parchment-input {
        padding: 0.55rem 0.75rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.05rem;
        color: #2b180a;
        background: rgba(255, 248, 234, 0.75);
        border: 1.5px solid rgba(74, 42, 16, 0.45);
        border-radius: 5px;
        outline: none;
        transition: border-color 0.15s ease, background 0.15s ease;
    }

    .parchment-input:focus {
        border-color: #1d4e35;
        background: rgba(255, 250, 240, 0.95);
    }

    .field-hint {
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 0.85rem;
        color: #5e3e22;
    }

    .form-actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .cancel-btn {
        padding: 0.55rem 1rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.98rem;
        font-weight: 700;
        color: #4a2c14;
        background: transparent;
        border: 1.5px solid rgba(74, 42, 16, 0.4);
        border-radius: 6px;
        cursor: pointer;
    }

    .cancel-btn:hover {
        background: rgba(74, 42, 16, 0.1);
    }

    .feedback {
        margin: 0;
        padding: 0.5rem 0.75rem;
        border-radius: 5px;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.96rem;
        background: rgba(29, 78, 53, 0.14);
        border: 1px solid rgba(29, 78, 53, 0.45);
        color: #163d29;
    }

    .feedback.error {
        background: rgba(139, 29, 24, 0.14);
        border-color: rgba(139, 29, 24, 0.45);
        color: #7a120d;
    }

    @media (max-width: 680px) {
        .fields-grid {
            grid-template-columns: 1fr;
        }
    }
</style>