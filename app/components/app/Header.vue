<script setup lang="ts">
  import { authClient } from '../../utils/auth-client'

  const route = useRoute()
  const colorMode = useColorMode()
  const toast = useToast()

  const title = computed(() => {
    if (route.meta.title) return String(route.meta.title)
    const section = route.path.split('/')[1]
    return section ? section.charAt(0).toUpperCase() + section.slice(1) : 'Home'
  })

  // Loads the shared balance (see composables/useCoinBalance.ts). The header
  // stays mounted across pages, so re-read it on every navigation too.
  const { refresh: refreshBalance } = await useFetch<{ balance: number }>('/api/coins/balance', {
    key: COIN_BALANCE_KEY,
  })
  const { balance } = useCoinBalance()
  watch(
    () => route.fullPath,
    () => refreshBalance()
  )

  // The profile chip: your avatar, its name, and your coins. Clicking it opens
  // a menu with your user id (what friends search for), copy, and sign out.
  // AVATAR_KEY is shared with the Avatar page, so saving a new look or name
  // there updates the chip too.
  const { data: session } = await authClient.useSession(useFetch)
  const { data: avatar } = await useFetch<AvatarLook>('/api/avatar', { key: AVATAR_KEY })
  const userId = computed(() => session.value?.user.id ?? '')
  const look = computed(() => avatar.value ?? DEFAULT_AVATAR)

  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId.value)
      toast.add({ title: 'User ID copied', description: 'Share it so friends can add you.' })
    } catch {
      toast.add({ title: 'Could not copy', description: userId.value, color: 'warning' })
    }
  }

  // Light/dark is saved per account (Nuxt's color mode alone keeps one setting
  // for the whole browser), so another student signing in on this browser
  // keeps their own. Someone who never chose one follows the device setting.
  const themeKey = computed(() => (userId.value ? `color-mode:${userId.value}` : ''))
  onMounted(() => {
    watch(
      themeKey,
      (key) => {
        if (!key) return
        const saved = localStorage.getItem(key)
        colorMode.preference = saved === 'dark' || saved === 'light' ? saved : 'system'
      },
      { immediate: true }
    )
  })

  async function signOut() {
    // The sign-in page should not keep this student's theme.
    colorMode.preference = 'system'
    await authClient.signOut()
    // A full reload drops every cached piece of the old user's data.
    await navigateTo('/auth', { external: true })
  }

  const profileMenu = computed(() => [
    [
      { label: 'Your user ID', type: 'label' as const },
      { label: userId.value, type: 'label' as const, class: 'font-mono text-xs font-normal' },
    ],
    [
      { label: 'Copy user ID', icon: 'i-lucide-copy', onSelect: copyUserId },
      { label: 'Sign out', icon: 'i-lucide-log-out', color: 'error' as const, onSelect: signOut },
    ],
  ])

  // Shared look for the round header buttons (theme, shop) so they all get
  // the same pointer cursor and hover lift.
  const iconButton =
    'border-outline bg-surface text-fg grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border-2 transition-transform hover:-translate-y-0.5'
  function toggleTheme() {
    const next = colorMode.value === 'dark' ? 'light' : 'dark'
    colorMode.preference = next
    if (themeKey.value) localStorage.setItem(themeKey.value, next)
  }
</script>

<template>
  <header
    class="mx-auto flex w-full max-w-[1120px] items-center gap-1.5 px-3 pt-5 pb-3 sm:gap-2 sm:px-4"
  >
    <h1
      class="border-outline text-fg bg-surface-title min-w-0 truncate rounded-md border-2 px-3 py-1.5 text-center text-xl shadow-[2px_3px_0_var(--color-shadow)] sm:min-w-30 sm:px-4"
    >
      {{ title }}
    </h1>

    <div class="flex-1" />

    <button type="button" aria-label="Toggle Theme" :class="iconButton" @click="toggleTheme">
      <ClientOnly>
        <UIcon
          :name="colorMode.value === 'dark' ? 'i-lucide-moon' : 'i-lucide-sun'"
          class="size-5"
        />
        <template #fallback>
          <UIcon name="i-lucide-sun" class="size-5" />
        </template>
      </ClientOnly>
    </button>

    <NuxtLink to="/shop" aria-label="Shop" :class="iconButton">
      <UIcon name="i-lucide-store" class="size-6" />
    </NuxtLink>

    <UDropdownMenu :items="profileMenu" :content="{ align: 'end' }">
      <button
        type="button"
        aria-label="Profile menu"
        class="border-outline bg-surface text-fg flex min-w-0 cursor-pointer items-center gap-2 rounded-full border-2 py-1 pr-3 pl-1 transition-transform hover:-translate-y-0.5"
      >
        <span
          class="border-outline bg-surface-alt grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border-2 p-0.5"
        >
          <AvatarCharacter
            :color="look.color"
            :face="look.face"
            :accessory="look.accessory"
            :label="look.name"
          />
        </span>
        <span class="flex min-w-0 flex-col items-start leading-tight">
          <span class="max-w-[8rem] truncate text-xs opacity-75" data-testid="avatar-name">
            {{ look.name }}
          </span>
          <span class="flex items-center gap-1 font-bold whitespace-nowrap tabular-nums">
            <UIcon name="i-lucide-coins" class="text-sun size-4 shrink-0" />
            <span :aria-label="formatCoins(balance)" data-testid="coin-balance">
              {{ formatCoins(balance) }}
            </span>
          </span>
        </span>
      </button>
    </UDropdownMenu>
  </header>
</template>
