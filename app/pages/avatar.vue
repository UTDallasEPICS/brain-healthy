<script setup lang="ts">
  // The Avatar tab: name the character and pick its colour, face and
  // accessory. Options are free placeholders until the design team's art and
  // shop items arrive (see shared/utils/avatarOptions.ts).
  const {
    data: saved,
    error,
    refresh,
  } = await useFetch<AvatarLook>('/api/avatar', {
    key: AVATAR_KEY,
  })

  const draft = reactive<AvatarLook>({ ...DEFAULT_AVATAR })
  watch(
    saved,
    (look) => {
      if (look) Object.assign(draft, look)
    },
    { immediate: true }
  )

  const changed = computed(
    () =>
      !!saved.value &&
      (['name', 'color', 'face', 'accessory'] as const).some(
        (field) => draft[field] !== saved.value![field]
      )
  )

  const nameTooLong = computed(() => draft.name.trim().length > AVATAR_NAME_MAX_LENGTH)

  const saving = ref(false)
  const notice = ref<{ text: string; error: boolean } | null>(null)

  const pickers = [
    { field: 'face', title: 'Face', options: AVATAR_FACES },
    { field: 'accessory', title: 'Accessory', options: AVATAR_ACCESSORIES },
  ] as const

  function errorText(cause: unknown) {
    const failure = cause as { data?: { statusMessage?: string }; message?: string }
    return failure?.data?.statusMessage ?? failure?.message ?? 'Something went wrong. Try again.'
  }

  async function save() {
    saving.value = true
    notice.value = null
    try {
      await $fetch('/api/avatar', { method: 'PUT', body: { ...draft } })
      await refresh()
      notice.value = { text: `${draft.name} is looking great!`, error: false }
    } catch (cause) {
      notice.value = { text: errorText(cause), error: true }
    } finally {
      saving.value = false
    }
  }

  function reset() {
    if (saved.value) Object.assign(draft, saved.value)
    notice.value = null
  }
</script>

<template>
  <div class="text-fg mx-auto max-w-3xl space-y-5 px-4 pt-2 pb-10">
    <p v-if="error" class="border-outline bg-blush text-ink rounded-xl border-2 p-3 text-sm">
      Your avatar could not load. Please refresh and try again.
    </p>

    <div class="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <BaseCard color="cream" class="flex flex-col items-center gap-3 text-center">
        <div class="w-40 sm:w-48">
          <AvatarCharacter
            :color="draft.color"
            :face="draft.face"
            :accessory="draft.accessory"
            :label="`${draft.name || 'Your avatar'} preview`"
          />
        </div>
        <p class="text-xl font-bold break-all">{{ draft.name || 'Your avatar' }}</p>
        <p class="text-sm opacity-75">Make your little character feel like you.</p>
      </BaseCard>

      <BaseCard class="space-y-5">
        <FormInput v-model="draft.name" label="Name" placeholder="Name your avatar" />
        <p v-if="nameTooLong" class="-mt-3 text-sm font-bold" role="alert">
          Names can be up to {{ AVATAR_NAME_MAX_LENGTH }} characters.
        </p>

        <fieldset class="space-y-2">
          <legend class="mb-2 font-bold">Colour</legend>
          <div class="flex flex-wrap gap-3">
            <button
              v-for="option in AVATAR_COLORS"
              :key="option.id"
              type="button"
              :aria-label="option.label"
              :aria-pressed="draft.color === option.id"
              :title="option.label"
              :class="[
                'border-outline size-10 cursor-pointer rounded-full border-2 transition-transform hover:-translate-y-0.5',
                draft.color === option.id ? 'ring-outline ring-2 ring-offset-2' : '',
              ]"
              :style="{ backgroundColor: option.color }"
              @click="draft.color = option.id"
            />
          </div>
        </fieldset>

        <fieldset v-for="picker in pickers" :key="picker.field" class="space-y-2">
          <legend class="mb-2 font-bold">{{ picker.title }}</legend>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="option in picker.options"
              :key="option.id"
              type="button"
              :aria-pressed="draft[picker.field] === option.id"
              :class="[
                'border-outline cursor-pointer rounded-full border-2 px-4 py-1.5 text-sm font-bold transition-transform hover:-translate-y-0.5',
                draft[picker.field] === option.id ? 'bg-sun text-ink' : 'bg-surface text-fg',
              ]"
              @click="draft[picker.field] = option.id"
            >
              {{ option.label }}
            </button>
          </div>
        </fieldset>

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

        <div class="flex flex-wrap gap-2">
          <BaseButton
            label="Save avatar"
            icon="i-lucide-check"
            :loading="saving"
            :disabled="!changed || !draft.name.trim() || nameTooLong || saving"
            @click="save"
          />
          <BaseButton
            label="Undo changes"
            color="gray"
            :disabled="!changed || saving"
            @click="reset"
          />
        </div>
      </BaseCard>
    </div>

    <p class="text-center text-sm opacity-75">More outfits and accessories are coming soon.</p>
  </div>
</template>
