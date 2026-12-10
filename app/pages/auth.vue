<script setup lang="ts">
  // Sign up / log in. Both go through Better Auth's email + password endpoints
  // (server/utils/auth.ts); app/middleware/auth.global.ts sends signed-out
  // visitors here and signed-in ones away.
  import { z } from 'zod'
  import { authClient } from '../utils/auth-client'

  definePageMeta({ layout: false })

  type Mode = 'login' | 'signup'
  const tabs: { id: Mode; label: string }[] = [
    { id: 'login', label: 'Log in' },
    { id: 'signup', label: 'Sign up' },
  ]

  const toast = useToast()
  const mode = ref<Mode>('login')
  const isSignUp = computed(() => mode.value === 'signup')
  const showPassword = ref(false)
  // Set after sign-up, or after logging in unverified: shows the "check your
  // email" panel for this address instead of the form.
  const verifyEmail = ref<string | null>(null)
  const resending = ref(false)

  // Mirrors the server's rules (server/utils/auth.ts): UTD email only, and
  // Better Auth's default password length of 8–128.
  const email = z.string().email('Invalid email').refine(isUtdEmail, 'Use your @utdallas.edu email')
  const password = z
    .string()
    .min(8, 'Must be at least 8 characters')
    .max(128, 'Must be at most 128 characters')

  const schema = computed(() =>
    isSignUp.value
      ? z.object({ name: z.string().trim().min(1, 'Name is required'), email, password })
      : z.object({ email, password: z.string().min(1, 'Password is required') })
  )

  const state = reactive({ name: '', email: '', password: '' })

  function switchMode(next: Mode) {
    mode.value = next
    state.password = ''
    showPassword.value = false
  }

  async function handleSubmit() {
    if (isSignUp.value) {
      const { error } = await authClient.signUp.email({
        name: state.name.trim(),
        email: state.email,
        password: state.password,
        callbackURL: '/',
      })

      if (error) {
        toast.add({
          title: "Couldn't create your account",
          description: error.message,
          color: 'error',
        })
        return
      }
      verifyEmail.value = state.email
      switchMode('login')
      return
    }

    const { error } = await authClient.signIn.email({
      email: state.email,
      password: state.password,
      callbackURL: '/',
    })

    if (error?.status === 403) {
      // Better Auth has already sent a fresh link (sendOnSignIn).
      verifyEmail.value = state.email
    } else if (error?.status === 401) {
      toast.add({
        title: 'Wrong email or password',
        description: 'Check both and try again.',
        color: 'error',
      })
    } else if (error) {
      toast.add({ title: "Couldn't log in", description: error.message, color: 'error' })
    } else {
      await navigateTo('/', { external: true })
    }
  }

  async function resendVerification() {
    if (!verifyEmail.value) return
    resending.value = true
    const { error } = await authClient.sendVerificationEmail({
      email: verifyEmail.value,
      callbackURL: '/',
    })
    resending.value = false
    toast.add(
      error
        ? { title: "Couldn't send the email", description: error.message, color: 'error' }
        : { title: 'Email sent', description: `A new link is on its way to ${verifyEmail.value}.` }
    )
  }

  const fieldStyle = {
    base: 'border-outline text-fg bg-field rounded-xl border-2 ring-0 placeholder:text-fg/50',
    leadingIcon: 'text-fg',
  }
</script>

<template>
  <div class="bg-page text-fg flex min-h-dvh items-center justify-center px-4 py-10">
    <div class="w-full max-w-md space-y-6">
      <!-- Welcome -->
      <div class="flex flex-col items-center gap-2 text-center">
        <div class="w-24">
          <AvatarCharacter label="A friendly avatar waving hello" />
        </div>
        <h1 class="text-3xl font-bold">Belonging Blocks</h1>
        <p class="text-sm opacity-75">Small healthy habits. Big wins, together.</p>
      </div>

      <!-- Check your email -->
      <BaseCard v-if="verifyEmail" color="lavender" class="space-y-4 text-center">
        <UIcon name="i-lucide-mail-check" class="mx-auto size-10" />
        <h2 class="text-xl font-bold">Check your email</h2>
        <p class="text-sm">
          We sent a verification link to <strong class="break-all">{{ verifyEmail }}</strong>.
          Open it to finish setting up your account. It signs you in automatically.
        </p>
        <div class="flex flex-wrap justify-center gap-2">
          <BaseButton
            color="cream"
            icon="i-lucide-refresh-cw"
            label="Resend link"
            :loading="resending"
            @click="resendVerification"
          />
          <BaseButton label="Back to login" @click="verifyEmail = null" />
        </div>
      </BaseCard>

      <BaseCard v-else color="cream" class="space-y-5 shadow-[4px_5px_0_var(--color-shadow)]">
        <!-- Login / Sign up switch -->
        <div
          role="tablist"
          aria-label="Choose login or sign up"
          class="border-outline bg-field grid grid-cols-2 gap-1 rounded-full border-2 p-1"
        >
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="mode === tab.id"
            class="cursor-pointer rounded-full py-1.5 text-sm font-bold transition-colors"
            :class="mode === tab.id ? 'bg-sun text-ink' : 'hover:bg-surface-muted/60'"
            @click="switchMode(tab.id)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="space-y-1">
          <h2 class="text-xl font-bold">
            {{ isSignUp ? 'Create your account' : 'Welcome back!' }}
          </h2>
          <p class="text-sm opacity-75">
            {{
              isSignUp
                ? 'Use your UTD email. We will send you a link to verify it.'
                : 'Log in with your UTD email to keep your streak going.'
            }}
          </p>
        </div>

        <UForm :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
          <UFormField v-if="isSignUp" name="name" label="Name" :ui="{ label: 'font-bold' }">
            <UInput
              v-model="state.name"
              size="lg"
              class="w-full"
              placeholder="What should friends call you?"
              autocomplete="name"
              leading-icon="i-lucide-user"
              :ui="fieldStyle"
            />
          </UFormField>

          <UFormField name="email" label="UTD email" :ui="{ label: 'font-bold' }">
            <UInput
              v-model="state.email"
              type="email"
              size="lg"
              class="w-full"
              placeholder="netid@utdallas.edu"
              autocomplete="email"
              leading-icon="i-lucide-mail"
              :ui="fieldStyle"
            />
          </UFormField>

          <UFormField name="password" label="Password" :ui="{ label: 'font-bold' }">
            <UInput
              v-model="state.password"
              :type="showPassword ? 'text' : 'password'"
              size="lg"
              class="w-full"
              :placeholder="isSignUp ? 'At least 8 characters' : 'Your password'"
              :autocomplete="isSignUp ? 'new-password' : 'current-password'"
              leading-icon="i-lucide-lock"
              :ui="{ ...fieldStyle, trailing: 'pe-1' }"
            >
              <template #trailing>
                <UButton
                  color="neutral"
                  variant="link"
                  size="sm"
                  :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                />
              </template>
            </UInput>
          </UFormField>

          <BaseButton
            type="submit"
            loading-auto
            color="yellow"
            block
            class="justify-center py-2"
            :label="isSignUp ? 'Create account' : 'Log in'"
            :trailing-icon="isSignUp ? 'i-lucide-sparkles' : 'i-lucide-arrow-right'"
          />
        </UForm>

        <p class="text-center text-sm">
          {{ isSignUp ? 'Already have an account?' : 'New here?' }}
          <button
            type="button"
            class="cursor-pointer font-bold underline"
            @click="switchMode(isSignUp ? 'login' : 'signup')"
          >
            {{ isSignUp ? 'Log in' : 'Create an account' }}
          </button>
        </p>
      </BaseCard>
    </div>
  </div>
</template>
