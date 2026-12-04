export type SlotKind = 'floor' | 'wall'

export interface RoomSlot {
  id: string
  kind: SlotKind
  x: number
  y: number
}

export interface Point {
  x: number
  y: number
}

const ROOM_BOX = { left: 49.47, top: 157.25, width: 286.06, height: 330.5 }
const TILE = { x: 34.7575, y: 20.15625 }

function toPercent(figmaX: number, figmaY: number): Point {
  return {
    x: Math.round(((figmaX - ROOM_BOX.left) / ROOM_BOX.width) * 1000) / 10,
    y: Math.round(((figmaY - ROOM_BOX.top) / ROOM_BOX.height) * 1000) / 10,
  }
}

function floorSlots(): RoomSlot[] {
  const slots: RoomSlot[] = []
  for (let row = 1; row <= 4; row++) {
    for (let col = 1; col <= 4; col++) {
      const center = toPercent(192.5 + (col - row) * TILE.x, 322.5 + (row + col - 1) * TILE.y)
      slots.push({ id: `F${row}${col}`, kind: 'floor', ...center })
    }
  }
  return slots
}

function wallSlots(): RoomSlot[] {
  const slots: RoomSlot[] = []
  for (let n = 1; n <= 3; n++) {
    const left = toPercent(88.23 + (n - 1) * TILE.x, 289.5 - (n - 1) * TILE.y)
    const right = toPercent(227.26 + (n - 1) * TILE.x, 249.08 + (n - 1) * TILE.y)
    slots.push({ id: `WL${n}`, kind: 'wall', ...left })
    slots.push({ id: `WR${n}`, kind: 'wall', ...right })
  }
  return slots
}

export const ROOM_SLOTS: RoomSlot[] = [...floorSlots(), ...wallSlots()]

export const WALL_CATEGORIES = ['wall']

export function slotKindFor(category: string | null | undefined): SlotKind {
  return category && WALL_CATEGORIES.includes(category) ? 'wall' : 'floor'
}

function distance(a: Point, b: Point) {
  return Math.hypot((a.x - b.x) * ROOM_BOX.width, (a.y - b.y) * ROOM_BOX.height)
}

export function slotAt(x: number | null, y: number | null): RoomSlot | undefined {
  if (x == null || y == null) return undefined
  return ROOM_SLOTS.find((slot) => Math.abs(slot.x - x) < 1 && Math.abs(slot.y - y) < 1)
}

export function nearestOpenSlot(
  point: Point,
  kind: SlotKind,
  takenSlotIds: string[]
): RoomSlot | undefined {
  return ROOM_SLOTS.filter((slot) => slot.kind === kind && !takenSlotIds.includes(slot.id)).sort(
    (a, b) => distance(a, point) - distance(b, point)
  )[0]
}

export function nextRotation(rotation: number | null) {
  return ((rotation ?? 0) + 90) % 360
}

export function decorationTransform(rotation: number | null) {
  const turn = (((rotation ?? 0) % 360) + 360) % 360
  if (turn % 90 !== 0) return `translate(-50%, -50%) rotate(${turn}deg)`
  return turn === 90 || turn === 270 ? 'translate(-50%, -50%) scaleX(-1)' : 'translate(-50%, -50%)'
}

/** Stands in for the avatar wherever the room editor tracks item ids. */
export const AVATAR_ID = 'avatar'

/** Where the avatar stood before it could be moved: the middle of the floor. */
export const AVATAR_HOME_POINT: Point = { x: 50, y: 74 }

/**
 * The floor slot the avatar stands on. That is its saved spot while that spot
 * is a free floor slot; otherwise (never moved, or a decoration got there
 * first) the open floor slot nearest its saved spot or the middle of the room.
 * Undefined only when every floor slot is taken.
 */
export function avatarSlot(
  position: Point | null | undefined,
  takenSlotIds: string[]
): RoomSlot | undefined {
  const saved = position ? slotAt(position.x, position.y) : undefined
  if (saved?.kind === 'floor' && !takenSlotIds.includes(saved.id)) return saved
  return nearestOpenSlot(position ?? AVATAR_HOME_POINT, 'floor', takenSlotIds)
}

/** Slot ids taken by placed decorations. */
export function decorationSlotIds(items: { positionX: number | null; positionY: number | null }[]) {
  return items
    .map((item) => slotAt(item.positionX, item.positionY)?.id)
    .filter((id): id is string => Boolean(id))
}
