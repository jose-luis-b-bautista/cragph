import { initialsOf, mockImageVariant } from '../lib/mockImage'

type Tone = { disc: string; ink: string }

/**
 * Avatars are initials on a coloured disc. No uploads in v1 (SPEC §1), and the
 * tone is derived from the display name so a climber keeps the same colour
 * everywhere they appear. `decorative` drops the accessible name for places
 * where the display name is already written next to the avatar.
 */
const TONES: readonly [Tone, ...Tone[]] = [
  { disc: 'fill-emerald-300', ink: 'fill-emerald-900' },
  { disc: 'fill-amber-300', ink: 'fill-amber-900' },
  { disc: 'fill-sky-300', ink: 'fill-sky-900' },
  { disc: 'fill-rose-300', ink: 'fill-rose-900' },
]

export function MockAvatar({
  name,
  className = 'size-10',
  decorative = false,
}: {
  name: string
  className?: string
  decorative?: boolean
}) {
  const tone = mockImageVariant(name, TONES)
  return (
    <svg
      viewBox="0 0 64 64"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Mock avatar for ${name}`}
      aria-hidden={decorative || undefined}
      className={className}
    >
      <circle cx="32" cy="32" r="32" className={tone.disc} />
      <text
        x="32"
        y="32"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="24"
        fontWeight="700"
        className={tone.ink}
      >
        {initialsOf(name)}
      </text>
    </svg>
  )
}
