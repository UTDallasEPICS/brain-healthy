<script setup lang="ts">
  interface TrayItem {
    id: string
    name: string
    assetKey: string
  }

  defineProps<{ items: TrayItem[]; selectedId: string | null }>()

  defineEmits<{ select: [item: TrayItem]; dragStart: [item: TrayItem, event: PointerEvent] }>()
</script>

<template>
  <div class="border-outline bg-cream flex items-center gap-2 rounded-2xl border-2 p-3">
    <div class="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        :aria-label="`Place ${item.name}`"
        :aria-pressed="selectedId === item.id"
        :title="item.name"
        class="border-outline grid size-16 shrink-0 cursor-grab touch-pan-x place-items-center rounded-xl border-2 bg-white"
        :class="selectedId === item.id ? 'ring-grape ring-4' : ''"
        @click="$emit('select', item)"
        @pointerdown="$emit('dragStart', item, $event)"
      >
        <img :src="`/${item.assetKey}.svg`" alt="" class="size-12" draggable="false" />
      </button>
      <p v-if="!items.length" class="text-ink self-center text-sm">
        Everything you own is in your room.
      </p>
    </div>
    <NuxtLink
      to="/inventory"
      class="border-outline bg-cloud text-ink grid size-16 shrink-0 place-items-center rounded-xl border-2 text-sm font-bold"
    >
      More
    </NuxtLink>
  </div>
</template>
