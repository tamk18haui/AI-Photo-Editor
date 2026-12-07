// Shared path geometry for SVG preview and native PNG export.
const paths:Record<string,string>={
  rectangle:'M4 20 H96 V80 H4 Z',
  'rounded-rectangle':'M15 20 H85 Q96 20 96 31 V69 Q96 80 85 80 H15 Q4 80 4 69 V31 Q4 20 15 20 Z',
  square:'M4 4 H96 V96 H4 Z',
  circle:'M50 4 A46 46 0 1 1 50 96 A46 46 0 1 1 50 4 Z',
  ellipse:'M50 21 A46 29 0 1 1 50 79 A46 29 0 1 1 50 21 Z',
  triangle:'M50 5 L96 94 H4 Z',
  'right-triangle':'M4 5 V94 H96 Z',
  diamond:'M50 4 L96 50 L50 96 L4 50 Z',
  pentagon:'M50 4 L95 37 L78 94 H22 L5 37 Z',
  hexagon:'M25 7 H75 L96 50 L75 93 H25 L4 50 Z',
  star:'M50 4 L63 35 L97 38 L71 60 L79 94 L50 76 L21 94 L29 60 L3 38 L37 35 Z',
  heart:'M50 91 C40 82 5 59 5 33 C5 9 34 2 50 24 C66 2 95 9 95 33 C95 59 60 82 50 91 Z',
  arrow:'M4 39 H61 V15 L96 50 L61 85 V61 H4 Z',
  line:'M5 50 H95',
  cross:'M36 4 H64 V36 H96 V64 H64 V96 H36 V64 H4 V36 H36 Z',
  'speech-bubble':'M8 12 H92 Q96 12 96 20 V68 Q96 75 88 75 H45 L22 94 V75 H12 Q4 75 4 68 V20 Q4 12 8 12 Z',
};
export function shapePath(name:string):string{return paths[name]??paths.rectangle;}
