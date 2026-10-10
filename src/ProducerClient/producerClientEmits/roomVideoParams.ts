import type { HParamsType, VParamsType } from 'mediasfu-shared';

const baseParams = new WeakMap<object, object>();

export function freshRoomVideoParams<T extends HParamsType | VParamsType>(current: T, fallback: T): T {
  const source = current?.encodings?.length ? current : fallback;
  const base = (baseParams.get(source) as T | undefined) ?? source;
  const fresh = {
    ...base,
    encodings: base.encodings.map((encoding) => ({ ...encoding })),
    codecOptions: base.codecOptions ? { ...base.codecOptions } : undefined,
  } as T;
  baseParams.set(fresh, base);
  return fresh;
}
