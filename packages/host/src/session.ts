/**
 * Session generation. Every handle captures the generation it was created in;
 * the broker rejects calls from an older generation, so a call queued before
 * sign-out can never act on the next user's session.
 */
let generation = 1;

export const session = {
  getGeneration: () => generation,
  /** Called on sign-out. */
  bump: () => {
    generation += 1;
  },
};
