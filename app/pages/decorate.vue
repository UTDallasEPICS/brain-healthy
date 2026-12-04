<script setup lang="ts">
  type PlacedItem = {
    id: string
    name: string
    assetKey: string
    category: string
    positionX: number | null
    positionY: number | null
    rotation: number | null
  }

  type OwnedItem = {
    id: string
    name: string
    assetKey: string
    category: string
    equipped: boolean
  }

  type PlacementChange = {
    equipped: boolean
    positionX?: number
    positionY?: number
    rotation?: number
  }

  const { data: house, error: houseError } = await useFetch<{
    decorations: PlacedItem[]
    avatarPosition: Point | null
  }>('/api/house', { key: HOUSE_KEY })
  const { data: avatar } = await useFetch<AvatarLook>('/api/avatar', { key: AVATAR_KEY })
  const { data: inventory } = await useFetch<OwnedItem[]>('/api/decorations/inventory', {
    key: INVENTORY_KEY,
  })

  const placed = ref<PlacedItem[]>([])
  const avatarPosition = ref<Point | null>(null)
  watch(
    house,
    (value) => {
      placed.value = value?.decorations.map((item) => ({ ...item })) ?? []
      avatarPosition.value = value?.avatarPosition ? { ...value.avatarPosition } : null
    },
    { immediate: true }
  )

  const trayItems = computed(() =>
    (inventory.value ?? []).filter((owned) => !placed.value.some((item) => item.id === owned.id))
  )

  const selectedId = ref<string | null>(null)
  const traySelectedId = ref<string | null>(null)
  const moving = ref(false)
  const errorMessage = ref('')
  const pendingSaves = new Set<Promise<unknown>>()

  const selectedItem = computed(() => placed.value.find((item) => item.id === selectedId.value))
  // The avatar is selected, moved and dragged like a floor item, under AVATAR_ID.
  const avatarSelected = computed(() => selectedId.value === AVATAR_ID && Boolean(avatar.value))
  const traySelectedItem = computed(() =>
    trayItems.value.find((item) => item.id === traySelectedId.value)
  )

  const targetKind = computed<SlotKind | null>(() => {
    if (moving.value && avatarSelected.value) return 'floor'
    if (moving.value && selectedItem.value) return slotKindFor(selectedItem.value.category)
    if (traySelectedItem.value) return slotKindFor(traySelectedItem.value.category)
    if (trayDrag.value?.moved) return slotKindFor(trayDrag.value.item.category)
    return null
  })

  const hint = computed(() => {
    const avatarName = avatar.value?.name ?? 'your avatar'
    if (moving.value && avatarSelected.value)
      return `Tap a highlighted spot to move ${avatarName}.`
    if (avatarSelected.value) return `${avatarName} selected.`
    if (moving.value && selectedItem.value)
      return `Tap a highlighted spot to move the ${selectedItem.value.name}.`
    if (traySelectedItem.value)
      return `Tap a highlighted spot to place the ${traySelectedItem.value.name}.`
    if (selectedItem.value) return `${selectedItem.value.name} selected.`
    return 'Tap an item to select it, or drag it to a new spot.'
  })

  async function track(request: Promise<unknown>, undo: () => void) {
    errorMessage.value = ''
    pendingSaves.add(request)
    try {
      await request
    } catch {
      undo()
      errorMessage.value = 'That change could not be saved, so it was undone. Please try again.'
    } finally {
      pendingSaves.delete(request)
    }
  }

  // Each request goes into a const before track(): passed straight in, $fetch's
  // typed routes are inferred against Promise<unknown> and vue-tsc gives up
  // with "Excessive stack depth".
  function save(id: string, change: PlacementChange, undo: () => void) {
    const request = $fetch(`/api/house/decorations/${id}`, { method: 'PATCH', body: change })
    return track(request, undo)
  }

  function moveAvatarTo(slotId: string) {
    const slot = ROOM_SLOTS.find((entry) => entry.id === slotId && entry.kind === 'floor')
    if (!slot) return
    const before = avatarPosition.value
    avatarPosition.value = { x: slot.x, y: slot.y }
    moving.value = false
    const request = $fetch('/api/house/avatar', {
      method: 'PATCH',
      body: { positionX: slot.x, positionY: slot.y },
    })
    track(request, () => (avatarPosition.value = before))
  }

  function moveTo(id: string, slotId: string) {
    if (id === AVATAR_ID) return moveAvatarTo(slotId)
    const item = placed.value.find((entry) => entry.id === id)
    const slot = ROOM_SLOTS.find((entry) => entry.id === slotId)
    if (!item || !slot) return
    const before = { positionX: item.positionX, positionY: item.positionY }
    item.positionX = slot.x
    item.positionY = slot.y
    moving.value = false
    save(
      id,
      { equipped: true, positionX: slot.x, positionY: slot.y, rotation: item.rotation ?? 0 },
      () => Object.assign(item, before)
    )
  }

  function placeFromTray(id: string, slotId: string) {
    const owned = inventory.value?.find((entry) => entry.id === id)
    const slot = ROOM_SLOTS.find((entry) => entry.id === slotId)
    if (!owned || !slot) return
    placed.value.push({ ...owned, positionX: slot.x, positionY: slot.y, rotation: 0 })
    traySelectedId.value = null
    selectedId.value = id
    save(id, { equipped: true, positionX: slot.x, positionY: slot.y, rotation: 0 }, () => {
      placed.value = placed.value.filter((entry) => entry.id !== id)
      selectedId.value = null
    })
  }

  function rotateSelected() {
    const item = selectedItem.value
    if (!item) return
    const before = item.rotation
    item.rotation = nextRotation(item.rotation)
    save(
      item.id,
      {
        equipped: true,
        positionX: item.positionX ?? undefined,
        positionY: item.positionY ?? undefined,
        rotation: item.rotation,
      },
      () => (item.rotation = before)
    )
  }

  function putAwaySelected() {
    const item = selectedItem.value
    if (!item) return
    const index = placed.value.indexOf(item)
    placed.value.splice(index, 1)
    selectedId.value = null
    moving.value = false
    save(item.id, { equipped: false }, () => placed.value.splice(index, 0, item))
  }

  function toggleMove() {
    if (selectedItem.value || avatarSelected.value) moving.value = !moving.value
  }

  async function done() {
    await Promise.allSettled([...pendingSaves])
    await refreshNuxtData([HOUSE_KEY, INVENTORY_KEY, AVATAR_KEY])
    await navigateTo('/')
  }

  function selectRoomItem(id: string) {
    selectedId.value = selectedId.value === id ? null : id
    traySelectedId.value = null
    moving.value = false
  }

  function selectTrayItem(item: { id: string }) {
    traySelectedId.value = traySelectedId.value === item.id ? null : item.id
    selectedId.value = null
    moving.value = false
  }

  function onSlotClick(slotId: string) {
    if (moving.value && avatarSelected.value) moveAvatarTo(slotId)
    else if (moving.value && selectedItem.value) moveTo(selectedItem.value.id, slotId)
    else if (traySelectedItem.value) placeFromTray(traySelectedItem.value.id, slotId)
  }

  const editor = ref<{
    slotForPoint: (x: number, y: number, kind: SlotKind) => RoomSlot | undefined
  } | null>(null)
  const trayDrag = ref<{
    item: OwnedItem
    startX: number
    startY: number
    x: number
    y: number
    moved: boolean
    slot?: RoomSlot
  } | null>(null)

  function onTrayDragStart(item: { id: string }, event: PointerEvent) {
    const owned = trayItems.value.find((entry) => entry.id === item.id)
    if (!owned) return
    trayDrag.value = {
      item: owned,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    }
    window.addEventListener('pointermove', onTrayPointerMove)
    window.addEventListener('pointerup', onTrayPointerUp)
    window.addEventListener('pointercancel', onTrayPointerUp)
  }

  function onTrayPointerMove(event: PointerEvent) {
    const current = trayDrag.value
    if (!current) return
    current.x = event.clientX
    current.y = event.clientY
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY)
    if (!current.moved && distance < 6) return
    current.moved = true
    current.slot = editor.value?.slotForPoint(
      event.clientX,
      event.clientY,
      slotKindFor(current.item.category)
    )
  }

  function onTrayPointerUp() {
    window.removeEventListener('pointermove', onTrayPointerMove)
    window.removeEventListener('pointerup', onTrayPointerUp)
    window.removeEventListener('pointercancel', onTrayPointerUp)
    const current = trayDrag.value
    trayDrag.value = null
    if (current?.moved && current.slot) placeFromTray(current.item.id, current.slot.id)
  }

  onBeforeUnmount(onTrayPointerUp)
</script>

<template>
  <div>
    <div class="bg-sky-light dark:bg-navy fixed inset-0 -z-10" aria-hidden="true" />

    <div class="mx-auto max-w-md space-y-4 px-4 pb-6">
      <p
        v-if="errorMessage || houseError"
        role="alert"
        class="border-outline bg-blush text-ink rounded-xl border-2 p-3 text-sm"
      >
        {{ errorMessage || 'Your room could not load. Please refresh and try again.' }}
      </p>

      <p class="text-fg text-center text-sm" aria-live="polite">{{ hint }}</p>

      <DecorateRoomEditor
        ref="editor"
        :decorations="placed"
        :selected-id="selectedId"
        :target-kind="targetKind"
        :highlight-slot-id="trayDrag?.slot?.id"
        :avatar="avatar"
        :avatar-position="avatarPosition"
        @select="selectRoomItem"
        @place="moveTo"
        @slot-click="onSlotClick"
      />

      <DecorateToolbar
        :has-selection="Boolean(selectedItem) || avatarSelected"
        :move-only="avatarSelected"
        :moving="moving"
        @rotate="rotateSelected"
        @move="toggleMove"
        @put-away="putAwaySelected"
        @done="done"
      />

      <DecorateItemTray
        :items="trayItems"
        :selected-id="traySelectedId"
        @select="selectTrayItem"
        @drag-start="onTrayDragStart"
      />
    </div>

    <img
      v-if="trayDrag?.moved"
      :src="`/${trayDrag.item.assetKey}.svg`"
      alt=""
      class="pointer-events-none fixed z-50 w-14 -translate-x-1/2 -translate-y-1/2 opacity-80"
      :style="{ left: `${trayDrag.x}px`, top: `${trayDrag.y}px` }"
    />
  </div>
</template>
