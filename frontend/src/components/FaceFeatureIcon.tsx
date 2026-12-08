import type { ReactNode } from 'react';
const art: Record<string,ReactNode> = {
  makeup:<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 14v6m-3-3h6M5 3v4M3 5h4"/></>,
  lips:<><path d="M3 12c3-2 5-5 8-3l1 1 1-1c3-2 5 1 8 3-3 4-6 6-9 6s-6-2-9-6Z" fill="currentColor" fillOpacity=".13"/><path d="M3 12c4 1 7 1 9 0 2 1 5 1 9 0"/></>,
  eye:<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M6 5l1 2m5-4v3m6-1-1 2"/></>,
  nose:<><path d="M13 3c-1 4-2 8-4 12-1 2 1 4 4 3 2 1 4 0 4-2 0-1-1-2-2-2M8 17c-3-1-4-4-1-5"/><path d="M6 4v3m-1.5-1.5h3"/></>,
  skin:<><path d="M12 3c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9Z"/><path d="M7 11h2m6 0h2m-7 5q2 2 4 0M18 3v4m-2-2h4"/></>,
  contour:<><path d="M6 4c-3 4-3 10 0 13l6 4 6-4c3-3 3-9 0-13M8 11h1m6 0h1m-6 5q2 2 4 0"/><path d="M2 13h4m-2-2 2 2-2 2m18-2h-4m2-2-2 2 2 2"/></>,
  cheek:<><path d="M5 8c2-1 4-1 6 0m3 0c2-1 4-1 5 0M9 16q3 3 6 0"/><circle cx="6.5" cy="13" r="2.5" fill="currentColor" fillOpacity=".18"/><circle cx="17.5" cy="13" r="2.5" fill="currentColor" fillOpacity=".18"/></>,
  brow:<><path d="M3 11q4-5 9-3m0 0q5-2 9 3M3 13q4-3 8-2m2 0q4-1 8 2"/></>,
  hair:<><path d="M5 21V10a7 7 0 0 1 14 0v11M5 11q5-1 8-7 1 5 6 7M8 14v7m8-7v7"/></>,
  teeth:<><path d="M3 8q9 3 18 0v3q-1 8-9 8t-9-8Z"/><path d="M4 13h16m-8-3v3m-4-3v3m8-3v3"/></>,
  sticker:<><path d="M5 3h14a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 21v-4a2 2 0 0 1 2-2h4M8 9h.1M15 9h.1M8 13q3 3 6 0"/></>,
};
export function FaceFeatureIcon({name}:{name:string}) { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{art[name] ?? art.makeup}</svg>; }
