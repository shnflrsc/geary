<script lang="ts">
  import { booths, boothCategories, boothAreas } from '../../data/foundation-booths';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import type { PageProps } from './$types';
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  const { data }: PageProps = $props();
  let query = $state('');
  let category = $state('All');
  let area = $state('All');
  let reducedMotion = $state(true);
  onMount(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion = preference.matches; };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
  const search = $derived(query.trim().toLocaleLowerCase());
  const matches = $derived(booths.filter((booth) => (area === 'All' || booth.area === area) && (category === 'All' || booth.category === category) && (!search || `${booth.name} ${booth.description} ${booth.category}`.toLocaleLowerCase().includes(search))));
</script>

<SeoHead title="ALABFest: BulSUan’s Grand Bazaar" description="Find booths and designated areas at ALABFest." canonicalUrl={new URL('/booths', data.siteOrigin).href} ogImageUrl={new URL('/og-image.png', data.siteOrigin).href} />
<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
  <h1 class="font-heading text-3xl font-bold text-ink-primary">ALABFest: BulSUan’s Grand Bazaar</h1>
  <p class="mt-2 text-sm text-ink-secondary">December 1–4, 2026</p>
  <h2 class="mt-8 font-heading text-xl font-bold text-ink-primary">Explore Booths</h2>
  <div class="mt-4 flex flex-col gap-3 sm:flex-row">
    <label class="flex-1"><span class="sr-only">Search booths</span><input type="search" bind:value={query} placeholder="Search booths..." class="h-11 w-full rounded-lg border border-border-strong bg-surface-card px-4 text-sm text-ink-primary" /></label>
    <label><span class="sr-only">Filter by area</span><select bind:value={area} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary sm:w-auto"><option value="All">All areas</option>{#each boothAreas as item}<option value={item}>{item}</option>{/each}</select></label>
    <label><span class="sr-only">Filter by category</span><select bind:value={category} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary sm:w-auto"><option value="All">All categories</option>{#each boothCategories as item}<option value={item}>{item}</option>{/each}</select></label>
  </div>
  <section class="mt-8" aria-label="Booths">
    {#if matches.length}
      <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {#each matches as booth (booth.name)}
          <a href={booth.url} target="_blank" rel="noopener noreferrer" animate:flip={{ duration: reducedMotion ? 0 : 200 }} in:fade={{ duration: reducedMotion ? 0 : 180 }} class="group flex flex-col rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson motion-safe:active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-crimson">
            <span class="mb-2 text-xs font-semibold text-brand-crimson">{booth.category}</span>
            <h3 class="flex items-start justify-between gap-2 font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson"><span>{booth.name}</span><span aria-hidden="true" class="shrink-0 text-ink-muted">↗</span></h3>
            <p class="mt-2 text-sm leading-relaxed text-ink-secondary">{booth.description}</p>
            <p class="mt-auto pt-4 text-xs text-ink-muted">{booth.area}</p>
            <span class="sr-only">Opens booth page in a new tab</span>
          </a>
        {/each}
      </div>
    {:else}
      <p class="mt-4 text-sm text-ink-secondary">No booths match your search and filters.</p>
    {/if}
  </section>

</div>
