import type {
  ActivityEntry,
  MatchRecord,
  RecoveryCase,
  RecoveryStage,
  Report,
  StageState,
  VisualCharacteristic,
} from "@/lib/types";

export const campus = {
  name: "Harborline University",
  desk: "Campus lost and found",
  term: "Autumn term",
  shift: "8 Dec 2026",
};

function stage(
  label: string,
  detail: string,
  at: string,
  state: StageState,
): RecoveryStage {
  return { label, detail, at, state };
}

function trait(
  id: string,
  category: VisualCharacteristic["category"],
  label: string,
  detail: string,
  confidence: VisualCharacteristic["confidence"] = "confirmed",
  region?: string,
): VisualCharacteristic {
  return {
    id,
    category,
    label,
    detail,
    region,
    confidence,
    source: "image_analysis",
  };
}

export const reports: Report[] = [
  {
    id: "TRC-L-1850",
    kind: "lost",
    itemName: "Navy wool scarf",
    category: "Apparel",
    color: "Navy",
    brand: "Uniqlo",
    location: "Union steps",
    campusZoneId: "student-union",
    occurredOn: "2026-12-06",
    reporter: "Riley Quinn",
    status: "Open",
    marks: "Cream stripe at one end and a faint coffee stain",
    description: "Knitted navy Uniqlo wool scarf dropped near the Student Union steps.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1850-1", "unique_mark", "Cream stripe", "Single woven cream stripe near hem", "confirmed", "Lower end"),
      trait("t-1850-2", "unique_mark", "Faint coffee stain", "Light discoloration reported near stripe", "uncertain", "Lower end"),
    ],
  },
  {
    id: "TRC-F-0920",
    kind: "found",
    itemName: "Black compact umbrella",
    category: "Other",
    color: "Black",
    brand: "Unmarked",
    location: "Library West entrance",
    campusZoneId: "library-west",
    occurredOn: "2026-12-06",
    reporter: "R. Bennett, desk",
    status: "Open",
    marks: "One bent rib and a wooden handle",
    description: "Folding black umbrella found in the umbrella stand outside Library West.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0920-1", "unique_mark", "Bent canopy rib", "Slight bend on one metal rib", "confirmed", "Canopy frame"),
      trait("t-0920-2", "case", "Curved wooden handle", "Smooth light-grain wood grip", "confirmed", "Handle"),
    ],
  },
  {
    id: "TRC-F-0911",
    kind: "found",
    itemName: "Silver keyring with a blue fob",
    category: "Keys & access",
    color: "Silver and blue",
    brand: "Unmarked",
    location: "Recreation center, locker 214",
    campusZoneId: "rec-center",
    isSensitiveLocation: true,
    occurredOn: "2026-12-07",
    reporter: "R. Bennett, desk",
    status: "Matched",
    marks: "Blue fob engraved KERR 4B",
    description: "Two silver residence keys attached to an engraved blue plastic access fob.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0911-1", "unique_mark", "Engraved KERR 4B", "Deep stamped KERR 4B lettering on blue fob", "confirmed", "Fob face"),
    ],
  },
  {
    id: "TRC-F-0914",
    kind: "found",
    itemName: "Annotated biology notes",
    category: "Books & notes",
    color: "White paper",
    brand: "Unmarked",
    location: "Lecture hall C12",
    campusZoneId: "science-c12",
    occurredOn: "2026-12-06",
    reporter: "A. Shah, desk",
    status: "Open",
    marks: "Green binder clip. A name was written, then crossed out",
    description: "Stack of handwritten cell biology lecture sheets held by a green clip.",
    originalLanguage: "en",
  },
  {
    id: "TRC-L-1842",
    kind: "lost",
    itemName: "14-inch MacBook Pro",
    category: "Electronics",
    color: "Space black",
    brand: "Apple",
    location: "Library West, level 3",
    campusZoneId: "library-west",
    isSensitiveLocation: true,
    occurredOn: "2026-12-04",
    reporter: "Maya Chen",
    status: "In review",
    marks: "Chip on the left palm rest and sticker residue near the trackpad",
    description: "Space black 14-inch Apple MacBook Pro left on level 3 study area.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1842-1", "scratch", "Left palm-rest chip", "Small metallic edge chip on left palm rest", "confirmed", "Left palm rest"),
      trait("t-1842-2", "sticker", "Sticker residue near trackpad", "Faint adhesive rectangle next to trackpad", "uncertain", "Trackpad edge"),
    ],
  },
  {
    id: "TRC-F-0916",
    kind: "found",
    itemName: "14-inch MacBook Pro",
    category: "Electronics",
    color: "Space black",
    brand: "Apple",
    location: "Library West, carrel 3B",
    campusZoneId: "library-west",
    isSensitiveLocation: true,
    occurredOn: "2026-12-04",
    reporter: "A. Shah, desk",
    status: "In review",
    marks: "Chip on the left palm rest",
    description: "Space black 14-inch MacBook Pro turned in from Library West carrel 3B.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0916-1", "scratch", "Left palm-rest chip", "Distinct chip on the left palm-rest bevel", "confirmed", "Left palm rest"),
      trait("t-0916-2", "case", "No outer shell case", "Bare aluminum chassis without snap-on shell", "confirmed", "Lid & base"),
    ],
  },
  {
    id: "TRC-L-1833",
    kind: "lost",
    itemName: "Black commuter backpack",
    category: "Bags",
    color: "Black",
    brand: "Unmarked",
    location: "Engineering atrium",
    campusZoneId: "engineering-quad",
    occurredOn: "2026-12-04",
    reporter: "Jordan Hale",
    status: "In review",
    marks: "Frayed right strap. Orange pencil case in the front pocket",
    description: "Black matte commuter backpack with frayed right shoulder stitching.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1833-1", "unique_mark", "Frayed right strap", "Loose threading along right shoulder strap", "confirmed", "Right strap"),
      trait("t-1833-2", "case", "Front zip pocket", "Contains orange canvas pencil pouch", "uncertain", "Front pocket"),
    ],
  },
  {
    id: "TRC-F-0904",
    kind: "found",
    itemName: "Black commuter backpack",
    category: "Bags",
    color: "Black",
    brand: "Unmarked",
    location: "Engineering atrium bench",
    campusZoneId: "engineering-quad",
    occurredOn: "2026-12-04",
    reporter: "L. Okada, desk",
    status: "In review",
    marks: "Frayed right strap. The front pocket was left closed",
    description: "Black commuter pack left on a bench in the Engineering atrium.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0904-1", "unique_mark", "Frayed right strap", "Visible seam wear on the right shoulder strap", "confirmed", "Right strap"),
      trait("t-0904-2", "case", "Closed front pocket", "Exterior pocket zipped shut; contents uninspected", "uncertain", "Front pocket"),
    ],
  },
  {
    id: "TRC-L-1828",
    kind: "lost",
    itemName: "Residence keys on a blue fob",
    category: "Keys & access",
    color: "Silver and blue",
    brand: "Unmarked",
    location: "Recreation center",
    campusZoneId: "rec-center",
    isSensitiveLocation: true,
    occurredOn: "2026-12-03",
    reporter: "Sam Rivera",
    status: "Matched",
    marks: "Blue fob engraved KERR 4B, with two silver keys",
    description: "Two silver door keys on a blue engraved fob misplaced at the recreation center.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1828-1", "unique_mark", "Engraved KERR 4B", "KERR 4B stamped onto blue residence fob", "confirmed", "Fob face"),
    ],
  },
  {
    id: "TRC-L-1814",
    kind: "lost",
    itemName: "Tortoiseshell glasses",
    category: "Eyewear",
    color: "Tortoiseshell",
    brand: "Warby Parker",
    location: "Lecture hall C12",
    campusZoneId: "science-c12",
    occurredOn: "2026-12-03",
    reporter: "Alex Okonkwo",
    status: "In review",
    marks: "Round lenses and a loose right temple",
    description: "Warby Parker round tortoiseshell frames with slightly loose right hinge.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1814-1", "unique_mark", "Loose right temple", "Right arm hinge opens wider than left", "confirmed", "Right hinge"),
    ],
  },
  {
    id: "TRC-F-0898",
    kind: "found",
    itemName: "Tortoiseshell eyeglasses",
    category: "Eyewear",
    color: "Tortoiseshell",
    brand: "Warby Parker",
    location: "Lecture hall C12, row D",
    campusZoneId: "science-c12",
    occurredOn: "2026-12-03",
    reporter: "A. Shah, desk",
    status: "In review",
    marks: "Round lenses and a loose right temple",
    description: "Round tortoiseshell prescription glasses found under row D in C12.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0898-1", "unique_mark", "Loose right temple", "Right temple appears slightly slack", "uncertain", "Right hinge"),
    ],
  },
  {
    id: "TRC-L-1806",
    kind: "lost",
    itemName: "AirPods Pro in a sage case",
    category: "Electronics",
    color: "Sage",
    brand: "Apple",
    location: "Union food court",
    campusZoneId: "student-union",
    isSensitiveLocation: true,
    occurredOn: "2026-12-03",
    reporter: "Chris Adeyemi",
    status: "Open",
    marks: "Sage silicone case with a small star scratched on the lid",
    description: "Apple AirPods Pro charging case inside a matte sage silicone sleeve.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1806-1", "case", "Sage silicone sleeve", "Matte sage green rubberized outer sleeve", "confirmed", "Outer shell"),
      trait("t-1806-2", "scratch", "Star scratch on lid", "Small etched star shape on top lid", "confirmed", "Top lid"),
    ],
  },
  {
    id: "TRC-F-0884",
    kind: "found",
    itemName: "White earbud case",
    category: "Electronics",
    color: "White",
    brand: "Apple",
    location: "Union lost-property bin",
    campusZoneId: "student-union",
    isSensitiveLocation: true,
    occurredOn: "2026-12-03",
    reporter: "L. Okada, desk",
    status: "Open",
    marks: "Plain white case with no mark on the lid",
    description: "Bare glossy white Apple charging case without silicone sleeve.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0884-1", "case", "Unprotected white case", "Glossy white plastic shell, no silicone sleeve", "confirmed", "Outer shell"),
    ],
  },
  {
    id: "TRC-L-1820",
    kind: "lost",
    itemName: "Student ID card",
    category: "IDs & cards",
    color: "Harborline blue",
    brand: "Harborline University",
    location: "Quad fountain",
    campusZoneId: "kerr-hall",
    isSensitiveLocation: true,
    occurredOn: "2026-12-02",
    reporter: "Priya Nair",
    status: "Returned",
    marks: "Photo card for Priya Nair with a cracked lower corner",
    description: "Harborline University student photo ID card with cracked lower-right plastic.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1820-1", "crack", "Cracked lower corner", "Diagonal fracture on lower corner laminate", "confirmed", "Lower-right corner"),
    ],
  },
  {
    id: "TRC-F-0899",
    kind: "found",
    itemName: "Student ID card",
    category: "IDs & cards",
    color: "Harborline blue",
    brand: "Harborline University",
    location: "Kerr Hall lobby",
    campusZoneId: "kerr-hall",
    isSensitiveLocation: true,
    occurredOn: "2026-12-02",
    reporter: "A. Shah, desk",
    status: "Returned",
    marks: "Name Priya Nair and a cracked lower corner",
    description: "Harborline student card turned in at Kerr Hall front desk.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0899-1", "crack", "Cracked lower corner", "Split corner laminate matching report", "confirmed", "Lower-right corner"),
    ],
  },
  {
    id: "TRC-F-0872",
    kind: "found",
    itemName: "Silver metal water bottle",
    category: "Bottles & drinkware",
    color: "Silver",
    brand: "Unmarked",
    location: "Gym foyer",
    campusZoneId: "rec-center",
    occurredOn: "2026-12-02",
    reporter: "R. Bennett, desk",
    status: "Open",
    marks: "Scratched base and no logo",
    description: "Brushed stainless steel water bottle left near the gym foyer water fountain.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0872-1", "scratch", "Scratched base rim", "Circular scuffing around bottom edge", "confirmed", "Base"),
    ],
  },
  {
    id: "TRC-L-1811",
    kind: "lost",
    itemName: "TI-84 Plus calculator",
    category: "Electronics",
    color: "Black",
    brand: "Texas Instruments",
    location: "Chemistry lab B",
    campusZoneId: "engineering-quad",
    isSensitiveLocation: true,
    occurredOn: "2026-12-01",
    reporter: "Alex Okonkwo",
    status: "Open",
    marks: "Faded lab sticker on the back. Slide cover missing",
    description: "Black Texas Instruments TI-84 Plus graphing calculator without front slide cover.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1811-1", "sticker", "Faded lab sticker", "Peeling white calibration sticker on rear", "confirmed", "Rear shell"),
    ],
  },
  {
    id: "TRC-L-1788",
    kind: "lost",
    itemName: "Matte blue bike helmet",
    category: "Other",
    color: "Blue",
    brand: "Giro",
    location: "Recreation center bike rack",
    campusZoneId: "rec-center",
    occurredOn: "2026-11-30",
    reporter: "Sam Rivera",
    status: "Open",
    marks: "Crack on the rear vent and white tape on the strap",
    description: "Giro matte blue cycling helmet with rear vent crack and white medical tape on strap.",
    originalLanguage: "en",
    flaggedSuspicious: true,
    suspiciousReason: "Duplicate-style high-value claim pattern flagged for desk review.",
    imageCharacteristics: [
      trait("t-1788-1", "crack", "Rear vent crack", "Hairline shell crack near rear exhaust vent", "confirmed", "Rear vent"),
      trait("t-1788-2", "sticker", "White strap tape", "Wrapped white tape near left chin buckle", "confirmed", "Chin strap"),
    ],
  },
  {
    id: "TRC-L-1794",
    kind: "lost",
    itemName: "32oz Hydro Flask",
    category: "Bottles & drinkware",
    color: "Sage",
    brand: "Hydro Flask",
    location: "College Avenue bus stop",
    campusZoneId: "college-ave",
    occurredOn: "2026-11-28",
    reporter: "Noel Park",
    status: "Returned",
    marks: "Dent under the logo and a black paracord loop",
    description: "Sage green 32oz wide-mouth Hydro Flask with dent below emblem.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-1794-1", "unique_mark", "Dent under logo", "Quarter-sized indentation under hiker emblem", "confirmed", "Front lower"),
      trait("t-1794-2", "case", "Black paracord loop", "Woven black paracord carry handle", "confirmed", "Cap collar"),
    ],
  },
  {
    id: "TRC-F-0860",
    kind: "found",
    itemName: "32oz Hydro Flask",
    category: "Bottles & drinkware",
    color: "Sage",
    brand: "Hydro Flask",
    location: "Music building, practice room 2",
    campusZoneId: "music-hall",
    occurredOn: "2026-11-28",
    reporter: "L. Okada, desk",
    status: "Returned",
    marks: "Dent under the logo and a black paracord loop",
    description: "Sage 32oz Hydro Flask turned in from Music building practice room 2.",
    originalLanguage: "en",
    imageCharacteristics: [
      trait("t-0860-1", "unique_mark", "Dent under logo", "Visible circular dent beneath logo", "confirmed", "Front lower"),
      trait("t-0860-2", "case", "Black paracord loop", "Black paracord ring secured under lid", "confirmed", "Cap collar"),
    ],
  },
];

export const matches: MatchRecord[] = [
  {
    id: "M-441",
    lostId: "TRC-L-1842",
    foundId: "TRC-F-0916",
    alignment: 91,
    status: "Needs review",
    shared: ["14-inch laptop", "Space black", "Library West", "Chip on the left palm rest"],
    note: "Both filings describe the same chip on the left palm rest and the same afternoon in Library West. The laptop stays in bin LW-14 until Maya Chen sends proof.",
    recordedAt: "4 Dec 2026 · 16:05",
  },
  {
    id: "M-438",
    lostId: "TRC-L-1833",
    foundId: "TRC-F-0904",
    alignment: 84,
    status: "Awaiting claimant",
    shared: ["Black commuter backpack", "Frayed right strap", "Engineering atrium", "4 Dec 2026"],
    note: "The lost report mentions an orange pencil case. The found pocket was left closed, so that detail is still unchecked.",
    recordedAt: "4 Dec 2026 · 17:40",
  },
  {
    id: "M-432",
    lostId: "TRC-L-1828",
    foundId: "TRC-F-0911",
    alignment: 93,
    status: "Cleared",
    shared: ["Blue fob", "Engraving KERR 4B", "Two silver keys", "Recreation center"],
    note: "Sam Rivera named the engraving KERR 4B before the keys were taken off the shelf.",
    recordedAt: "8 Dec 2026 · 08:40",
  },
  {
    id: "M-429",
    lostId: "TRC-L-1814",
    foundId: "TRC-F-0898",
    alignment: 76,
    status: "Needs review",
    shared: ["Tortoiseshell", "Round lenses", "Loose right temple", "Lecture hall C12"],
    note: "Place and frame agree. The desk is waiting on a photo that shows the loose temple.",
    recordedAt: "3 Dec 2026 · 18:25",
    disputed: true,
    disputeReason: "Secondary claimant asked desk to verify prescription lens curvature before clearance.",
  },
  {
    id: "M-421",
    lostId: "TRC-L-1806",
    foundId: "TRC-F-0884",
    alignment: 41,
    status: "Declined",
    shared: ["Earbud case", "Union", "3 Dec 2026"],
    note: "Color does not agree. The lost report describes a sage case with a star on the lid. The found case is plain white.",
    recordedAt: "3 Dec 2026 · 19:00",
  },
  {
    id: "M-417",
    lostId: "TRC-L-1820",
    foundId: "TRC-F-0899",
    alignment: 97,
    status: "Cleared",
    shared: ["Name Priya Nair", "Cracked lower corner", "Harborline blue"],
    note: "The card text matched the claimant. Returned at the Kerr Hall desk on 2 Dec.",
    recordedAt: "2 Dec 2026 · 15:10",
  },
  {
    id: "M-402",
    lostId: "TRC-L-1794",
    foundId: "TRC-F-0860",
    alignment: 90,
    status: "Cleared",
    shared: ["32oz", "Sage", "Hydro Flask", "Dent under the logo", "Black paracord"],
    note: "Noel Park described the dent and the paracord. Returned on 29 Nov.",
    recordedAt: "28 Nov 2026 · 13:15",
  },
];

export const recoveryCases: RecoveryCase[] = [
  {
    id: "R-198",
    matchId: "M-432",
    itemName: "Residence keys on a blue fob",
    claimant: "Sam Rivera",
    current: "Handoff scheduled",
    place: "Campus desk, Kerr Hall lobby",
    window: "8 Dec 2026 · 16:00–17:00",
    stages: [
      stage("Report filed", "Sam Rivera reported the keys missing from the recreation center.", "3 Dec 2026 · 19:12", "done"),
      stage("Comparison recorded", "Found keys from locker 214 share the blue fob and the engraving KERR 4B.", "8 Dec 2026 · 08:40", "done"),
      stage("Ownership review", "Sam named the engraving before the keys left the shelf.", "8 Dec 2026 · 10:40", "done"),
      stage("Handoff scheduled", "Collection window set at the Kerr Hall desk.", "8 Dec 2026 · 11:15", "current"),
      stage("Returned", "Waiting for collection.", "", "upcoming"),
    ],
  },
  {
    id: "R-191",
    matchId: "M-438",
    itemName: "Black commuter backpack",
    claimant: "Jordan Hale",
    current: "Ownership review",
    place: "Campus desk, shelf B",
    window: "",
    stages: [
      stage("Report filed", "Jordan Hale last saw the backpack in the Engineering atrium.", "4 Dec 2026 · 15:05", "done"),
      stage("Comparison recorded", "A black backpack with a frayed right strap was turned in from the same atrium.", "4 Dec 2026 · 17:40", "done"),
      stage("Ownership review", "Waiting on Jordan to describe the closed front pocket.", "5 Dec 2026 · 09:10", "current"),
      stage("Handoff scheduled", "No collection window until the pocket detail is confirmed.", "", "upcoming"),
      stage("Returned", "The backpack is still on shelf B.", "", "upcoming"),
    ],
  },
  {
    id: "R-188",
    matchId: "M-429",
    itemName: "Tortoiseshell glasses",
    claimant: "Alex Okonkwo",
    current: "Comparison recorded",
    place: "Campus desk, shelf A",
    window: "",
    stages: [
      stage("Report filed", "Alex Okonkwo left the glasses in lecture hall C12.", "3 Dec 2026 · 12:40", "done"),
      stage("Comparison recorded", "Frame, lens shape, and hall agree. A photo of the loose temple is still outstanding.", "3 Dec 2026 · 18:25", "current"),
      stage("Ownership review", "Not started.", "", "upcoming"),
      stage("Handoff scheduled", "Not scheduled.", "", "upcoming"),
      stage("Returned", "The glasses stay on shelf A.", "", "upcoming"),
    ],
  },
  {
    id: "R-186",
    matchId: "M-441",
    itemName: "14-inch MacBook Pro",
    claimant: "Maya Chen",
    current: "Comparison recorded",
    place: "Bin LW-14",
    window: "",
    stages: [
      stage("Report filed", "Maya Chen last used the laptop on Library West, level 3.", "4 Dec 2026 · 14:10", "done"),
      stage("Comparison recorded", "A space-black 14-inch MacBook with the same palm-rest chip was found in carrel 3B.", "4 Dec 2026 · 16:05", "current"),
      stage("Ownership review", "Waiting on proof from Maya. The laptop has not been opened.", "", "upcoming"),
      stage("Handoff scheduled", "Not scheduled.", "", "upcoming"),
      stage("Returned", "Still in bin LW-14.", "", "upcoming"),
    ],
  },
  {
    id: "R-204",
    matchId: "M-417",
    itemName: "Student ID card",
    claimant: "Priya Nair",
    current: "Returned",
    place: "Kerr Hall lobby",
    window: "",
    handoverCompletedAt: "2026-12-02T15:10:00.000Z",
    handoverVerifiedBy: "A. Shah, desk",
    stages: [
      stage("Report filed", "Priya Nair lost the card near the quad fountain.", "2 Dec 2026 · 11:05", "done"),
      stage("Comparison recorded", "The found card carries the same name and cracked corner.", "2 Dec 2026 · 13:20", "done"),
      stage("Ownership review", "Priya presented a second photo ID at the desk.", "2 Dec 2026 · 15:02", "done"),
      stage("Handoff scheduled", "Same-day collection at Kerr Hall.", "2 Dec 2026 · 15:08", "done"),
      stage("Returned", "Card handed to Priya Nair.", "2 Dec 2026 · 15:10", "done"),
    ],
  },
  {
    id: "R-176",
    matchId: "M-402",
    itemName: "32oz Hydro Flask",
    claimant: "Noel Park",
    current: "Returned",
    place: "Music building desk",
    window: "",
    handoverCompletedAt: "2026-11-29T16:05:00.000Z",
    handoverVerifiedBy: "L. Okada, desk",
    stages: [
      stage("Report filed", "Noel Park left the flask at the College Avenue bus stop.", "28 Nov 2026 · 09:40", "done"),
      stage("Comparison recorded", "Sage 32oz flask with the same dent and paracord.", "28 Nov 2026 · 13:15", "done"),
      stage("Ownership review", "Noel described the dent under the logo.", "29 Nov 2026 · 10:12", "done"),
      stage("Handoff scheduled", "Collection at the music building desk.", "29 Nov 2026 · 10:20", "done"),
      stage("Returned", "Flask handed to Noel Park.", "29 Nov 2026 · 16:05", "done"),
    ],
  },
];

export const activity: ActivityEntry[] = [
  {
    time: "11:15",
    actor: "Recovery agent",
    detail:
      "Set the collection window for R-198. Blue-fob keys, Kerr Hall lobby, 16:00–17:00 today.",
  },
  {
    time: "10:40",
    actor: "Ownership agent",
    detail:
      "Cleared M-432 after Sam Rivera named the engraving KERR 4B. The keys stayed on the shelf until then.",
  },
  {
    time: "09:55",
    actor: "Intake agent",
    detail:
      "Left a follow-up on M-441. Maya Chen has not sent proof. The laptop remains in bin LW-14.",
  },
  {
    time: "09:20",
    actor: "Comparison agent",
    detail:
      "Kept M-429 open. Shared traits: tortoiseshell, round lenses, lecture hall C12. Still waiting on a photo of the loose temple.",
  },
  {
    time: "09:05",
    actor: "Ownership agent",
    detail:
      "M-438 is still awaiting Jordan Hale. The backpack pocket on shelf B stays closed.",
  },
  {
    time: "08:30",
    actor: "Intake agent",
    detail:
      "Morning shift opened with 3 pairs that still need a person and 2 returns already closed in this file.",
  },
];

const reportsById = new Map(reports.map((report) => [report.id, report]));

export function getReport(id: string) {
  const report = reportsById.get(id);
  if (!report) {
    throw new Error(`Unknown report ${id}`);
  }
  return report;
}

export function getMatch(id: string) {
  const match = matches.find((entry) => entry.id === id);
  if (!match) {
    throw new Error(`Unknown match ${id}`);
  }
  return match;
}

export function getRecovery(id: string) {
  const entry = recoveryCases.find((item) => item.id === id);
  if (!entry) {
    throw new Error(`Unknown recovery ${id}`);
  }
  return entry;
}

export function recoveryForMatch(matchId: string) {
  return recoveryCases.find((entry) => entry.matchId === matchId);
}

export function latestReports(limit = 8) {
  return [...reports]
    .sort((a, b) => {
      if (a.occurredOn === b.occurredOn) {
        return a.id < b.id ? 1 : -1;
      }
      return a.occurredOn < b.occurredOn ? 1 : -1;
    })
    .slice(0, limit);
}

export function categoryCounts() {
  const totals = new Map<string, number>();
  for (const report of reports) {
    totals.set(report.category, (totals.get(report.category) ?? 0) + 1);
  }
  return [...totals.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export const deskTotals = {
  total: reports.length,
  lost: reports.filter((report) => report.kind === "lost").length,
  found: reports.filter((report) => report.kind === "found").length,
  potentialMatches: matches.filter(
    (match) => match.status === "Needs review" || match.status === "Awaiting claimant",
  ).length,
  returned: recoveryCases.filter((entry) => entry.current === "Returned").length,
};
