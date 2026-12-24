/** Said when a join failed and nobody gave a reason. */
export const JOIN_FAILED = 'Failed to join the room. Please check your connection and try again.';

/** Why a join was turned down, in the server's words. A fault in the answer itself is no reason a person can read. */
export const joinReason = (error: unknown): string => {
  const given = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (given instanceof TypeError || given instanceof ReferenceError) return JOIN_FAILED;
  const { reason, message } = (given ?? {}) as { reason?: unknown; message?: unknown };
  const said = [reason, message, given].find((text) => typeof text === 'string' && text.trim());
  return (said as string | undefined) ?? JOIN_FAILED;
};
