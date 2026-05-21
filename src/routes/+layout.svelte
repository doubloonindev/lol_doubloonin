<script lang="ts">
	import { invalidate } from "$app/navigation";
	import { onMount, type Snippet } from "svelte";
	import type { LayoutData } from "./$types";

	// Tell $props exactly what data and children look like
	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	let { supabase, session } = $derived(data);

	onMount(() => {
		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange((event, _session) => {
			if (_session?.expires_at !== session?.expires_at) {
				invalidate("supabase:auth");
			}
		});

		return () => subscription.unsubscribe();
	});
</script>

{@render children()}
