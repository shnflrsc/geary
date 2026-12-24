<script lang="ts">
  const { notice }: { notice?: { message: string } | null } = $props();
</script>

{#if notice}
  <p role="note" class="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-primary">
    {notice.message}
    <a href="/contribute" class="font-medium text-brand-crimson hover:underline">Suggest an update</a>.
  </p>
{/if}
