import { describe, expect, it } from 'vitest'
import {
  ROOM_SLOTS,
  decorationTransform,
  nearestOpenSlot,
  nextRotation,
  slotAt,
  slotKindFor,
} from '../app/utils/roomSlots'

describe('roomSlots', () => {
  it('has a 4 by 4 floor grid and three slots on each wall', () => {
    const ids = ROOM_SLOTS.map((slot) => slot.id)
    expect(ROOM_SLOTS.filter((slot) => slot.kind === 'floor')).toHaveLength(16)
    expect(ids).toContain('F11')
    expect(ids).toContain('F44')
    expect(
      ROOM_SLOTS.filter((slot) => slot.kind === 'wall')
        .map((slot) => slot.id)
        .sort()
    ).toEqual(['WL1', 'WL2', 'WL3', 'WR1', 'WR2', 'WR3'])
  })

  it('sends wall items to wall slots and everything else to the floor', () => {
    expect(slotKindFor('wall')).toBe('wall')
    expect(slotKindFor('plant')).toBe('floor')
    expect(slotKindFor(undefined)).toBe('floor')
  })

  it('snaps to the nearest open slot of the right kind', () => {
    const f11 = ROOM_SLOTS.find((slot) => slot.id === 'F11')!
    expect(nearestOpenSlot(f11, 'floor', [])?.id).toBe('F11')
    expect(nearestOpenSlot(f11, 'floor', ['F11'])?.id).not.toBe('F11')
    expect(nearestOpenSlot(f11, 'wall', [])?.kind).toBe('wall')
  })

  it('finds the slot for a saved position', () => {
    const wr2 = ROOM_SLOTS.find((slot) => slot.id === 'WR2')!
    expect(slotAt(wr2.x, wr2.y)?.id).toBe('WR2')
    expect(slotAt(1, 1)).toBeUndefined()
    expect(slotAt(null, 50)).toBeUndefined()
  })

  it('rotates in 90 degree steps', () => {
    expect(nextRotation(null)).toBe(90)
    expect(nextRotation(270)).toBe(0)
    expect(decorationTransform(90)).toContain('scaleX(-1)')
    expect(decorationTransform(0)).toBe('translate(-50%, -50%)')
  })
})
