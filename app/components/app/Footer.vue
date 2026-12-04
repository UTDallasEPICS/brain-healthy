<script setup lang="ts">
  const links = [
    { label: 'Home', to: '/', icon: 'i-lucide-house' },
    { label: 'Avatar', to: '/avatar', icon: 'i-lucide-circle-user-round' },
    { label: 'Friends', to: '/friends', icon: 'i-lucide-users' },
    { label: 'Quests & Lessons', to: '/quests', icon: 'i-lucide-clipboard-list' },
    { label: 'Inventory', to: '/inventory', icon: 'i-lucide-box' },
  ]

  const route = useRoute()
  function isActive(to: string) {
    return to === '/' ? route.path === '/' : route.path.startsWith(to)
  }

  // A red dot on Friends while friend requests or unread messages are waiting.
  // Shares the Friends page's list (same key), so handling them there clears it
  // at once; re-checked on every page change to pick up anything new.
  const { data: friends, refresh: refreshFriends } = await useFetch<{
    friends: { unreadCount: number }[]
    incoming: unknown[]
  }>('/api/friends', { key: FRIENDS_KEY })
  const hasFriendUpdates = computed(
    () =>
      (friends.value?.incoming.length ?? 0) > 0 ||
      (friends.value?.friends.some((friend) => friend.unreadCount > 0) ?? false)
  )
  watch(
    () => route.path,
    () => refreshFriends()
  )
</script>

<template>
  <nav aria-label="Main navigation" class="sticky bottom-0 z-30 px-3 pb-3">
    <ul
      class="border-outline bg-navy mx-auto flex max-w-md justify-around rounded-3xl border-2 px-2 py-3"
    >
      <li v-for="link in links" :key="link.to">
        <NuxtLink
          :to="link.to"
          :aria-label="
            link.to === '/friends' && hasFriendUpdates ? `${link.label}, new updates` : link.label
          "
          :aria-current="isActive(link.to) ? 'page' : undefined"
          class="relative grid size-11 place-items-center rounded-full border-2 transition-transform hover:-translate-y-0.5"
          :class="
            isActive(link.to)
              ? 'border-ink bg-sun text-ink'
              : 'bg-navy-light text-cream border-transparent'
          "
        >
          <UIcon :name="link.icon" class="size-6" />
          <span
            v-if="link.to === '/friends' && hasFriendUpdates"
            data-testid="friends-notification"
            class="border-navy absolute -top-0.5 -left-0.5 size-3.5 rounded-full border-2 bg-red-500"
          />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
