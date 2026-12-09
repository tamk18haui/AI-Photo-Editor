import type { ReactNode } from 'react';
// Distinct compact illustrations. All art uses local SVG, no network or model calls.
const art:Record<string,ReactNode>={
 'bg-color':<><rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" fillOpacity=".13"/><path d="m4 16 8-9 8 9M7 20l6-6"/><circle cx="16" cy="7" r="2"/></>,
 'bg-image':<><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2" fill="currentColor" fillOpacity=".22"/><path d="m4 18 6-6 4 4 3-3 4 4"/></>,
 'bg-transparent':<><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18" opacity=".7"/><path d="M3 3h6v6H3zm12 0h6v6h-6zM9 9h6v6H9zM3 15h6v6H3zm12 0h6v6h-6z" fill="currentColor" fillOpacity=".25" stroke="none"/></>,
 'n4-removeBg':<><path d="M3 5h18v14H3z" strokeDasharray="3 2"/><circle cx="12" cy="9" r="3"/><path d="M6 19v-2a6 6 0 0 1 12 0v2" fill="currentColor" fillOpacity=".15"/><path d="M20 2v4m-2-2h4"/></>,
 'shape':<><rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" fillOpacity=".15"/><circle cx="16" cy="16" r="5" fill="currentColor" fillOpacity=".12"/><path d="m4 21 4-7 4 7Z"/></>,
 'drawing':<><path d="m14 4 5-2 3 3-3 5-8 8-5-5Z" fill="currentColor" fillOpacity=".15"/><path d="M7 13c-5 0-2 6-5 8 6 0 9-1 9-5"/></>,
 'n2-mask':<><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 3v18"/><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6z" fill="currentColor" fillOpacity=".26" stroke="none"/></>,
 'assets':<><rect x="3" y="6" width="16" height="15" rx="2"/><path d="M7 3h12a3 3 0 0 1 3 3v11M4 18l5-6 4 4 2-2 4 4"/><circle cx="8" cy="10" r="1.5"/></>,
 LIPSTICK:<><path d="M3 12q4-2 7-4l2 2 2-2q3 2 7 4-4 6-9 6t-9-6Z" fill="currentColor" fillOpacity=".28"/><path d="M3 12q5 2 9 0 4 2 9 0"/></>,
 LIP_GLOSS:<><path d="M3 12q4-2 7-4l2 2 2-2q3 2 7 4-4 6-9 6t-9-6Z" fill="currentColor" fillOpacity=".18"/><path d="M7 14q4 3 9 1" strokeWidth="2"/><path d="M19 2v5m-2.5-2.5h5"/></>,
 LIP_MATTE:<><path d="M3 12q4-2 7-4l2 2 2-2q3 2 7 4-4 6-9 6t-9-6Z" fill="currentColor" fillOpacity=".45"/><path d="M3 12q5 2 9 0 4 2 9 0"/></>,
 FOUNDATION:<><rect x="5" y="7" width="14" height="14" rx="3" fill="currentColor" fillOpacity=".18"/><path d="M7 7V3h10v4M9 13h6m-6 3h6"/><path d="M7 3h10" strokeWidth="2.4"/></>,
 SKIN_SMOOTH:<><path d="M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Z" fill="currentColor" fillOpacity=".17"/><path d="M8 15q0 3 3 3M20 3v4m-2-2h4"/></>,
 FACE_RELIGHT:<><circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity=".2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>,
 UNDER_EYE_BRIGHTEN:<><path d="M3 10s4-5 9-5 9 5 9 5-4 5-9 5-9-5-9-5Z"/><circle cx="12" cy="10" r="2.5"/><path d="M6 17q6 4 12 0" strokeDasharray="2 2"/><path d="M20 16v5m-2.5-2.5h5"/></>,
 BLUSH:<><path d="M12 3c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9Z"/><circle cx="7" cy="13" r="2.8" fill="currentColor" fillOpacity=".5" stroke="none"/><circle cx="17" cy="13" r="2.8" fill="currentColor" fillOpacity=".5" stroke="none"/><path d="M9 16q3 3 6 0M7 9h2m6 0h2"/></>,
 CONTOUR:<><path d="M12 3c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9Z"/><path d="m5 10 5 5m9-5-5 5M7 18l5 3 5-3" strokeWidth="2.5"/></>,
 HIGHLIGHT:<><path d="m12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2Z" fill="currentColor" fillOpacity=".2"/><path d="M20 16v5m-2.5-2.5h5"/></>,
 EYESHADOW:<><path d="M3 13q9-10 18 0" fill="currentColor" fillOpacity=".22" strokeWidth="3"/><path d="M3 13s4 5 9 5 9-5 9-5"/><circle cx="12" cy="13" r="3"/></>,
 EYELINER:<><path d="M3 13q9-9 18 0l2-4M3 13s4 5 9 5 9-5 9-5"/><path d="M3 13q9-9 18 0l2-4" strokeWidth="2.7"/><circle cx="12" cy="13" r="2"/></>,
 EYEBROW_COLOR:<><path d="M3 11q5-7 9-3m0 0q5-3 9 3M3 13q5-4 8-2m2 0q4-2 8 2" strokeWidth="2.5"/><path d="M4 17h7m2 0h7" opacity=".55"/></>,
 EYE_COLOR:<><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity=".42"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></>,
 HAIR_COLOR:<><path d="M5 21V10a7 7 0 0 1 14 0v11M5 11q5-1 8-7 1 5 6 7M8 14v7m8-7v7"/><path d="M5 10a7 7 0 0 1 14 0q-5-2-6-6-4 6-8 6Z" fill="currentColor" fillOpacity=".3"/></>,
 TEETH_WHITEN:<><path d="M3 8q9 3 18 0v3q-1 8-9 8t-9-8Z" fill="currentColor" fillOpacity=".12"/><path d="M4 13h16m-8-3v3m-4-3v3m8-3v3M20 2v4m-2-2h4"/></>,
};
function Svg({children}:{children:ReactNode}){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>}
export function ToolDetailIcon({id,fallback}:{id:string;fallback:ReactNode}){return art[id]?<Svg>{art[id]}</Svg>:<>{fallback}</>}
export function MakeupEffectIcon({id}:{id:string}){return <Svg>{art[id]??art.HIGHLIGHT}</Svg>}
