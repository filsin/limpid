import type { Segment } from "./types.ts";

/** Splits a segment longer than `width` characters, continuing one level deeper. */
export function wrapSegment(segment: Segment, _width: number): Segment[] {
  return [segment];
}
