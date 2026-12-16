// Game design data: crew, abilities, milestones, trucks, outfits, events and the boss' vague requests.

export const DEBT_TOTAL = 1000000;
export const BOSS_CUT = 0.6;

export const CREW = {
  gus: { name: 'Gus', role: 'BRUISER', ability: 'shove', strength: 95, speed: 0.92, size: 3, license: 'valid', cost: 0, color: '#e74c3c',
    bio: 'Lifts fridges for fun. Cried at a puppet show once.', abilityDesc: 'SHOVE: blasts everything in front of him. Carries the heavy stuff.' },
  tina: { name: 'Tina', role: 'LOCKSMITH', ability: 'pick', strength: 35, speed: 1.12, size: 1, license: 'none', cost: 0, color: '#f5c33b',
    bio: 'Picked her first lock at age four. It was a fridge.', abilityDesc: 'PICK: opens locks 3x faster. Q instantly cracks the door you aim at.' },
  benny: { name: 'Benny', role: 'PACKER', ability: 'pack', strength: 60, speed: 1.0, size: 2, license: 'expired', cost: 12000, unlock: 1, color: '#c68b62',
    bio: 'Bubble wrap is his love language.', abilityDesc: 'PACK: Q boxes up the item you hold or aim at. Packed loot never breaks.' },
  marv: { name: 'Marv', role: 'WRECKER', ability: 'charge', strength: 85, speed: 0.95, size: 3, license: 'valid', cost: 28000, unlock: 3, color: '#2c2c2c',
    bio: 'Doors are just suggestions.', abilityDesc: 'CHARGE: Q rams forward, smashing doors, windows and guards.' },
  lola: { name: 'Lola', role: 'FUMIGATOR', ability: 'gas', strength: 45, speed: 1.05, size: 2, license: 'valid', cost: 42000, unlock: 5, color: '#7a3a9a',
    bio: 'Former perfume tester. Got fired. Kept the "perfume".', abilityDesc: 'STINK BOMB: Q releases sleepy gas. Guards and grannies take a nap.' },
  zippy: { name: 'Zippy', role: 'SPRINTER', ability: 'dash', strength: 40, speed: 1.3, size: 1, license: 'none', cost: 60000, unlock: 7, color: '#2ecc71',
    bio: 'Has never once walked. Not even at a funeral.', abilityDesc: 'DASH: Q bursts forward. Runs silently and fastest of all.' },
  sal: { name: 'Sal', role: 'STEEPLEJACK', ability: 'grapple', strength: 55, speed: 1.05, size: 4, license: 'expired', cost: 80000, unlock: 8, color: '#3a8ad8',
    bio: 'Lives on rooftops. Visits the ground on weekends.', abilityDesc: 'GRAPPLE: Q zips to whatever surface you aim at.' },
  doc: { name: 'Doc', role: 'TECHIE', ability: 'emp', strength: 40, speed: 0.95, size: 2, license: 'valid', cost: 100000, unlock: 9, color: '#6fa8d8',
    bio: 'Built a robot butler. It quit.', abilityDesc: 'EMP: Q fries cameras, lasers and alarms nearby for 30 seconds.' },
};
export const CREW_ORDER = ['gus', 'tina', 'benny', 'marv', 'lola', 'zippy', 'sal', 'doc'];
export const ABILITY_CD = { shove: 3, pick: 25, pack: 2, charge: 6, gas: 22, dash: 3.5, grapple: 4, emp: 35 };

export const MILESTONES = [
  { at: 15000, title: 'MAIN STREET', desc: 'QuickBuy, Rewind Video, Suds & Duds and Cluckin\' Bucket are open for business.', unlock: { district: 'main', recruit: 'benny' } },
  { at: 40000, title: 'THE FLATBED', desc: 'A bigger truck is available at the workbench.', unlock: { truck: 1 } },
  { at: 80000, title: 'MARV THE WRECKER', desc: 'A new recruit is waiting on the lineup board.', unlock: { recruit: 'marv' } },
  { at: 130000, title: 'UPTOWN', desc: 'Strike City Bowling and the DMV. Fancy.', unlock: { district: 'uptown' } },
  { at: 200000, title: 'LOLA THE FUMIGATOR', desc: 'She brings the stink.', unlock: { recruit: 'lola' } },
  { at: 300000, title: 'THE BIG MOVER', desc: 'The biggest truck in Millbrook. Room for a sofa. Or three.', unlock: { truck: 2 } },
  { at: 420000, title: 'ZIPPY THE SPRINTER', desc: 'Faster than a dropped ice cream.', unlock: { recruit: 'zippy' } },
  { at: 560000, title: 'SAL THE STEEPLEJACK', desc: 'Rooftop access granted.', unlock: { recruit: 'sal' } },
  { at: 720000, title: 'DOC THE TECHIE', desc: 'Cameras? What cameras?', unlock: { recruit: 'doc' } },
  { at: 1000000, title: 'THE TAKEOVER', desc: 'Debt paid. Now steal the Golden Throne and become the boss.', unlock: { takeover: true } },
];

export const TRUCKS = [
  { name: 'Rusty Pickup', bedL: 1.9, bedW: 1.62, side: 0.45, cabL: 1.7, power: 1.0, cost: 0 },
  { name: 'The Flatbed', bedL: 2.9, bedW: 1.9, side: 0.6, cabL: 1.8, power: 1.15, cost: 25000 },
  { name: 'The Big Mover', bedL: 3.9, bedW: 2.15, side: 0.95, cabL: 1.9, power: 1.3, cost: 70000 },
  { name: 'The Golden Hauler', bedL: 3.9, bedW: 2.15, side: 0.95, cabL: 1.9, power: 1.6, cost: 0, gold: true },
];
export const TRUCK_COLORS = [0xd63031, 0x27ae60, 0xff5fa8, 0x2e86c1, 0xf1c40f, 0x8e44ad, 0xe67e22, 0x1e1e26, 0xf4f0e6];
export const UPGRADES = {
  engine: { name: 'Hot-Rod Engine', costs: [6000, 15000, 32000], desc: 'Faster truck.' },
  springs: { name: 'Pillow Suspension', costs: [5000, 12000, 26000], desc: 'Bumpy roads hurt loot less.' },
  horn: { name: 'La Cucaracha Horn', costs: [1500], desc: 'Absolutely essential.' },
};

// '80s outfits: palette swaps on each crew member
export const OUTFITS = [
  { name: 'Classic', cost: 0 },
  { name: 'Neon Aerobics', cost: 3000, top: 0xff4fa8, bottom: 0x2adfe0, hat: 0xf8f040 },
  { name: 'Miami Nights', cost: 4500, top: 0xf4f0e6, bottom: 0x7ad0e0, hat: 0xff8ab0 },
  { name: 'Tracksuit Royale', cost: 6000, top: 0x7a3ac8, bottom: 0x7a3ac8, hat: 0xf3c33f },
  { name: 'Synth Wave', cost: 8000, top: 0x2a2a4a, bottom: 0xff5fa8, hat: 0x5fe0ff },
  { name: 'Gold Rush', cost: 25000, top: 0xf3c33f, bottom: 0x2a2a2a, hat: 0xf3c33f },
];

export const DISTRICTS = { suburbs: 'Suburbs', main: 'Main Street', uptown: 'Uptown', mansion: 'Mansion Hill' };

// how the boss phrases tags (deliberately vague)
export const TAG_WORDS = {
  shiny: ['something shiny', 'stuff that sparkles', 'something my reflection looks good in'],
  bathroom: ['bathroom stuff', 'something from a bathroom, don\'t ask'],
  porcelain: ['something porcelain', 'that fancy white clay stuff'],
  big: ['something BIG', 'a real chunky boy'],
  cute: ['something cute', 'stuff that makes me go "awww"'],
  fancy: ['something fancy', 'classy stuff, like me'],
  antique: ['something old', 'antiques, the dustier the better'],
  electronics: ['electronics', 'stuff with buttons', 'beep-boop stuff'],
  music: ['something musical', 'stuff that goes "dooo-wop"'],
  food: ['snacks', 'food, I\'m starving'],
  money: ['money', 'cold hard cash', 'the green stuff'],
  '80s': ['something totally radical', 'tubular stuff'],
  garden: ['garden stuff', 'lawn decorations'],
  sports: ['sporty stuff', 'something athletic'],
  home: ['home stuff', 'furniture-y things'],
  weird: ['something weird', 'stuff nobody understands'],
  art: ['art', 'culture, ya know, paintings and junk'],
  comfy: ['something comfy', 'a place to sit my royal behind'],
  movies: ['movies', 'tapes, the ones with the stories'],
  party: ['party stuff', 'something for my birthday'],
};
export const BOSS_OPENERS = [
  "Listen up, ya bunch of rascals.",
  "It's me. Your favorite creditor.",
  "Ah, my little pudding cups!",
  "Rise and shine, it's crime time.",
  "You still owe me. Never forget it.",
  "I had a dream last night. A beautiful dream.",
];
export const BOSS_CLOSERS = [
  "Don't break nothin'. Capisce?",
  "And if it ain't in the truck, it don't count!",
  "Chop chop. My patience is a lollipop: it gets smaller.",
  "Make Papa Pudding proud.",
  "Do it quiet. Or do it loud. Just do it!",
];

export const EVENTS = [
  { id: 'lucky', title: 'LUCKY NIGHT', desc: 'Everything is worth 50% more tonight!', icon: '🍀' },
  { id: 'goldgnome', title: 'GOLDEN GNOME', desc: 'Word is a solid gold gnome is hiding nearby...', icon: '✨' },
  { id: 'sleepy', title: 'SLEEPY SECURITY', desc: 'The guards had a big lunch. They can barely keep their eyes open.', icon: '💤' },
  { id: 'powercut', title: 'POWER CUT', desc: 'Lights, cameras and alarms are OFF. Spooky.', icon: '⚡' },
  { id: 'disco', title: 'DISCO FEVER', desc: 'Someone hit play. Guards can\'t stop dancing!', icon: '🪩' },
  { id: 'granny', title: 'GRANNY INSOMNIA', desc: 'Granny Mabel is awake... and she has her cane.', icon: '👵', sites: ['granny'] },
  { id: 'bingo', title: 'BINGO NIGHT', desc: 'Granny is out at bingo. The cottage is all yours.', icon: '🎱', sites: ['granny'] },
  { id: 'donut', title: 'DONUT BREAK', desc: 'The guards are gathered around a box of donuts.', icon: '🍩' },
  { id: 'heat', title: 'COPS ON PATROL', desc: 'Extra police in town. Heat rises faster.', icon: '🚨' },
  { id: 'mindchange', title: 'BOSS CHANGED HIS MIND', desc: 'Mid-job phone call: the Don wants something else too!', icon: '📞' },
];
