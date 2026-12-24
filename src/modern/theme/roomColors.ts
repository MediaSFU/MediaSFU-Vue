import { computed, inject, type ComputedRef, type CSSProperties, type InjectionKey } from 'vue';

/** Your two colors for the room, as #rrggbb. Everything else (hover, borders, gradients, panels) is mixed from them. */
export interface RoomColors {
  /** Buttons, links, selected items and gradients. */
  accent?: string;
  /** The page behind the videos. A light color is meant for the light theme, a dark one for the dark theme. */
  background?: string;
}

type Rgb = [number, number, number];
type Values = Record<`--ms-${string}`, string>;

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
const DARK_TEXT: Rgb = [15, 23, 42];
const LIGHT_TEXT: Rgb = [248, 250, 252];

const parse = (color: string | undefined): Rgb | null => {
  const parts = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color ?? '');
  return parts ? [parseInt(parts[1]!, 16), parseInt(parts[2]!, 16), parseInt(parts[3]!, 16)] : null;
};
const mix = (from: Rgb, to: Rgb, amount: number): Rgb =>
  from.map((value, i) => Math.round(value + (to[i]! - value) * amount)) as Rgb;
const hex = (color: Rgb): string => `#${color.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
const alpha = (color: Rgb, opacity: number): string => `rgba(${color.join(', ')}, ${opacity})`;

const luminance = (color: Rgb): number => {
  const [r, g, b] = color.map((value) => {
    const part = value / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb): number => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};
const isLight = ([r, g, b]: Rgb): boolean => (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5;

/** The color itself, or as much lighter or darker as it takes to read it on `page`. */
const readableOn = (color: Rgb, page: Rgb): Rgb => {
  const towards = isLight(page) ? BLACK : WHITE;
  for (let amount = 0; amount < 1; amount += 0.05) {
    const next = mix(color, towards, amount);
    if (contrast(next, page) >= 4.5) return next;
  }
  return towards;
};

/**
 * The stylesheet values for one room, mixed from its two colors. They are set on the room itself, never on the page, so
 * two rooms can differ and nothing stays behind.
 */
export const roomColorValues = ({ accent, background }: RoomColors = {}, darkMode = true): Values => {
  // The cards of a room with `config` lie flat beside each other, so they need no shine.
  const values: Values = { '--ms-room-card-gloss': 'none', '--ms-room-on-danger': '#ffffff', '--ms-room-fill': 'var(--ms-modern-accent)' };
  const given = parse(background);
  const page = given && isLight(given) !== darkMode ? given : null;
  const behind = page ?? (darkMode ? ([8, 17, 32] as Rgb) : ([237, 243, 251] as Rgb));

  if (!darkMode) {
    // Boxes that are dark by default, such as "Loading...", follow a light page.
    Object.assign(values, {
      '--ms-room-page': behind.join(', '),
      '--ms-room-surface': WHITE.join(', '),
      '--ms-room-name-shadow': 'none',
      '--ms-room-card-shadow': '0 1px 3px rgba(15, 23, 42, 0.08)',
      '--ms-modern-shadow-soft': '0 10px 28px rgba(15, 23, 42, 0.1)',
      '--ms-modern-shadow-elevated': '0 18px 44px rgba(15, 23, 42, 0.12)',
    });
  }
  if (page && darkMode) {
    const raised = (amount: number) => mix(page, WHITE, amount);
    Object.assign(values, {
      '--ms-modern-page-background': hex(page),
      '--ms-modern-page-background-accent': hex(raised(0.05)),
      '--ms-modern-panel-surface': alpha(raised(0.05), 0.82),
      '--ms-modern-panel-surface-elevated': alpha(raised(0.08), 0.92),
      '--ms-modern-field-background': alpha(raised(0.1), 0.74),
      '--ms-modern-overlay-backdrop': alpha(mix(page, BLACK, 0.4), 0.62),
      '--ms-modern-overlay-scrim': alpha(mix(page, BLACK, 0.4), 0.34),
      '--ms-sidebar-panel-top': alpha(raised(0.07), 0.98),
      '--ms-sidebar-panel-bottom': alpha(raised(0.07), 0.98),
      '--ms-sidebar-backbar-bg': alpha(page, 0.5),
      '--ms-room-page': page.join(', '),
      '--ms-room-surface': raised(0.09).join(', '),
    });
  } else if (page) {
    const deeper = (amount: number) => mix(page, BLACK, amount);
    Object.assign(values, {
      '--ms-modern-page-background': hex(page),
      '--ms-modern-page-background-accent': hex(deeper(0.04)),
      '--ms-modern-panel-border': alpha(deeper(0.45), 0.26),
      '--ms-modern-field-border': alpha(deeper(0.45), 0.4),
      '--ms-modern-overlay-backdrop': alpha(deeper(0.8), 0.18),
      '--ms-modern-overlay-scrim': alpha(deeper(0.8), 0.08),
      '--ms-sidebar-panel-top': hex(mix(page, WHITE, 0.5)),
      '--ms-sidebar-panel-bottom': hex(mix(page, WHITE, 0.5)),
      '--ms-sidebar-border': alpha(deeper(0.45), 0.26),
      '--ms-sidebar-backbar-bg': alpha(page, 0.74),
    });
  }

  const color = parse(accent);
  if (color) {
    // Panels are a little lighter than a dark page, so text has to be readable there.
    const link = readableOn(color, darkMode ? mix(behind, WHITE, 0.14) : behind);
    const edge = darkMode ? mix(color, WHITE, 0.3) : color;
    Object.assign(values, {
      '--ms-modern-brand-primary': hex(color),
      '--ms-modern-brand-secondary': hex(mix(color, BLACK, 0.08)),
      '--ms-modern-accent': hex(darkMode ? mix(color, WHITE, 0.2) : color),
      '--ms-modern-panel-border-strong': alpha(edge, 0.32),
      '--ms-modern-field-border-focus': alpha(edge, 0.72),
      '--ms-modern-shadow-focus': `0 0 0 3px ${alpha(edge, 0.24)}`,
      '--ms-room-primary': color.join(', '),
      '--ms-room-secondary': (darkMode ? mix(color, WHITE, 0.15) : color).join(', '),
      '--ms-room-link': link.join(', '),
      '--ms-room-accent-text': hex(link),
      // The bars and the frame of the person who speaks.
      '--ms-room-voice': hex(readableOn(color, behind)),
      '--ms-room-on-accent': hex(contrast(color, LIGHT_TEXT) >= contrast(color, DARK_TEXT) * 0.6 ? LIGHT_TEXT : DARK_TEXT),
    });
  }
  return values;
};

/** The values of the room around a part, for parts that are drawn outside of it, such as windows on `body`. */
export const ROOM_THEME: InjectionKey<ComputedRef<CSSProperties | undefined>> = Symbol('mediasfu-room-theme');

/** Nothing for a room without `config`. */
export const useRoomTheme = (): ComputedRef<CSSProperties | undefined> => {
  const theme = inject(ROOM_THEME, undefined);
  return computed(() => theme?.value);
};
