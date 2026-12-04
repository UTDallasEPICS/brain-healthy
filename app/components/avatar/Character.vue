<script setup lang="ts">
  // Placeholder character drawn in SVG until the design team's art arrives.
  // Each layer (body colour, face, accessory) matches one catalog option in
  // shared/utils/avatarOptions.ts, so real art can replace a layer at a time.
  const props = withDefaults(
    defineProps<{ color?: string; face?: string; accessory?: string; label?: string }>(),
    { color: 'sun', face: 'happy', accessory: 'none', label: 'Avatar' }
  )

  const fill = computed(() => avatarColor(props.color))
</script>

<template>
  <svg viewBox="0 0 120 130" role="img" :aria-label="label" class="h-auto w-full">
    <!-- shadow -->
    <ellipse cx="60" cy="122" rx="34" ry="6" fill="rgb(30 42 90 / 0.2)" />
    <!-- feet -->
    <ellipse cx="44" cy="114" rx="11" ry="7" :fill="fill" stroke="#2b2d42" stroke-width="3" />
    <ellipse cx="76" cy="114" rx="11" ry="7" :fill="fill" stroke="#2b2d42" stroke-width="3" />
    <!-- body -->
    <path
      d="M60 22c27 0 44 22 44 50s-17 44-44 44-44-16-44-44 17-50 44-50z"
      :fill="fill"
      stroke="#2b2d42"
      stroke-width="3"
    />
    <!-- belly -->
    <ellipse cx="60" cy="92" rx="22" ry="16" fill="#fff8ea" opacity="0.7" />
    <!-- cheeks -->
    <ellipse cx="36" cy="72" rx="6" ry="4" fill="#f4b6c2" />
    <ellipse cx="84" cy="72" rx="6" ry="4" fill="#f4b6c2" />

    <!-- faces -->
    <g stroke="#2b2d42" stroke-width="3" stroke-linecap="round" fill="none">
      <template v-if="face === 'happy'">
        <circle cx="46" cy="60" r="3.5" fill="#2b2d42" stroke="none" />
        <circle cx="74" cy="60" r="3.5" fill="#2b2d42" stroke="none" />
        <path d="M50 72q10 9 20 0" />
      </template>
      <template v-else-if="face === 'calm'">
        <path d="M41 60q5 4 10 0" />
        <path d="M69 60q5 4 10 0" />
        <path d="M53 73q7 4 14 0" />
      </template>
      <template v-else-if="face === 'excited'">
        <path d="M41 62l5-6 5 6" />
        <path d="M69 62l5-6 5 6" />
        <path d="M49 70q11 0 22 0q-2 11-11 11t-11-11z" fill="#2b2d42" />
      </template>
      <template v-else>
        <path d="M41 61h10" />
        <path d="M69 61h10" />
        <circle cx="60" cy="74" r="3" />
        <text x="88" y="44" font-size="12" font-weight="bold" fill="#2b2d42" stroke="none">z</text>
      </template>
    </g>

    <!-- accessories -->
    <g stroke="#2b2d42" stroke-width="3" stroke-linejoin="round">
      <template v-if="accessory === 'bow'">
        <path d="M60 24l-16-10v20z" fill="#f4b6c2" />
        <path d="M60 24l16-10v20z" fill="#f4b6c2" />
        <circle cx="60" cy="24" r="5" fill="#f4b6c2" />
      </template>
      <template v-else-if="accessory === 'cap'">
        <path d="M28 38q32-34 64 0z" fill="#7fa7d6" />
        <path d="M88 38q14 0 20 6h-22z" fill="#7fa7d6" />
      </template>
      <template v-else-if="accessory === 'flower'">
        <g fill="#f0c14b">
          <circle cx="82" cy="20" r="6" />
          <circle cx="94" cy="24" r="6" />
          <circle cx="94" cy="36" r="6" />
          <circle cx="82" cy="38" r="6" />
          <circle cx="76" cy="28" r="6" />
        </g>
        <circle cx="86" cy="29" r="5" fill="#fff8ea" />
      </template>
      <template v-else-if="accessory === 'glasses'">
        <circle cx="46" cy="60" r="10" fill="rgb(255 255 255 / 0.35)" />
        <circle cx="74" cy="60" r="10" fill="rgb(255 255 255 / 0.35)" />
        <path d="M56 60h8" fill="none" />
      </template>
    </g>
  </svg>
</template>
