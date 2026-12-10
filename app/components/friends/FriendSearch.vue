<script setup lang="ts">
  // The Add tab: up to 10 students you can add straight away
  // (GET /api/friends/suggestions), plus a lookup by exact user id
  // (GET /api/friends/search) for anyone else. Ids rather than names, because
  // names aren't unique.
  type Relationship = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none'
  interface SearchResult {
    userId: string
    username: string
    profileImage: string | null
    relationship: Relationship
    // Only for yourself and accepted friends (GET /api/friends/search).
    avatar?: AvatarLook
  }

  defineProps<{ myUserId?: string }>()
  const emit = defineEmits<{ changed: [] }>()

  const query = ref('')
  const result = ref<SearchResult | null>(null)
  const notFound = ref(false)
  const searching = ref(false)
  // The user id a request is being sent to, from the search result or the list.
  const addingId = ref<string | null>(null)
  const message = ref<{ text: string; error: boolean } | null>(null)
  const copied = ref(false)

  // The tab is mounted each time it is opened, so this list is always fresh.
  const {
    data: suggestions,
    pending: suggestionsPending,
    error: suggestionsError,
  } = useLazyFetch<SearchResult[]>('/api/friends/suggestions', { default: () => [] })

  const STATUS: Record<Exclude<Relationship, 'none'>, { label: string; color: Tone }> = {
    self: { label: "That's you!", color: 'gray' },
    friend: { label: 'Friends ✓', color: 'green' },
    outgoing: { label: 'Pending…', color: 'yellow' },
    incoming: { label: 'Check Requests', color: 'blue' },
  }

  function errorText(cause: unknown) {
    const failure = cause as { data?: { statusMessage?: string }; message?: string }
    return failure?.data?.statusMessage ?? failure?.message ?? 'Something went wrong. Try again.'
  }

  async function search() {
    const userId = query.value.trim()
    if (!userId) return
    searching.value = true
    result.value = null
    notFound.value = false
    message.value = null
    try {
      result.value = await $fetch<SearchResult>('/api/friends/search', { query: { userId } })
    } catch (cause) {
      const status = (cause as { statusCode?: number }).statusCode
      if (status === 404) notFound.value = true
      else message.value = { text: errorText(cause), error: true }
    } finally {
      searching.value = false
    }
  }

  async function add(target: Pick<SearchResult, 'userId' | 'username'>) {
    addingId.value = target.userId
    message.value = null
    try {
      await $fetch('/api/friends/request', {
        method: 'POST',
        body: { targetUserId: target.userId },
      })
      message.value = { text: `Friend request sent to ${target.username}!`, error: false }
      // Show "Pending…" wherever this student appears on the tab.
      if (result.value?.userId === target.userId) {
        result.value = { ...result.value, relationship: 'outgoing' }
      }
      suggestions.value = suggestions.value.map((s) =>
        s.userId === target.userId ? { ...s, relationship: 'outgoing' } : s
      )
      emit('changed')
    } catch (cause) {
      message.value = { text: errorText(cause), error: true }
    } finally {
      addingId.value = null
    }
  }

  async function copyMyId(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      copied.value = true
      setTimeout(() => (copied.value = false), 2000)
    } catch {
      // Clipboard blocked (e.g. insecure context): the id is still on screen to copy by hand.
    }
  }
</script>

<template>
  <div class="space-y-4">
    <BaseCard v-if="myUserId" color="lavender" class="space-y-2">
      <p class="text-sm font-bold">Your user ID — share it so friends can add you</p>
      <div class="flex items-center gap-2">
        <code
          class="bg-field border-outline min-w-0 flex-1 truncate rounded-xl border-2 px-3 py-1.5"
        >
          {{ myUserId }}
        </code>
        <BaseButton
          color="cream"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          :label="copied ? 'Copied' : 'Copy'"
          @click="copyMyId(myUserId)"
        />
      </div>
    </BaseCard>

    <form class="flex items-end gap-2" @submit.prevent="search">
      <div class="min-w-0 flex-1">
        <FormInput
          v-model="query"
          label="Find a friend"
          placeholder="Paste their user ID"
          icon="i-lucide-search"
        />
      </div>
      <BaseButton type="submit" label="Search" color="blue" :loading="searching" />
    </form>

    <p
      v-if="message"
      :role="message.error ? 'alert' : 'status'"
      :class="[
        'rounded-2xl border-2 px-4 py-2 text-sm font-bold',
        TONES[message.error ? 'pink' : 'green'],
      ]"
    >
      {{ message.text }}
    </p>

    <p v-if="notFound" class="text-sm opacity-75">
      No student found with that ID. Check it and try again.
    </p>

    <FriendsFriendCard
      v-if="result"
      :username="result.username"
      :profile-image="result.profileImage"
      :avatar="result.avatar"
    >
      <BaseButton
        v-if="result.relationship === 'none'"
        label="Add"
        icon="i-lucide-plus"
        :loading="addingId === result.userId"
        :disabled="addingId !== null"
        @click="add(result)"
      />
      <BaseBadge
        v-else
        :label="STATUS[result.relationship].label"
        :color="STATUS[result.relationship].color"
      />
    </FriendsFriendCard>

    <!-- People you can add -->
    <section aria-labelledby="suggestions-heading" class="space-y-3 pt-2">
      <div>
        <h3 id="suggestions-heading" class="text-lg font-bold">People you can add</h3>
        <p class="text-sm opacity-75">Students on Belonging Blocks you aren't friends with yet.</p>
      </div>

      <p v-if="suggestionsError" class="text-sm">
        Could not load suggestions. Please refresh and try again.
      </p>
      <div v-else-if="suggestionsPending && !suggestions.length" class="space-y-2">
        <div v-for="n in 3" :key="n" class="bg-surface-muted h-16 animate-pulse rounded-2xl" />
      </div>
      <p v-else-if="!suggestions.length" class="text-sm opacity-75">
        No one new to add right now...
      </p>
      <ul v-else class="space-y-2" data-testid="friend-suggestions">
        <li v-for="person in suggestions" :key="person.userId">
          <FriendsFriendCard :username="person.username" :profile-image="person.profileImage">
            <BaseButton
              v-if="person.relationship === 'none'"
              label="Add"
              icon="i-lucide-plus"
              :loading="addingId === person.userId"
              :disabled="addingId !== null"
              @click="add(person)"
            />
            <BaseBadge
              v-else
              :label="STATUS[person.relationship].label"
              :color="STATUS[person.relationship].color"
            />
          </FriendsFriendCard>
        </li>
      </ul>
    </section>
  </div>
</template>
