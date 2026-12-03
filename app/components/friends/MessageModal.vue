<script setup lang="ts">
  // Pick-a-message popup for one friend: the conversation so far, then the
  // pre-selected messages (shared/utils/friendMessages.ts) as buttons to send.
  interface Message {
    id: string
    fromMe: boolean
    templateId: string
    text: string | null
    sentAt: string
  }

  const open = defineModel<boolean>('open', { default: false })
  const props = defineProps<{ friend: { userId: string; username: string } | null }>()

  const messages = ref<Message[]>([])
  const loading = ref(false)
  const sending = ref<string | null>(null)
  const error = ref('')
  const historyBox = useTemplateRef<HTMLElement>('historyBox')

  function errorText(cause: unknown) {
    const failure = cause as { data?: { statusMessage?: string }; message?: string }
    return failure?.data?.statusMessage ?? failure?.message ?? 'Something went wrong. Try again.'
  }

  async function scrollToLatest() {
    await nextTick()
    historyBox.value?.scrollTo({ top: historyBox.value.scrollHeight })
  }

  async function load() {
    if (!props.friend) return
    loading.value = true
    error.value = ''
    messages.value = []
    try {
      messages.value = await $fetch<Message[]>(`/api/friends/messages/${props.friend.userId}`)
      await scrollToLatest()
    } catch (cause) {
      error.value = errorText(cause)
    } finally {
      loading.value = false
    }
  }

  async function send(templateId: string) {
    if (!props.friend) return
    sending.value = templateId
    error.value = ''
    try {
      const sent = await $fetch<Message>('/api/friends/messages', {
        method: 'POST',
        body: { friendId: props.friend.userId, templateId },
      })
      messages.value.push(sent)
      await scrollToLatest()
    } catch (cause) {
      error.value = errorText(cause)
    } finally {
      sending.value = null
    }
  }

  watch(open, (isOpen) => {
    if (isOpen) load()
  })
</script>

<template>
  <BaseModal v-model:open="open" :title="`Message ${friend?.username ?? ''}`" color="navy">
    <div class="space-y-4 text-left">
      <div
        ref="historyBox"
        class="bg-surface-alt border-outline max-h-64 space-y-2 overflow-y-auto rounded-xl border-2 p-3"
        aria-live="polite"
      >
        <p v-if="loading" class="text-center text-sm opacity-75">Loading messages…</p>
        <p v-else-if="!messages.length" class="text-center text-sm opacity-75">
          No messages yet. Say hi!
        </p>
        <div
          v-for="message in messages"
          :key="message.id"
          :class="['flex', message.fromMe ? 'justify-end' : 'justify-start']"
        >
          <p
            :class="[
              'border-outline max-w-[80%] rounded-2xl border-2 px-3 py-1.5 text-sm',
              message.fromMe ? 'bg-sky text-ink rounded-br-sm' : 'bg-surface rounded-bl-sm',
            ]"
          >
            <span class="sr-only">{{ message.fromMe ? 'You' : friend?.username }}:</span>
            {{ message.text ?? 'This message is no longer available.' }}
          </p>
        </div>
      </div>

      <p v-if="error" role="alert" :class="['rounded-xl border-2 px-3 py-1.5 text-sm', TONES.pink]">
        {{ error }}
      </p>

      <div>
        <p class="mb-2 text-sm font-bold">Send a message</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="template in FRIEND_MESSAGE_TEMPLATES"
            :key="template.id"
            type="button"
            class="border-outline bg-surface hover:bg-sun-light hover:text-ink cursor-pointer rounded-full border-2 px-3 py-1 text-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="sending !== null || loading"
            @click="send(template.id)"
          >
            {{ template.text }}
          </button>
        </div>
      </div>
    </div>
  </BaseModal>
</template>
