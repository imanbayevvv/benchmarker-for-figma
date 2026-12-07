/** Screen image from base64 for <img>: the server returns jpg, some screens are png */
export function imageSrc(base64: string): string {
  const type = base64.startsWith("iVBOR") ? "image/png" : "image/jpeg";
  return `data:${type};base64,${base64}`;
}
