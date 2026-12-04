<script setup lang="ts">
  // One student in a friends list: picture, name, an optional second line, and
  // whatever action buttons the parent puts in the default slot. Accepted
  // friends pass their `avatar` look, drawn in place of the profile picture,
  // and are shown by their avatar's name rather than their account name.
  defineProps<{
    username: string
    profileImage?: string | null
    avatar?: AvatarLook
    subtitle?: string
  }>()
</script>

<template>
  <BaseCard color="cream" class="flex items-center gap-3">
    <span
      v-if="avatar"
      class="border-outline bg-surface-alt grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 p-0.5"
    >
      <AvatarCharacter
        :color="avatar.color"
        :face="avatar.face"
        :accessory="avatar.accessory"
        :label="`${username}'s avatar, ${avatar.name}`"
      />
    </span>
    <BaseAvatar v-else :name="username || '?'" :src="profileImage ?? undefined" />
    <div class="min-w-0 flex-1">
      <p class="truncate font-bold">{{ avatar?.name || username }}</p>
      <p v-if="subtitle" class="truncate text-sm opacity-75">{{ subtitle }}</p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <slot />
    </div>
  </BaseCard>
</template>
