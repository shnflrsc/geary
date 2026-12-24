<script lang="ts">
  import type { PageProps } from './$types';
  import { enhance } from '$app/forms';

  const { data, form }: PageProps = $props();
  const field = 'rounded-lg border border-border-strong bg-canvas-paper px-3 py-2 text-sm';
  const button = field + ' cursor-pointer hover:border-brand-crimson';
</script>

<div class="mx-auto max-w-5xl space-y-6 px-4 py-8">
  <div>
    <h1 class="font-heading text-2xl font-bold text-ink-primary">Reference index</h1>
    <p class="mt-1 text-sm text-ink-secondary">
      Cross-resource links are detected from published content and structured fields. Reindex after a failed update, or rebuild the derived index.
    </p>
  </div>

  {#if form?.error}<p role="alert" class="text-sm text-brand-crimson">{form.error}</p>{/if}
  {#if form?.reindexed}<p role="status" class="text-sm text-ink-secondary">Reindexed {form.reindexed}.</p>{/if}
  {#if form?.rebuilt !== undefined}<p role="status" class="text-sm text-ink-secondary">Rebuilt {form.rebuilt} resources{form.failures ? ` with ${form.failures} failures` : ''}.</p>{/if}

  <dl class="grid gap-3 sm:grid-cols-4">
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Relationships</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.relationships ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Derived references</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.derived ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Unresolved</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.unresolved ?? 0}</dd></div>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4"><dt class="text-xs text-ink-secondary">Index failures</dt><dd class="text-lg font-semibold">{data.monitoring.counts?.failed ?? 0}</dd></div>
  </dl>

  <div class="flex flex-wrap gap-2">
    <form method="POST" action="?/rebuild" use:enhance>
      <button class={button} type="submit">Rebuild entire index</button>
    </form>
    <form method="GET" class="flex min-w-0 flex-1 flex-wrap gap-2">
      <input class={field + ' min-w-0 flex-1'} name="entity" value={data.entity} placeholder="Canonical ID, e.g. document:transcript-of-records" />
      <button class={button} type="submit">Inspect</button>
    </form>
  </div>

  {#if data.inspection}
    <section class="space-y-3 rounded-xl border border-border-subtle p-4">
      <h2 class="font-heading text-base font-semibold">Inspect {data.entity}</h2>
      <p class="text-xs text-ink-secondary">Status: {data.inspection.state?.status ?? 'not indexed'}{data.inspection.state?.error ? ` · ${data.inspection.state.error}` : ''}</p>
      <form method="POST" action={'?/reindex&entity=' + encodeURIComponent(data.entity)} use:enhance>
        <input type="hidden" name="entityId" value={data.entity} />
        <button class={button} type="submit">Reindex this resource</button>
      </form>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <h3 class="text-sm font-semibold">Outgoing</h3>
          <ul class="mt-2 space-y-1 text-xs">
            {#each data.inspection.outgoing as row (row.id)}
              <li>{row.kind}: {row.targetId}</li>
            {:else}<li class="text-ink-secondary">None</li>{/each}
          </ul>
        </div>
        <div>
          <h3 class="text-sm font-semibold">Incoming</h3>
          <ul class="mt-2 space-y-1 text-xs">
            {#each data.inspection.incoming as row (row.id)}
              <li>{row.kind}: {row.sourceId}</li>
            {:else}<li class="text-ink-secondary">None</li>{/each}
          </ul>
        </div>
      </div>
      {#if data.inspection.unresolved.length}
        <div>
          <h3 class="text-sm font-semibold">Unresolved from this resource</h3>
          <ul class="mt-2 space-y-1 text-xs">
            {#each data.inspection.unresolved as row (row.id)}
              <li>{row.href} · {row.reason}</li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>
  {/if}

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Unresolved internal references</h2>
    <ul class="divide-y divide-border-subtle text-xs">
      {#each data.monitoring.unresolved as row (row.id)}
        <li class="py-2"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.sourceId)}>{row.sourceId}</a> → {row.href} · {row.reason}</li>
      {:else}<li class="py-2 text-ink-secondary">None</li>{/each}
    </ul>
  </section>

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Indexing failures</h2>
    <ul class="divide-y divide-border-subtle text-xs">
      {#each data.monitoring.failures as row (row.entityId)}
        <li class="py-2">{row.entityId} · {row.error}</li>
      {:else}<li class="py-2 text-ink-secondary">None</li>{/each}
    </ul>
  </section>

  <section class="space-y-2">
    <h2 class="font-heading text-base font-semibold">Resources with no incoming references</h2>
    <ul class="divide-y divide-border-subtle text-xs">
      {#each data.monitoring.unreferenced as row (row.id)}
        <li class="py-2"><a class="text-brand-crimson hover:underline" href={'/admin/references?entity=' + encodeURIComponent(row.id)}>{row.name}</a> · {row.kind}</li>
      {:else}<li class="py-2 text-ink-secondary">None</li>{/each}
    </ul>
  </section>

  {#if data.unresolvedLegacy.length}
    <section class="space-y-2">
      <h2 class="font-heading text-base font-semibold">Preserved unresolved legacy relationships</h2>
      <ul class="divide-y divide-border-subtle text-xs">
        {#each data.unresolvedLegacy as item (item.id)}
          <li class="py-2">[{item.kind}] {item.ownerDomain}:{item.ownerId} → {item.targetDomain}:{item.targetId}</li>
        {/each}
      </ul>
    </section>
  {/if}
</div>
