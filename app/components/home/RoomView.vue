<script setup lang="ts">
  interface RoomDecoration {
    id: string
    name: string
    assetKey: string
    positionX: number | null
    positionY: number | null
    rotation: number | null
  }

  const props = withDefaults(
    defineProps<{
      decorations?: RoomDecoration[]
      roomAsset?: string
      allowFullscreen?: boolean
      avatarPosition?: Point | null
    }>(),
    {
      decorations: () => [],
      roomAsset: 'decor/cozy-room',
      allowFullscreen: false,
      avatarPosition: null,
    }
  )

  // The avatar stands on a free floor slot, never on top of a decoration.
  const avatarSpot = computed<Point>(
    () => avatarSlot(props.avatarPosition, decorationSlotIds(props.decorations)) ?? AVATAR_HOME_POINT
  )

  function imageFor(assetKey: string) {
    return `/${assetKey}.svg`
  }

  // Fullscreen uses the browser Fullscreen API on the wrapper. Where element
  // fullscreen isn't available (iPhone Safari) or is refused, the wrapper is
  // "expanded" into a fixed full-viewport overlay instead. Both look the same.
  const wrapper = useTemplateRef<HTMLElement>('wrapper')
  const isFullscreen = ref(false)
  const isExpanded = ref(false)
  const isOpen = computed(() => isFullscreen.value || isExpanded.value)

  function syncFullscreen() {
    isFullscreen.value = !!wrapper.value && document.fullscreenElement === wrapper.value
  }

  async function toggleFullscreen() {
    if (isFullscreen.value) {
      await document.exitFullscreen().catch(() => {})
      return
    }
    if (isExpanded.value) {
      isExpanded.value = false
      return
    }
    const element = wrapper.value
    if (element && typeof element.requestFullscreen === 'function') {
      try {
        await element.requestFullscreen()
        return
      } catch {
        // Refused (e.g. inside an iframe) — fall back to the overlay below.
      }
    }
    isExpanded.value = true
  }

  // Esc already leaves real fullscreen (fullscreenchange syncs the state);
  // the expanded overlay needs its own handler.
  function closeExpandedOnEscape(event: KeyboardEvent) {
    if (event.key === 'Escape' && isExpanded.value) isExpanded.value = false
  }

  onMounted(() => {
    document.addEventListener('fullscreenchange', syncFullscreen)
    window.addEventListener('keydown', closeExpandedOnEscape)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', syncFullscreen)
    window.removeEventListener('keydown', closeExpandedOnEscape)
  })
</script>


<template>
  <div
    ref="wrapper"
    :class="isOpen ? 'bg-page fixed inset-0 z-50 flex items-center justify-center p-4' : 'w-full'"
  >
    <!-- When open, letterbox the room (286:330) inside the viewport (minus the p-4 padding). -->
    <div
      class="relative aspect-[286/330]"
      :class="isOpen ? 'w-[min(100%,calc((100dvh_-_2rem)*286/330))]' : 'w-full'"
    >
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
      <div
        class="absolute w-[13%] -translate-x-1/2 -translate-y-1/2"
        :style="{ left: `${avatarSpot.x}%`, top: `${avatarSpot.y}%` }"
      >
        <slot name="avatar" />
      </div>
      <slot />
      <button
        v-if="allowFullscreen"
        type="button"
        :aria-label="isOpen ? 'Exit fullscreen' : 'View room fullscreen'"
        class="border-outline bg-surface text-fg absolute top-2 right-2 z-10 grid size-10 cursor-pointer place-items-center rounded-full border-2 transition-transform hover:-translate-y-0.5 sm:top-3 sm:right-3"
        @click="toggleFullscreen"
      >
        <UIcon :name="isOpen ? 'i-lucide-minimize' : 'i-lucide-maximize'" class="size-5" />
      </button>
    </div>
  </div>
</template>