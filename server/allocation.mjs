// Eligibility is based on an entire stay, including the employee.
// Restrict both the picker and the final server decision by the same rules.
export function roomChoice(room, { village, currentRoom, family = 0, privateUse = false }) {
  if (
    !room ||
    !room.available ||
    room.private_use ||
    room.id === currentRoom ||
    (village && room.village !== village)
  )
    return null
  const extra = Number(family)
  if (!Number.isInteger(extra) || extra < 0 || extra > 30) return null
  const required = extra + 1
  if (privateUse && (room.used > 0 || extra > 0)) return null
  if (room.free < required || room.capacity - room.used < required) return null
  const used = room.used + required
  return { ...room, required, usedAfter: used, remaining: privateUse ? 0 : room.capacity - used }
}
