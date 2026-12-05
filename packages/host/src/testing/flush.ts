/** Lets queued promise callbacks run (timers are faked globally in Jest). */
export const flush = async () => {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
};
