import { useId } from "react";

const FORM = "M246.5 226.0C252.5 232.8 262.4 240.8 268.2 250.7C274.1 260.6 279.8 273.3 281.6 285.6C283.3 297.9 282.7 312.2 279.0 324.3C275.2 336.4 268.1 349.3 259.2 358.1C250.2 366.9 237.5 374.1 225.4 377.2C213.2 380.3 198.5 380.1 186.3 376.6C174.1 373.2 161.4 365.4 152.1 356.5C142.9 347.7 135.5 335.0 130.9 323.7C126.4 312.4 126.3 298.0 124.8 288.5C123.3 279.1 123.4 272.7 122.0 266.8C120.5 260.9 119.2 257.4 116.2 253.2C113.2 249.0 111.1 246.3 104.2 241.7C97.2 237.2 85.6 234.0 74.5 226.0C63.4 218.0 46.6 206.8 37.4 193.8C28.2 180.8 21.2 163.6 19.2 147.9C17.3 132.3 19.8 114.3 25.8 100.0C31.7 85.7 42.8 71.7 55.0 62.2C67.1 52.7 83.4 45.9 98.6 43.0C113.8 40.1 131.2 41.0 146.0 44.8C160.8 48.7 175.9 56.6 187.4 65.9C199.0 75.3 209.1 88.1 215.4 100.9C221.8 113.8 224.0 130.2 225.4 142.9C226.7 155.5 223.4 168.1 223.4 176.9C223.3 185.8 223.6 190.5 225.1 196.0C226.6 201.6 228.8 205.1 232.3 210.1C235.9 215.1 240.5 219.2 246.5 226.0Z";
/** The cover's form: a single outline, rounded by light rather than by a flat gradient. Lit from the top left, falling into
 *  shadow at the lower right, with a little of the background's purple caught along the far edge. `wide` lies it down for a landscape frame by swapping the axes, which keeps the light at the top left. */
export function CoverForm({ wide = false }: { wide?: boolean }) {
  const id = `form${useId().replace(/\W/g, "")}`; // the cover and the open story can both be on the page
  return <svg className="eh-cover-form" viewBox={wide ? "0 0 400 300" : "0 0 300 400"} aria-hidden="true">
    <defs>
      <clipPath id={`${id}-clip`}><path d={FORM} /></clipPath>
      <filter id={`${id}-soft`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="24" /></filter>
      <filter id={`${id}-rim`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7" /></filter>
    </defs>
    <g transform={wide ? "matrix(0 1 1 0 0 0)" : undefined}>
    <path d={FORM} fill="#050106" opacity=".75" transform="translate(12 20)" filter={`url(#${id}-soft)`} />
    <g clipPath={`url(#${id}-clip)`}>
      <rect width="300" height="400" fill="#1D4735" />
      <g filter={`url(#${id}-soft)`}>
        <path d={FORM} fill="none" stroke="#07140E" strokeWidth="58" transform="translate(-14 -16)" />
        <ellipse cx="92" cy="104" rx="60" ry="50" fill="#41886A" transform="rotate(-30 92 104)" />
        <ellipse cx="180" cy="268" rx="42" ry="40" fill="#3A7B60" transform="rotate(-30 180 268)" />
      </g>
      <path d={FORM} fill="none" stroke="#7A4A86" strokeWidth="7" opacity=".55" transform="translate(-3 -4)" filter={`url(#${id}-rim)`} />
    </g>
    </g>
  </svg>;
}
