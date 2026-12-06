<script lang="ts">
  import type { Category } from '../../domain/category';

  interface Props {
    categories?: Category[];
    selectedCategoryId?: string;
    durationMin?: number;
    durationLocked?: boolean;
    mission?: string;
    shieldEnabled?: boolean;
    isMuted?: boolean;
    runningColor?: string;
    idleColor?: string;
    onSelectCategory?: (id: string) => void;
    onDurationChange?: (minutes: number) => void;
    onMissionChange?: (mission: string) => void;
    onShieldChange?: (enabled: boolean) => void;
    onNewCategory?: () => void;
    onEditCategory?: (category: Category) => void;
    onDeactivateCategory?: (category: Category) => void;
    onToggleAudio?: () => void;
    onTestAudio?: () => void;
    onRunningColorChange?: (color: string) => void;
    onIdleColorChange?: (color: string) => void;
    onResetRunningColor?: () => void;
    onResetIdleColor?: () => void;
  }

  let { categories = [], selectedCategoryId = '', durationMin = 45, durationLocked = false, mission = '', shieldEnabled = true, isMuted = false, runningColor = '#13542e', idleColor = '#c04b12', onSelectCategory, onDurationChange, onMissionChange, onShieldChange, onNewCategory, onEditCategory, onDeactivateCategory, onToggleAudio, onTestAudio, onRunningColorChange, onIdleColorChange, onResetRunningColor, onResetIdleColor }: Props = $props();
  const instanceId = $props.id();
  const missionId = `${instanceId}-focus-mission`;
  const durationId = `${instanceId}-focus-duration`;
  const shieldId = `${instanceId}-focus-shield`;
  const runningColorId = `${instanceId}-running-color`;
  const idleColorId = `${instanceId}-idle-color`;
</script>

<div class="flex flex-col gap-5 font-body-md text-body-md text-ink-black">
  <label for={missionId} class="flex flex-col gap-2 font-label-lg text-label-lg">MISSÃO DO BLOCO
    <input id={missionId} type="text" value={mission} oninput={event => onMissionChange?.(event.currentTarget.value)} placeholder="Em que você quer focar?" class="rounded-md bg-surface-bright p-3 stamp-border font-body-md text-body-md" />
  </label>

  <label for={durationId} class="flex flex-col gap-2 font-label-lg text-label-lg">DURAÇÃO PERSONALIZADA (MIN)
    <input id={durationId} type="number" min="5" max="180" step="1" value={durationMin} disabled={durationLocked} onchange={event => onDurationChange?.(event.currentTarget.valueAsNumber)} class="rounded-md bg-surface-bright p-3 stamp-border font-body-md text-body-md disabled:opacity-60" />
    {#if durationLocked}<span class="text-forest-dark font-label-sm text-label-sm">TEMPO RESTANTE FIXO · CATEGORIA VINCULADA À META</span>{/if}
  </label>

  <section aria-label="Categorias de trabalho" class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-label-lg text-label-lg">CATEGORIAS</h3>
      <button data-new-category type="button" class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md hover:bg-surface-container" onclick={() => onNewCategory?.()}>NOVA CATEGORIA</button>
    </div>
    {#each categories as category (category.id)}
      <div class="flex min-w-0 items-center gap-2 rounded-md p-2 stamp-border-sm">
        <button type="button" aria-label={`Selecionar categoria: ${category.name}`} aria-pressed={selectedCategoryId === category.id} disabled={durationLocked} class="flex min-w-0 flex-1 items-center gap-2 rounded-md p-2 text-left disabled:opacity-60 {selectedCategoryId === category.id ? 'bg-forest-dark text-surface-bright' : 'hover:bg-surface-container'}" onclick={() => onSelectCategory?.(category.id)}>
          <span class="material-symbols-outlined" aria-hidden="true">{category.icon}</span><span class="break-words [overflow-wrap:anywhere]">{category.name}</span>
        </button>
        <button type="button" aria-label={`Editar categoria: ${category.name}`} class="rounded-md p-2 hover:bg-surface-container" onclick={() => onEditCategory?.(category)}><span class="material-symbols-outlined" aria-hidden="true">edit</span></button>
        <button type="button" aria-label={`Desativar categoria: ${category.name}`} class="rounded-md p-2 text-terracotta hover:bg-surface-container" onclick={() => onDeactivateCategory?.(category)}><span class="material-symbols-outlined" aria-hidden="true">delete</span></button>
      </div>
    {/each}
  </section>

  <section aria-label="Cores do pulso da barra de tarefas" class="flex flex-col gap-3">
    <h3 class="font-label-lg text-label-lg">CORES DO PULSO DA BARRA DE TAREFAS</h3>
    <div class="flex flex-wrap items-end gap-3">
      <label for={runningColorId} class="flex flex-col gap-1 font-label-md text-label-md">EM FOCO
        <span class="flex items-center gap-2">
          <input id={runningColorId} data-running-color type="color" value={runningColor} oninput={event => onRunningColorChange?.(event.currentTarget.value)} class="h-10 w-14 cursor-pointer rounded-md bg-surface-bright p-1 stamp-border" />
          <span class="font-body-sm text-body-sm text-on-surface-variant">{runningColor}</span>
        </span>
      </label>
      <button data-reset-running-color type="button" class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md hover:bg-surface-container" onclick={() => onResetRunningColor?.()}>RESTAURAR FOCO</button>
    </div>
    <div class="flex flex-wrap items-end gap-3">
      <label for={idleColorId} class="flex flex-col gap-1 font-label-md text-label-md">PRONTO
        <span class="flex items-center gap-2">
          <input id={idleColorId} data-idle-color type="color" value={idleColor} oninput={event => onIdleColorChange?.(event.currentTarget.value)} class="h-10 w-14 cursor-pointer rounded-md bg-surface-bright p-1 stamp-border" />
          <span class="font-body-sm text-body-sm text-on-surface-variant">{idleColor}</span>
        </span>
      </label>
      <button data-reset-idle-color type="button" class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md hover:bg-surface-container" onclick={() => onResetIdleColor?.()}>RESTAURAR PRONTO</button>
    </div>
  </section>

  <label for={shieldId} class="flex items-center gap-3 font-label-lg text-label-lg"><input id={shieldId} type="checkbox" checked={shieldEnabled} onchange={event => onShieldChange?.(event.currentTarget.checked)} class="h-5 w-5 accent-forest-dark" />ESCUDO DO GANSO</label>
  <div class="flex flex-wrap gap-3">
    <button data-audio-toggle type="button" aria-pressed={isMuted} class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md" onclick={() => onToggleAudio?.()}>{isMuted ? 'ATIVAR SOM' : 'SILENCIAR SOM'}</button>
    <button data-audio-test type="button" class="btn-press rounded-md px-3 py-2 stamp-border font-label-md text-label-md" onclick={() => onTestAudio?.()}>TESTAR HONK</button>
  </div>
</div>
