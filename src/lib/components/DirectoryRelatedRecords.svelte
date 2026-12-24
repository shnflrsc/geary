<script lang="ts">
  import GuideResourceCard from './GuideResourceCard.svelte';
  import { destinationIcons } from '#lib/resource-icons';
  import { domainLabels } from '#lib/geary-resources';
  import type { ResourceAction } from '#lib/resource-links';

  export type RelatedResourcesVariant = 'guide' | 'document' | 'directory' | 'map' | 'calendar';

  const PREVIEW = 8;
  const order: ResourceAction['destination'][] = ['guide', 'document', 'directory', 'map', 'calendar'];
  const { actions = [], variant }: { actions?: ResourceAction[]; variant: RelatedResourcesVariant } = $props();
  const headingId = $props.id();

  const groups = $derived.by(() => {
    const unique = new Map<string, ResourceAction>();
    for (const action of actions) {
      if (!unique.has(action.href)) unique.set(action.href, action);
    }
    return order
      .map((destination) => ({
        destination,
        label: domainLabels[destination],
        items: [...unique.values()].filter((item) => item.destination === destination),
      }))
      .filter((group) => group.items.length > 0);
  });
</script>

{#snippet icon(destination: ResourceAction['destination'], className: string)}
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class={className}>
    <path d={destinationIcons[destination]} />
  </svg>
{/snippet}

{#snippet more(items: ResourceAction[], summaryClass: string, bodyClass: string)}
  {#if items.length}
    <details>
      <summary class={summaryClass}>Show {items.length} more</summary>
      <div class={bodyClass}>
        {#each items as action (action.href)}
          {@render item(action)}
        {/each}
      </div>
    </details>
  {/if}
{/snippet}

{#snippet item(action: ResourceAction)}
  {#if variant === 'guide'}
    <GuideResourceCard {action} />
  {:else if variant === 'document'}
    <li class="py-2.5 first:pt-0 last:pb-0">
      <a href={action.href} class="inline-flex items-baseline gap-1.5 text-sm font-medium text-brand-crimson hover:text-brand-crimson-hover hover:underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson">
        {action.label}
      </a>
    </li>
  {:else if variant === 'directory'}
    <a href={action.href} class="flex min-h-11 items-start gap-2 rounded-sm py-1 text-sm font-semibold text-ink-primary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
      {@render icon(action.destination, 'mt-0.5 h-4 w-4 shrink-0 text-ink-secondary')}
      <span class="min-w-0 break-words">{action.label}</span>
    </a>
  {:else if variant === 'map'}
    <a href={action.href} class="flex w-full items-center justify-between gap-3 rounded-lg border border-border-subtle bg-canvas-paper p-3 text-left hover:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <span class="min-w-0">
        <span class="block text-sm font-semibold text-ink-primary">{action.label}</span>
        <span class="mt-0.5 flex items-center gap-1 text-xs font-medium text-ink-secondary">
          {@render icon(action.destination, 'size-3.5 shrink-0')}
          {domainLabels[action.destination]}
        </span>
      </span>
      <span aria-hidden="true" class="text-ink-secondary">›</span>
    </a>
  {:else}
    <a href={action.href} class="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">
      {@render icon(action.destination, 'size-4 shrink-0 text-ink-secondary')}
      <span class="min-w-0 break-words text-sm font-medium">
        {action.label}
        <span class="block text-xs font-normal text-ink-secondary">{domainLabels[action.destination]}</span>
      </span>
    </a>
  {/if}
{/snippet}

{#if groups.length}
  {#if variant === 'guide'}
    <section aria-labelledby={headingId} class="mt-8 space-y-4">
      <p id={headingId} class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">Related resources</p>
      {#each groups as group (group.destination)}
        <div class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">{group.label}</p>
          {#each group.items.slice(0, PREVIEW) as action (action.href)}
            {@render item(action)}
          {/each}
          {@render more(group.items.slice(PREVIEW), 'cursor-pointer text-xs font-semibold uppercase tracking-wider text-ink-secondary', 'mt-2 space-y-2')}
        </div>
      {/each}
    </section>
  {:else if variant === 'document'}
    <section aria-labelledby={headingId}>
      <h2 id={headingId} class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
        <span>Related resources</span>
      </h2>
      <div class="mt-3 space-y-4 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
        {#each groups as group (group.destination)}
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{group.label}</h3>
            <ul class="mt-2 divide-y divide-border-subtle">
              {#each group.items.slice(0, PREVIEW) as action (action.href)}
                {@render item(action)}
              {/each}
            </ul>
            {#if group.items.length > PREVIEW}
              <details>
                <summary class="mt-2 cursor-pointer text-sm font-semibold text-ink-primary hover:text-brand-crimson">Show {group.items.length - PREVIEW} more</summary>
                <ul class="mt-2 divide-y divide-border-subtle">
                  {#each group.items.slice(PREVIEW) as action (action.href)}
                    {@render item(action)}
                  {/each}
                </ul>
              </details>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {:else if variant === 'directory'}
    <section aria-labelledby={headingId} class="mt-3 space-y-3 text-sm">
      <h3 id={headingId} class="font-semibold">Related resources</h3>
      {#each groups as group (group.destination)}
        <div>
          <p class="text-xs font-semibold text-ink-secondary">{group.label}</p>
          <div class="mt-1 space-y-1">
            {#each group.items.slice(0, PREVIEW) as action (action.href)}
              {@render item(action)}
            {/each}
            {@render more(group.items.slice(PREVIEW), 'cursor-pointer py-1 text-sm font-semibold text-ink-secondary', 'mt-1 space-y-1')}
          </div>
        </div>
      {/each}
    </section>
  {:else if variant === 'map'}
    <section aria-labelledby={headingId} class="mt-4 space-y-2">
      <h3 id={headingId} class="text-sm font-semibold">Related resources</h3>
      {#each groups as group (group.destination)}
        <div class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wide text-ink-secondary">{group.label}</p>
          {#each group.items.slice(0, PREVIEW) as action (action.href)}
            {@render item(action)}
          {/each}
          {@render more(group.items.slice(PREVIEW), 'cursor-pointer text-xs font-semibold text-ink-secondary', 'mt-2 space-y-2')}
        </div>
      {/each}
    </section>
  {:else}
    <section aria-labelledby={headingId} class="mt-3 border-t border-border-subtle pt-3">
      <h3 id={headingId} class="text-sm font-semibold">Related resources</h3>
      {#each groups as group (group.destination)}
        <div class="mt-2">
          <p class="px-2 text-xs font-medium text-ink-secondary">{group.label}</p>
          <ul class="mt-1 divide-y divide-border-subtle">
            {#each group.items.slice(0, PREVIEW) as action (action.href)}
              <li>{@render item(action)}</li>
            {/each}
          </ul>
          {#if group.items.length > PREVIEW}
            <details>
              <summary class="cursor-pointer px-2 py-2 text-sm text-ink-secondary">Show {group.items.length - PREVIEW} more</summary>
              <ul class="mt-1 divide-y divide-border-subtle">
                {#each group.items.slice(PREVIEW) as action (action.href)}
                  <li>{@render item(action)}</li>
                {/each}
              </ul>
            </details>
          {/if}
        </div>
      {/each}
    </section>
  {/if}
{/if}
