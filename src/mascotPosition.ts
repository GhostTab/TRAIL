export type Stage = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function mascotPosition(
  stage: Stage,
  side: number,
  lane: number,
  diameter: number,
  target: number,
) {
  "worklet";
  const size = Math.max(0, Math.min(diameter, lane - 8, stage.height - 16));
  const margin = Math.min(stage.height / 2, size / 2 + 8);
  const y = Math.max(margin, Math.min(stage.height - margin, target));
  const inset = lane / 2 + 4;
  return {
    size,
    x: stage.left + inset + side * (stage.width - 2 * inset),
    y: stage.top + y,
  };
}
