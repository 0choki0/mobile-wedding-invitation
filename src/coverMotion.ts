export function coverMotion(reducedMotion: boolean, _largeType: boolean) {
  return {
    introHoldMs: reducedMotion ? 1800 : 4200,
    introFadeMs: reducedMotion ? 150 : 900,
    waitForIntroLetters: !reducedMotion,
    // Keep the lettering animation, but let visitors scroll while it plays.
    waitForMainLetters: false,
  }
}
