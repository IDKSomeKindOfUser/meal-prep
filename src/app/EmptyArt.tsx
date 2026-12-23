/** Hand-drawn empty-state pictures: a paper bag, a beet and a pear. */
export type EmptyArtName = 'bag' | 'beet' | 'pear'

export function EmptyArt({ name }: { name: EmptyArtName }) {
  return (
    <svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      {name === 'bag' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
          {/* Baguette */}
          <path className="art-fill art-baguette" d="M25 42C20 33 11 17 20 12C31 5 36 24 43 40L38 44Z" />
          <path d="M22 41C18 30 9 14 18 10C29 4 35 23 41 41M17 25Q18 20 24 18M20 33Q21 29 28 26M24 39Q27 35 31 34" />
          {/* Leek */}
          <path d="M47 40Q51 31 47 13L55 15Q58 21 57 27M52 39Q58 16 67 5L74 10Q64 21 61 33" />
          <path d="M58 42Q65 25 80 20L83 28Q73 30 67 40M44 40Q44 33 39 26Q47 27 50 34" />
          {/* Folded paper */}
          <path d="M15 39L22 42L27 39L33 43L40 40L46 43L53 39L59 42L66 39L72 42L80 38Q77 49 78 57L75 82Q72 86 65 86Q44 85 22 87Q19 81 19 70L17 58L18 54Z" />
          <path d="M67 47Q64 59 65 69L64 85M65 70L71 77L75 82M71 77L72 66M19 54L25 58M24 80L30 77" />
          <path d="M31 63C37 56 41 69 51 61" />
        </g>
      )}
      {name === 'beet' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Three leaves and their ribs */}
          <path d="M40 43C32 31 16 39 14 25C13 19 20 21 21 16C24 10 34 15 36 22Q39 27 38 32" />
          <path d="M24 24Q36 28 43 44M46 41C42 30 37 15 47 9C51 6 55 4 58 8C61 13 67 13 63 21C60 28 53 30 51 34" />
          <path d="M47 45Q48 27 54 16M50 28L47 22M51 24L57 21" />
          <path d="M51 46C59 37 60 24 74 25C81 26 79 32 84 34C90 39 79 47 73 46C68 45 63 42 57 46" />
          <path d="M55 49Q63 37 75 35M67 39L73 41" />
          {/* Root and taproot */}
          <path className="art-fill art-beet" d="M51 47C67 49 72 67 55 75C47 79 36 76 31 81C31 74 19 66 25 55C30 46 40 44 51 47Z" />
          <path d="M39 43C29 41 19 48 20 59C20 67 28 71 28 77C28 82 20 82 22 88Q24 92 30 89" />
          <path d="M28 79C35 73 49 78 58 70C67 62 63 50 55 48Q48 49 39 43" />
          <path d="M30 54Q31 51 36 50M53 62L59 64M51 67L55 68M24 66L30 67M28 77Q20 78 17 75" />
        </g>
      )}
      {name === 'pear' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {/* Stem and curled leaf */}
          <path d="M53 31Q51 19 62 8L65 11Q57 17 56 24" />
          <path d="M53 21C47 9 37 8 24 13C33 14 35 27 48 23M37 16Q46 17 53 24" />
          <path className="art-fill art-pear" d="M57 30C70 32 62 45 72 60C81 75 68 90 52 87Q45 85 40 86C25 88 17 69 30 56C45 42 40 30 57 30Z" />
          {/* Uneven shoulders and dimple */}
          <path d="M53 29C46 24 40 32 37 40C32 53 18 54 18 69C18 80 28 87 39 84Q43 83 48 85C64 89 78 74 69 58C62 46 69 24 53 29Z" />
          <path d="M49 30Q53 33 57 30M29 61Q25 64 26 70M40 81Q44 79 47 82" />
          <path d="M57 65l.2.3M61 69l.2.3M55 72l.2.3M61 61l.2.3" />
        </g>
      )}
    </svg>
  )
}
