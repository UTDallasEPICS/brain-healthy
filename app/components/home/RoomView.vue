<script setup lang="ts">
  interface RoomDecoration {
    id: string
    name: string
    assetKey: string
    positionX: number | null
    positionY: number | null
    rotation: number | null
  }

  withDefaults(defineProps<{ decorations?: RoomDecoration[]; roomAsset?: string }>(), {
    decorations: () => [],
    roomAsset: 'decor/cozy-room',
  })

  function imageFor(assetKey: string) {
    return `/${assetKey}.svg`
  }
</script>

<template>
  <div class="relative aspect-[286/330] w-full">
    <img :src="imageFor(roomAsset)" alt="Your room" class="absolute inset-0 size-full" />
    <img
      v-for="item in decorations"
      :key="item.id"
      :src="imageFor(item.assetKey)"
      :alt="item.name"
      class="pointer-events-none absolute w-[15%]"
      :style="{
        left: `${item.positionX ?? 50}%`,
        top: `${item.positionY ?? 50}%`,
        transform: decorationTransform(item.rotation),
      }"
    />
    <div class="absolute top-[74%] left-1/2 w-[13%] -translate-x-1/2 -translate-y-1/2">
      <slot name="avatar" />
    </div>
    <slot />
  </div>
</template>
