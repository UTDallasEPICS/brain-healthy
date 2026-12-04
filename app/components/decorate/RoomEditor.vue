<script setup lang="ts">
  interface EditorItem {
    id: string
    name: string
    assetKey: string
    category: string
    positionX: number | null
    positionY: number | null
    rotation: number | null
  }

  const props = defineProps<{
    decorations: EditorItem[]
    selectedId: string | null
    targetKind: SlotKind | null
    highlightSlotId?: string
    avatar?: AvatarLook | null
    avatarPosition?: Point | null
  }>()

  const emit = defineEmits<{
    select: [id: string]
    place: [id: string, slotId: string]
    slotClick: [slotId: string]
  }>()

  const roomEl = ref<HTMLElement | null>(null)
  const drag = ref<{ id: string; kind: SlotKind; startX: number; startY: number; moved: boolean }>()
  const dragSlot = ref<RoomSlot>()

  // The floor slot the avatar stands on. Decorations can't be placed there.
  const currentAvatarSlot = computed(() =>
    avatarSlot(props.avatarPosition, decorationSlotIds(props.decorations))
  )

  /** Slots already in use, leaving out the item (or AVATAR_ID) being moved. */
  function takenSlotIds(exceptId?: string) {
    const taken = decorationSlotIds(props.decorations.filter((item) => item.id !== exceptId))
    const avatarSlotId = currentAvatarSlot.value?.id
    if (avatarSlotId && exceptId !== AVATAR_ID) taken.push(avatarSlotId)
    return taken
  }

  function pointToRoom(clientX: number, clientY: number): Point | null {
    const box = roomEl.value?.getBoundingClientRect()
    if (!box) return null
    const x = ((clientX - box.left) / box.width) * 100
    const y = ((clientY - box.top) / box.height) * 100
    return x >= 0 && x <= 100 && y >= 0 && y <= 100 ? { x, y } : null
  }

  function slotForPoint(clientX: number, clientY: number, kind: SlotKind, exceptId?: string) {
    const point = pointToRoom(clientX, clientY)
    return point ? nearestOpenSlot(point, kind, takenSlotIds(exceptId)) : undefined
  }

  defineExpose({ slotForPoint })

  function onItemPointerDown(id: string, kind: SlotKind, event: PointerEvent) {
    drag.value = {
      id,
      kind,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function onItemPointerMove(event: PointerEvent) {
    const current = drag.value
    if (!current) return
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY)
    if (!current.moved && distance < 6) return
    current.moved = true
    dragSlot.value = slotForPoint(event.clientX, event.clientY, current.kind, current.id)
  }

  function onItemPointerUp() {
    const current = drag.value
    const slot = dragSlot.value
    drag.value = undefined
    dragSlot.value = undefined
    if (!current) return
    if (!current.moved) emit('select', current.id)
    else if (slot) emit('place', current.id, slot.id)
  }

  const shownDecorations = computed(() =>
    props.decorations.map((item) =>
      drag.value?.moved && drag.value.id === item.id && dragSlot.value
        ? { ...item, positionX: dragSlot.value.x, positionY: dragSlot.value.y }
        : item
    )
  )

  // Where to draw the avatar: the slot it's being dragged to, else where it stands.
  const shownAvatarPosition = computed<Point>(() =>
    drag.value?.moved && drag.value.id === AVATAR_ID && dragSlot.value
      ? dragSlot.value
      : (currentAvatarSlot.value ?? AVATAR_HOME_POINT)
  )

  const markerKind = computed(() => (drag.value?.moved ? drag.value.kind : props.targetKind))

  const openSlots = computed(() => {
    if (!markerKind.value) return []
    const taken = takenSlotIds(drag.value?.id)
    return ROOM_SLOTS.filter((slot) => slot.kind === markerKind.value && !taken.includes(slot.id))
  })

  function markerShape(slot: RoomSlot) {
    if (slot.kind === 'floor')
      return 'h-[12.2%] w-[24.3%] [clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]'
    return slot.id.startsWith('WL')
      ? 'h-[19%] w-[9.7%] -skew-y-[30deg] rounded-sm'
      : 'h-[19%] w-[9.7%] skew-y-[30deg] rounded-sm'
  }
</script>

<template>
  <div ref="roomEl" class="relative select-none">
    <HomeRoomView :decorations="shownDecorations" :avatar-position="shownAvatarPosition">
      <template v-if="avatar" #avatar>
        <button
          type="button"
          :aria-label="`Select ${avatar.name}`"
          :aria-pressed="selectedId === AVATAR_ID"
          class="block w-full cursor-grab touch-none rounded-xl"
          :class="selectedId === AVATAR_ID ? 'ring-grape ring-4' : ''"
          @pointerdown="onItemPointerDown(AVATAR_ID, 'floor', $event)"
          @pointermove="onItemPointerMove"
          @pointerup="onItemPointerUp"
          @pointercancel="onItemPointerUp"
        >
          <AvatarCharacter
            :color="avatar.color"
            :face="avatar.face"
            :accessory="avatar.accessory"
            :label="avatar.name"
          />
        </button>
      </template>
      <button
        v-for="slot in openSlots"
        :key="slot.id"
        type="button"
        :aria-label="`Slot ${slot.id}`"
        class="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
        :class="[
          markerShape(slot),
          slot.id === dragSlot?.id || slot.id === highlightSlotId
            ? 'bg-blush/90'
            : 'bg-white/45 hover:bg-white/70',
        ]"
        :style="{ left: `${slot.x}%`, top: `${slot.y}%` }"
        @click="emit('slotClick', slot.id)"
      />
      <button
        v-for="item in decorations"
        :key="item.id"
        type="button"
        :aria-label="`Select ${item.name}`"
        :aria-pressed="selectedId === item.id"
        class="absolute aspect-square w-[15%] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-xl"
        :class="selectedId === item.id ? 'ring-grape ring-4' : ''"
        :style="{ left: `${item.positionX ?? 50}%`, top: `${item.positionY ?? 50}%` }"
        @pointerdown="onItemPointerDown(item.id, slotKindFor(item.category), $event)"
        @pointermove="onItemPointerMove"
        @pointerup="onItemPointerUp"
        @pointercancel="onItemPointerUp"
      />
    </HomeRoomView>
  </div>
</template>
