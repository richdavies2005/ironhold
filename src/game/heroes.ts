/** Who you play as. Only for show: every character trains, earns and fights the same. */
const LIST = {
  bram: { male: 'Bram', female: 'Brenna', species: 'human' },
  oren: { male: 'Oren', female: 'Zuri', species: 'human' },
  jun: { male: 'Jun', female: 'Mei', species: 'human' },
  soren: { male: 'Soren', female: 'Astrid', species: 'human' },
  duo: { male: 'Rowan', female: 'Maeve', species: 'human' },
  tuck: { male: 'Tuck', female: 'Tansy', species: 'badger' },
  burl: { male: 'Burl', female: 'Hazel', species: 'bear' },
  fenn: { male: 'Fenn', female: 'Sable', species: 'wolf' },
  goldric: { male: 'Goldric', female: 'Saffra', species: 'lion' },
  angus: { male: 'Angus', female: 'Clover', species: 'highland bull' },
  skarn: { male: 'Skarn', female: 'Vesh', species: 'lizard' },
  gorm: { male: 'Gorm', female: 'Greta', species: 'orc' },
  hopkin: { male: 'Hopkin', female: 'Juniper', species: 'hare' },
};
export type HeroKind = keyof typeof LIST;
export type Sex = 'male' | 'female';
export const SEXES: Sex[] = ['male', 'female'];
/** A save is one of these too. */
export interface Who { hero: HeroKind; sex: Sex }
export const heroIds = Object.keys(LIST) as HeroKind[];
export const nameOf = (w: Who) => LIST[w.hero][w.sex];
export const speciesOf = (w: Who) => (w.hero === 'angus' && w.sex === 'female' ? 'highland cow' : LIST[w.hero].species);
/** Humans dye their hair. Everyone else dyes their fur, scales or skin. */
export const isHuman = (hero: HeroKind) => LIST[hero].species === 'human';
