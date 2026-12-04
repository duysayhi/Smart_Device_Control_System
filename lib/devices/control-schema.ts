import { z } from 'zod';

export const ALLOWED_CONTROL_KEYS = [
  'HOME',
  'BACK',
  'APP_SWITCH',
  'POWER',
  'WAKEUP',
  'VOLUME_UP',
  'VOLUME_DOWN',
  'ENTER',
  'DEL',
  'MEDIA_PLAY_PAUSE',
] as const;

export type AllowedControlKey = (typeof ALLOWED_CONTROL_KEYS)[number];

const finitePct = z.number().finite().min(0).max(1);
const finitePx = z.number().finite().min(0);
const finiteDuration = z.number().finite().min(80).max(2000);

export function hasDisallowedControlChars(input: string): boolean {
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if ((code < 0x20 && code !== 0x0a && code !== 0x0d && code !== 0x09) || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function escapeAdbSingleLine(line: string): string {
  return line
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/ /g, '%s')
    .replace(/([&|;<>()$`"'*?[\]#~=%])/g, '\\$1');
}

export function splitSafeMultilineText(raw: string): string[] {
  return raw.split('\n').map((line) => line.replace(/\r$/, '').replace(/\t/g, ' '));
}

export function mapAxisCoord(
  pct: number | undefined,
  px: number | undefined,
  maxDim: number,
): number | null {
  const maxIdx = Math.max(0, Math.floor(maxDim) - 1);
  if (pct !== undefined) {
    if (!Number.isFinite(pct) || pct < 0 || pct > 1) return null;
    return Math.min(maxIdx, Math.max(0, Math.round(pct * maxIdx)));
  }
  if (px !== undefined) {
    if (!Number.isFinite(px) || px < 0 || px > maxIdx) return null;
    return Math.min(maxIdx, Math.max(0, Math.round(px)));
  }
  return null;
}

const tapSchema = z
  .object({
    action: z.literal('tap'),
    xPct: finitePct.optional(),
    yPct: finitePct.optional(),
    x: finitePx.optional(),
    y: finitePx.optional(),
  })
  .strict()
  .refine((v) => (v.xPct !== undefined || v.x !== undefined) && (v.yPct !== undefined || v.y !== undefined), {
    message: 'Thiếu tọa độ x/y hoặc xPct/yPct cho lệnh tap.',
  });

const swipeSchema = z
  .object({
    action: z.literal('swipe'),
    direction: z.enum(['up', 'down', 'left', 'right']).optional(),
    x1Pct: finitePct.optional(),
    y1Pct: finitePct.optional(),
    x2Pct: finitePct.optional(),
    y2Pct: finitePct.optional(),
    x1: finitePx.optional(),
    y1: finitePx.optional(),
    x2: finitePx.optional(),
    y2: finitePx.optional(),
    durationMs: finiteDuration.optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.direction !== undefined ||
      ((v.x1Pct !== undefined || v.x1 !== undefined) &&
        (v.y1Pct !== undefined || v.y1 !== undefined) &&
        (v.x2Pct !== undefined || v.x2 !== undefined) &&
        (v.y2Pct !== undefined || v.y2 !== undefined)),
    { message: 'Thiếu direction hoặc đủ 4 tọa độ cho lệnh swipe.' },
  );

const keySchema = z
  .object({
    action: z.literal('key'),
    keycode: z
      .string()
      .trim()
      .transform((s) => s.toUpperCase())
      .pipe(z.enum(ALLOWED_CONTROL_KEYS)),
  })
  .strict();

const wakeSchema = z.object({ action: z.literal('wake') }).strict();

const textSchema = z
  .object({
    action: z.literal('text'),
    text: z
      .string()
      .min(1, 'Văn bản rỗng.')
      .max(500, 'Văn bản tối đa 500 ký tự.')
      .refine((s) => !hasDisallowedControlChars(s), {
        message: 'Văn bản chứa ký tự điều khiển không hợp lệ.',
      }),
    submit: z.boolean().optional(),
  })
  .strict();

export const controlActionSchema = z.discriminatedUnion('action', [
  tapSchema,
  swipeSchema,
  keySchema,
  wakeSchema,
  textSchema,
]);

export type ControlActionPayload = z.infer<typeof controlActionSchema>;

export function computeContainedImageCoords(
  clientX: number,
  clientY: number,
  containerRect: { left: number; top: number; width: number; height: number },
  naturalWidth: number,
  naturalHeight: number,
): { xPct: number; yPct: number } | null {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    containerRect.width <= 0 ||
    containerRect.height <= 0
  ) {
    return null;
  }

  let imgLeft = containerRect.left;
  let imgTop = containerRect.top;
  let imgWidth = containerRect.width;
  let imgHeight = containerRect.height;

  if (naturalWidth > 0 && naturalHeight > 0) {
    const containerRatio = containerRect.width / containerRect.height;
    const imageRatio = naturalWidth / naturalHeight;
    if (imageRatio > containerRatio) {
      // Letterboxed top/bottom
      imgWidth = containerRect.width;
      imgHeight = containerRect.width / imageRatio;
      imgTop = containerRect.top + (containerRect.height - imgHeight) / 2;
    } else {
      // Pillarboxed left/right
      imgHeight = containerRect.height;
      imgWidth = containerRect.height * imageRatio;
      imgLeft = containerRect.left + (containerRect.width - imgWidth) / 2;
    }
  }

  if (
    clientX < imgLeft ||
    clientX > imgLeft + imgWidth ||
    clientY < imgTop ||
    clientY > imgTop + imgHeight
  ) {
    return null;
  }

  return {
    xPct: Math.min(1, Math.max(0, (clientX - imgLeft) / imgWidth)),
    yPct: Math.min(1, Math.max(0, (clientY - imgTop) / imgHeight)),
  };
}
