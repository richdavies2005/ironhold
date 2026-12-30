import type { Material } from '../game/hold';

// 12x12 pixel icons. Each character is a colour; a dot is empty and K is ink.
const ART: Record<Material, [Record<string, string>, string]> = {
  iron: [{ a: '#5d6675', b: '#8f9aa8', c: '#d3dbe2' }, '............|............|...KKKKKK...|..KccccccK..|..KcbbbbbK..|.KcbbbbbbbK.|.KbbbbbbaaK.|KbbbbbaaaaaK|KaaaaaaaaaaK|KKKKKKKKKKKK|............|............'],
  timber: [{ a: '#573420', b: '#9d683b', c: '#d9ab6c' }, '............|............|..KKKKKKKK..|.KbbbbbbKcK.|KbbabbbKcccK|KbbbbabKcacK|KabbbbbKcccK|KbbbabbbKcK.|.KKKKKKKKK..|............|............|............'],
  crystal: [{ a: '#2f8294', b: '#7fd4e2', c: '#e2fbff' }, '.....KK.....|....KcbK....|...KccbaK...|...KcbbaK...|..KccbbaaK..|..KcbbbaaK..|..KcbbbaaK..|...KcbbaK...|...KcbbaK...|....KbaK....|.....KK.....|............'],
  ember: [{ a: '#a63a2c', b: '#ee7b2a', c: '#ffe08a' }, '.....K......|....KbK.....|....KbbK.K..|...KbbbKbK..|..KabbbbbbK.|..KabbcbbbK.|.KabbccbbbK.|.KabbcccbbK.|.KaabcccbaK.|..KaabcbaK..|...KKKKKK...|............'],
  stone: [{ a: '#4f5763', b: '#7d848c', c: '#b3b8bd' }, '............|....KKKK....|..KKccccKK..|.KccccbbbbK.|.KccbbbbbbaK|KccbbbbbbaaK|KcbbbbbbaaaK|KbbbbbbaaaaK|KabbaaaaaaK.|.KKKKKKKKK..|............|............'],
  rope: [{ a: '#7a5a30', b: '#c9a56a', c: '#ecd39c' }, '............|...KKKKKK...|..KcbcbcbK..|.KcbKKKKbcK.|.KbK....KbK.|.KcK....KcK.|.KbcKKKKcbK.|..KbcbcbcaK.|...KKKKKabK.|.......KbaK.|........KK..|............'],
  food: [{ a: '#8f2f26', b: '#c9502f', c: '#f6ead2' }, '......KKKK..|.....KbbbbK.|....KbbcbbbK|....KbbbbbaK|....KabbbbaK|....KaabbaK.|...KcKaaaK..|..KcKKKKK...|KKcK........|KccK........|.KcK........|..K.........'],
};

const urls = new Map<Material, string>();
function draw(m: Material): string {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, [colours, art] = ART[m];
  c.width = c.height = 12;
  art.split('|').forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = ch === 'K' ? '#120d14' : colours[ch]; g.fillRect(x, y, 1, 1);
  }));
  return c.toDataURL();
}
/** Decorative: the material's name is always written beside it or in the row. */
export function icon(m: Material): string {
  if (!urls.has(m)) urls.set(m, draw(m));
  return `<img class="icon" src="${urls.get(m)}" alt="" width="24" height="24">`;
}
