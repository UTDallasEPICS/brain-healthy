<script setup lang="ts">
  // moveOnly: the selection can be moved but not rotated or put away (the avatar).
  defineProps<{ hasSelection: boolean; moving: boolean; moveOnly?: boolean }>()

  defineEmits<{ rotate: []; move: []; putAway: []; done: [] }>()

  const button =
    'border-outline text-ink grid size-12 cursor-pointer place-items-center rounded-full border-2 transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <div
    class="border-outline bg-navy flex items-center justify-around rounded-full border-2 px-4 py-2"
  >
    <button
      type="button"
      aria-label="Rotate"
      title="Rotate"
      :disabled="!hasSelection || moveOnly"
      :class="[button, 'bg-grape']"
      @click="$emit('rotate')"
    >
      <UIcon name="i-lucide-rotate-cw" class="size-6" />
    </button>
    <button
      type="button"
      aria-label="Move"
      title="Move"
      :aria-pressed="moving"
      :disabled="!hasSelection"
      :class="[button, 'bg-leaf', moving ? 'ring-sun ring-4' : '']"
      @click="$emit('move')"
    >
      <UIcon name="i-lucide-move" class="size-6" />
    </button>
    <button
      type="button"
      aria-label="Put away"
      title="Put away"
      :disabled="!hasSelection || moveOnly"
      :class="[button, 'bg-blush']"
      @click="$emit('putAway')"
    >
      <UIcon name="i-lucide-arrow-down-to-line" class="size-6" />
    </button>
    <button
      type="button"
      aria-label="Done"
      title="Done"
      :class="[button, 'bg-sun']"
      @click="$emit('done')"
    >
      <UIcon name="i-lucide-check" class="size-6" />
    </button>
  </div>
</template>
