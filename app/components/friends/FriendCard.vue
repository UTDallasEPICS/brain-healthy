<script setup lang="ts">
  // One student in a friends list: avatar, name, an optional second line, and
  // whatever action buttons the parent puts in the default slot.
  defineProps<{ username: string; profileImage?: string | null; subtitle?: string }>()
</script>

<template>
  <BaseCard color="cream" class="flex items-center gap-3">
    <BaseAvatar :name="username || '?'" :src="profileImage ?? undefined" />
    <div class="min-w-0 flex-1">
      <p class="truncate font-bold">{{ username }}</p>
      <p v-if="subtitle" class="truncate text-sm opacity-75">{{ subtitle }}</p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <slot />
    </div>
  </BaseCard>
</template>
