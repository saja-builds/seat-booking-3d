// Event, venue tiers and seat map. Everything here is made up for the demo.

export const EVENT = {
  title: "Aurora Strings",
  subtitle: "Live in Concert",
  venue: "Lumen Hall",
  city: "Beirut",
  dateLong: "Friday, 12 March 2027",
  dateShort: "Fri 12 Mar 2027",
  time: "8:30 PM",
  doors: "7:30 PM",
  currency: "$",
};

// The point the seat rows curve around (a little behind the stage front).
export const CENTER = { x: 0, z: -3 };

export const TIERS = [
  { id: "front", name: "Front Rows", short: "Front", price: 150, color: "#d9a441",
    rStart: 9.0, rows: 5, depth: 0.95, y0: 0.05, rise: 0.14, spread: 48, sections: 3, firstNo: 101, soldRate: 0.8, floating: false },
  { id: "stalls", name: "Stalls", short: "Stalls", price: 70, color: "#6c9ee0",
    rStart: 14.5, rows: 12, depth: 0.95, y0: 0.5, rise: 0.32, spread: 60, sections: 5, firstNo: 201, soldRate: 0.62, floating: false },
  { id: "mezz", name: "Mezzanine", short: "Mezz", price: 45, color: "#6fb39a",
    rStart: 27.5, rows: 6, depth: 1.0, y0: 7.6, rise: 0.55, spread: 72, sections: 5, firstNo: 301, soldRate: 0.5, floating: true },
  { id: "balcony", name: "Balcony", short: "Balcony", price: 25, color: "#b48ec9",
    rStart: 34.5, rows: 7, depth: 1.0, y0: 13.6, rise: 0.6, spread: 78, sections: 6, firstNo: 401, soldRate: 0.42, floating: true },
];

const SEAT_GAP = 0.66; // space between seat centres along a row
const AISLE_DEG = 2.2; // gap between sections
const ROW_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DEG = Math.PI / 180;

// Small repeatable random generator, so the same seats are sold every time.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeatMap() {
  const rand = mulberry32(20270312);
  const seats = [];
  const sections = [];

  for (const tier of TIERS) {
    const total = 2 * tier.spread;
    const secW = (total - (tier.sections - 1) * AISLE_DEG) / tier.sections;
    for (let s = 0; s < tier.sections; s++) {
      // Sections are numbered left to right as seen from the audience.
      const a0 = -tier.spread + s * (secW + AISLE_DEG);
      const a1 = a0 + secW;
      const section = {
        id: String(tier.firstNo + s), tier, a0: a0 * DEG, a1: a1 * DEG,
        seats: [], left: 0, center: { x: 0, y: 0, z: 0 }, midAngle: ((a0 + a1) / 2) * DEG,
      };
      for (let r = 0; r < tier.rows; r++) {
        const radius = tier.rStart + r * tier.depth + tier.depth * 0.45;
        const y = tier.y0 + r * tier.rise;
        const arc = radius * secW * DEG;
        const n = Math.max(2, Math.floor(arc / SEAT_GAP));
        const step = (secW * DEG) / n;
        // a slow wave so sold seats come in natural clusters
        const wave = 0.18 * Math.sin(r * 1.7 + s * 2.3);
        for (let i = 0; i < n; i++) {
          const theta = a0 * DEG + step * (i + 0.5);
          const x = CENTER.x + radius * Math.sin(theta);
          const z = CENTER.z + radius * Math.cos(theta);
          const sold = rand() < tier.soldRate + wave;
          const seat = {
            index: seats.length, section, tier, row: ROW_LETTERS[r], rowIndex: r, number: i + 1,
            x, y, z, theta, sold,
          };
          seats.push(seat);
          section.seats.push(seat);
          if (!sold) section.left++;
          section.center.x += x; section.center.y += y; section.center.z += z;
        }
      }
      const k = section.seats.length;
      section.center.x /= k; section.center.y /= k; section.center.z /= k;
      sections.push(section);
    }
  }
  return { seats, sections };
}
