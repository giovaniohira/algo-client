export function difficultyClass(d: string): string {
  const n = d.toLowerCase()
  if (n === 'easy') return 'diff-easy'
  if (n === 'hard') return 'diff-hard'
  return 'diff-medium'
}

export function difficultyDotTone(d: string): string {
  const n = d.toLowerCase()
  if (n === 'easy') return 'tone-easy'
  if (n === 'hard') return 'tone-hard'
  return 'tone-medium'
}
