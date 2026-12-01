// The pre-selected messages friends can send each other. There is no free-text
// messaging: the database stores only the template id, and the server rejects
// any id not listed here.
//
// Lives in shared/ so Nuxt auto-imports it on both sides: the server validates
// against it (server/utils/friendService.ts) and the friends page can render
// the picker from the same list. Never reuse or repurpose an id once shipped —
// old messages would change meaning. Retire one by removing it; history for a
// removed id is returned with text null.
export const FRIEND_MESSAGE_TEMPLATES = [
  { id: 'hello', text: 'Hi there! 👋' },
  { id: 'good_luck', text: 'Good luck today! 🍀' },
  { id: 'proud_of_you', text: 'Proud of you! 🌟' },
  { id: 'keep_going', text: "Keep going, you've got this! 💪" },
  { id: 'take_a_break', text: 'Remember to take a break and breathe. 🌿' },
  { id: 'drink_water', text: 'Friendly reminder to drink some water! 💧' },
  { id: 'nice_house', text: 'Love what you did with your house! 🏡' },
  { id: 'thank_you', text: 'Thank you! 💛' },
] as const

export type FriendMessageTemplateId = (typeof FRIEND_MESSAGE_TEMPLATES)[number]['id']

export function getFriendMessageTemplate(id: string) {
  return FRIEND_MESSAGE_TEMPLATES.find((template) => template.id === id)
}
