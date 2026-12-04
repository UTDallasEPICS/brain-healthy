// The avatar customization catalog, shared by the API (validation) and the
// Avatar page (pickers). The final character art comes from the design team;
// until then each option is drawn as a placeholder by AvatarCharacter.vue.
// assetKey is the slot the real art will plug into, so swapping art in only
// means adding files, not changing saved avatars.

export interface AvatarOption {
  id: string
  label: string
  assetKey: string
}

export interface AvatarColorOption extends AvatarOption {
  color: string
}

export const AVATAR_COLORS: AvatarColorOption[] = [
  { id: 'sun', label: 'Sunny', assetKey: 'avatar/body-sun', color: '#f0c14b' },
  { id: 'sky', label: 'Sky', assetKey: 'avatar/body-sky', color: '#7fa7d6' },
  { id: 'leaf', label: 'Leaf', assetKey: 'avatar/body-leaf', color: '#8fb8a6' },
  { id: 'grape', label: 'Grape', assetKey: 'avatar/body-grape', color: '#b08bd1' },
  { id: 'blush', label: 'Blush', assetKey: 'avatar/body-blush', color: '#f4b6c2' },
  { id: 'cloud', label: 'Cloud', assetKey: 'avatar/body-cloud', color: '#dcdcdc' },
]

export const AVATAR_FACES: AvatarOption[] = [
  { id: 'happy', label: 'Happy', assetKey: 'avatar/face-happy' },
  { id: 'calm', label: 'Calm', assetKey: 'avatar/face-calm' },
  { id: 'excited', label: 'Excited', assetKey: 'avatar/face-excited' },
  { id: 'sleepy', label: 'Sleepy', assetKey: 'avatar/face-sleepy' },
]

export const AVATAR_ACCESSORIES: AvatarOption[] = [
  { id: 'none', label: 'None', assetKey: 'avatar/accessory-none' },
  { id: 'bow', label: 'Bow', assetKey: 'avatar/accessory-bow' },
  { id: 'cap', label: 'Cap', assetKey: 'avatar/accessory-cap' },
  { id: 'flower', label: 'Flower', assetKey: 'avatar/accessory-flower' },
  { id: 'glasses', label: 'Glasses', assetKey: 'avatar/accessory-glasses' },
]

export const AVATAR_NAME_MAX_LENGTH = 24

export interface AvatarLook {
  name: string
  color: string
  face: string
  accessory: string
}

/** What a student sees before they have saved an avatar. */
export const DEFAULT_AVATAR: AvatarLook = {
  name: 'My Avatar',
  color: 'sun',
  face: 'happy',
  accessory: 'none',
}

export function avatarColor(id: string) {
  return (AVATAR_COLORS.find((option) => option.id === id) ?? AVATAR_COLORS[0]!).color
}
