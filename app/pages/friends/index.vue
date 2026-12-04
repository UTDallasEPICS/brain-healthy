<script setup lang="ts">
  // The Friends tab: accepted friends, friend requests, and adding someone by id.
  interface Profile {
    userId: string
    username: string
    profileImage: string | null
  }
  interface FriendsList {
    friends: (Profile & { friendshipId: string; avatar: AvatarLook; unreadCount: number })[]
    incoming: (Profile & { requestId: string })[]
    outgoing: (Profile & { requestId: string })[]
  }

  const {
    data: list,
    pending,
    error,
    refresh,
  } = await useFetch<FriendsList>('/api/friends', {
    key: FRIENDS_KEY,
  })
  const { data: session } = await authClient.useSession(useFetch)

  const tabs = [
    { id: 'friends', label: 'My Friends' },
    { id: 'requests', label: 'Requests' },
    { id: 'add', label: 'Add' },
  ] as const
  type TabId = (typeof tabs)[number]['id']
  const activeTab = ref<TabId>('friends')

  const incomingCount = computed(() => list.value?.incoming.length ?? 0)
  const unreadCount = computed(
    () => list.value?.friends.reduce((total, friend) => total + friend.unreadCount, 0) ?? 0
  )
  const badges = computed<Partial<Record<TabId, { count: number; label: string }>>>(() => ({
    friends: { count: unreadCount.value, label: `${unreadCount.value} new messages` },
    requests: { count: incomingCount.value, label: `${incomingCount.value} new requests` },
  }))

  const responding = ref<string | null>(null)
  const notice = ref<{ text: string; error: boolean } | null>(null)

  const messageOpen = ref(false)
  const messageFriend = ref<Profile | null>(null)

  function openMessages(friend: Profile & { unreadCount: number }) {
    messageFriend.value = friend
    messageOpen.value = true
    // Opening the conversation marks it read on the server; clear the dot now.
    friend.unreadCount = 0
  }
  // Re-sync the list (and the nav's notification dot, which shares it) once the
  // conversation closes, in case the server's view differs.
  watch(messageOpen, (isOpen) => {
    if (!isOpen) refresh()
  })

  function errorText(cause: unknown) {
    const failure = cause as { data?: { statusMessage?: string }; message?: string }
    return failure?.data?.statusMessage ?? failure?.message ?? 'Something went wrong. Try again.'
  }

  async function respond(request: Profile & { requestId: string }, action: 'accept' | 'decline') {
    responding.value = request.requestId
    notice.value = null
    try {
      await $fetch('/api/friends/respond', {
        method: 'POST',
        body: { requestId: request.requestId, action },
      })
      notice.value = {
        text:
          action === 'accept'
            ? `You and ${request.username} are now friends!`
            : `Declined ${request.username}'s request.`,
        error: false,
      }
    } catch (cause) {
      notice.value = { text: errorText(cause), error: true }
    } finally {
      await refresh()
      responding.value = null
    }
  }
</script>

<template>
  <div class="text-fg mx-auto max-w-3xl space-y-5 px-4 pt-2 pb-10">
    <div class="flex flex-wrap gap-2" role="tablist" aria-label="Friends sections">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :class="[
          'border-outline relative cursor-pointer rounded-full border-2 px-4 py-1.5 font-bold transition-transform hover:-translate-y-0.5',
          activeTab === tab.id ? 'bg-sun text-ink' : 'bg-surface text-fg',
        ]"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
        <span
          v-if="badges[tab.id]?.count"
          class="border-outline bg-blush text-ink absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border-2 text-xs"
          :aria-label="badges[tab.id]!.label"
        >
          {{ badges[tab.id]!.count }}
        </span>
      </button>
    </div>

    <p
      v-if="notice"
      :role="notice.error ? 'alert' : 'status'"
      :class="[
        'rounded-2xl border-2 px-4 py-2 text-sm font-bold',
        TONES[notice.error ? 'pink' : 'green'],
      ]"
    >
      {{ notice.text }}
    </p>

    <p v-if="error && activeTab !== 'add'" class="text-sm">
      Friends could not load. Please refresh and try again.
    </p>
    <div v-else-if="pending && !list && activeTab !== 'add'" class="space-y-3">
      <div v-for="n in 3" :key="n" class="bg-surface-muted h-20 animate-pulse rounded-2xl" />
    </div>

    <!-- My Friends -->
    <section v-else-if="activeTab === 'friends'" aria-label="My friends" class="space-y-3">
      <BaseCard v-if="!list?.friends.length" color="cream" class="space-y-3 text-center">
        <p class="font-bold">You did not add any new friends yet!</p>
        <p class="text-sm opacity-75">Add a classmate by their user ID to get started.</p>
        <BaseButton label="Add a friend" icon="i-lucide-user-plus" @click="activeTab = 'add'" />
      </BaseCard>
      <ul v-else class="space-y-3">
        <li v-for="friend in list.friends" :key="friend.userId">
          <FriendsFriendCard
            :username="friend.username"
            :profile-image="friend.profileImage"
            :avatar="friend.avatar"
          >
            <span class="relative inline-flex">
              <BaseButton
                color="blue"
                icon="i-lucide-mail"
                :aria-label="
                  friend.unreadCount
                    ? `Message ${friend.avatar.name || friend.username}, ${friend.unreadCount} new`
                    : `Message ${friend.avatar.name || friend.username}`
                "
                @click="openMessages(friend)"
              />
              <span
                v-if="friend.unreadCount"
                data-testid="unread-dot"
                class="border-outline pointer-events-none absolute -top-1 -left-1 size-3.5 rounded-full border-2 bg-red-500"
              />
            </span>
            <BaseButton
              color="yellow"
              icon="i-lucide-house"
              :aria-label="`Visit ${friend.avatar.name || friend.username}'s house`"
              :to="`/friends/${friend.userId}/house`"
            />
          </FriendsFriendCard>
        </li>
      </ul>
    </section>

    <!-- Requests -->
    <section v-else-if="activeTab === 'requests'" aria-label="Friend requests" class="space-y-3">
      <p v-if="!list?.incoming.length && !list?.outgoing.length" class="text-sm opacity-75">
        You do not have any current requests!
      </p>
      <ul class="space-y-3">
        <li v-for="request in list?.incoming ?? []" :key="request.requestId">
          <FriendsFriendCard
            :username="request.username"
            :profile-image="request.profileImage"
            subtitle="Sent you a request"
          >
            <BaseButton
              icon="i-lucide-check"
              :aria-label="`Accept ${request.username}`"
              :loading="responding === request.requestId"
              :disabled="responding !== null"
              @click="respond(request, 'accept')"
            />
            <BaseButton
              color="gray"
              icon="i-lucide-x"
              :aria-label="`Decline ${request.username}`"
              :disabled="responding !== null"
              @click="respond(request, 'decline')"
            />
          </FriendsFriendCard>
        </li>
        <li v-for="request in list?.outgoing ?? []" :key="request.requestId">
          <FriendsFriendCard
            :username="request.username"
            :profile-image="request.profileImage"
            subtitle="Request sent"
          >
            <BaseBadge label="Pending…" color="yellow" />
          </FriendsFriendCard>
        </li>
      </ul>
    </section>

    <!-- Add -->
    <section v-if="activeTab === 'add'" aria-label="Add a friend">
      <FriendsFriendSearch :my-user-id="session?.user.id" @changed="refresh()" />
    </section>

    <FriendsMessageModal v-model:open="messageOpen" :friend="messageFriend" />
  </div>
</template>
