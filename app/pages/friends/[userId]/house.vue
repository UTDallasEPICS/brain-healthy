<script setup lang="ts">
  // A friend's room, read-only. GET /api/house/:userId answers 403 unless the
  // two students are currently friends.
  interface FriendHouse {
    name: string
    baseAssetKey: string
    decorations: {
      id: string
      name: string
      assetKey: string
      positionX: number | null
      positionY: number | null
      rotation: number | null
    }[]
  }

  const route = useRoute()
  const userId = computed(() => String(route.params.userId))

  const { data: house, error } = await useFetch<FriendHouse>(() => `/api/house/${userId.value}`)
  // Reuses the Friends page's list (same key) for the friend's name.
  const { data: list } = await useFetch<{ friends: { userId: string; username: string }[] }>(
    '/api/friends',
    { key: FRIENDS_KEY }
  )
  const friendName = computed(
    () => list.value?.friends.find((friend) => friend.userId === userId.value)?.username
  )

  const errorMessage = computed(() => {
    const status = error.value?.statusCode
    if (status === 403) return "You can only visit your friends' houses."
    if (status === 404) return "This friend doesn't have a house yet."
    return 'This house could not load. Please refresh and try again.'
  })
</script>

<template>
  <div class="text-fg mx-auto w-full max-w-[1120px] space-y-4 px-3 py-2 sm:px-4">
    <div class="space-y-1">
      <NuxtLink to="/friends" class="text-sm font-bold underline">← Back to friends</NuxtLink>
      <h2 class="text-2xl font-bold break-words">
        {{ friendName ? `${friendName}'s house` : 'Friend’s house' }}
      </h2>
    </div>

    <p v-if="error" role="alert" :class="['rounded-2xl border-2 px-4 py-2 text-sm', TONES.pink]">
      {{ errorMessage }}
    </p>

    <div v-else class="mx-auto w-[min(100%,max(18rem,calc((100dvh_-_16rem)*286/330)))]">
      <HomeRoomView
        :decorations="house?.decorations"
        :room-asset="house?.baseAssetKey"
        allow-fullscreen
      />
    </div>
  </div>
</template>
