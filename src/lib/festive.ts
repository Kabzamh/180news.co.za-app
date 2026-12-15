/**
 * Christmas dressing for the news app: live from 1 December through 6 January,
 * then it packs itself away with no deploy needed.
 */
export function festiveGreeting(now: Date = new Date()): string | null {
  const month = now.getMonth() // 0 = January
  const day = now.getDate()
  const inDecember = month === 11 && day >= 1
  const inJanuary = month === 0 && day <= 6
  if (!inDecember && !inJanuary) return null
  if (month === 11 && day < 25) {
    const days = 25 - day
    return `${days} day${days === 1 ? '' : 's'} to Christmas — happy holidays from 180news`
  }
  if (month === 11) return 'Merry Christmas — from the 180news desk'
  if (day === 1) return 'Happy New Year — from the 180news desk'
  return "Season's greetings — from the 180news desk"
}
