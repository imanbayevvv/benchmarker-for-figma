// Summary fonts: families come from the server settings (fonts.heading, fonts.text).
// If the user doesn't have a font, Inter is used — drawing doesn't fail.
import type { FontSettings } from "@benchmarker/shared";

export interface Fonts {
  /** Large headings and numbers like “7 of 12” */
  heading: FontName;
  text: FontName;
  textMedium: FontName;
  textSemibold: FontName;
  /** Numbers in badges and flow captions */
  uiRegular: FontName;
  uiSemibold: FontName;
  uiBold: FontName;
}

const INTER = (style: string): FontName => ({ family: "Inter", style });

let cached: { key: string; fonts: Promise<Fonts> } | null = null;

/** Finds the summary fonts among available ones and loads them */
export function loadFonts(settings: FontSettings): Promise<Fonts> {
  const key = `${settings.heading}|${settings.text}`;
  if (cached?.key !== key) cached = { key, fonts: resolve(settings) };
  return cached.fonts;
}

async function resolve(settings: FontSettings): Promise<Fonts> {
  const available = await figma.listAvailableFontsAsync();
  const sameFamily = (family: string) => (name: string) => name.trim().toLowerCase() === family.trim().toLowerCase();
  const find = (family: string, style: RegExp): FontName | null => {
    const isFamily = sameFamily(family);
    return available.find((font) => isFamily(font.fontName.family) && style.test(font.fontName.style))?.fontName ?? null;
  };

  const fonts: Fonts = {
    heading: find(settings.heading, /^bold$/i) ?? INTER("Bold"),
    text: find(settings.text, /^(regular|book)$/i) ?? INTER("Regular"),
    textMedium: find(settings.text, /^medium$/i) ?? INTER("Medium"),
    textSemibold: find(settings.text, /^semi\s*bold$/i) ?? INTER("Semi Bold"),
    uiRegular: INTER("Regular"),
    uiSemibold: INTER("Semi Bold"),
    uiBold: INTER("Bold"),
  };
  await Promise.all(Object.values(fonts).map((font) => figma.loadFontAsync(font)));
  return fonts;
}
