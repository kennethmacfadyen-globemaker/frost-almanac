/* The Frost Almanac — crop timing database.
 * Every activity window is anchored to YOUR frost dates:
 *   ref "L" = last spring frost, ref "F" = first autumn frost. w = offset in weeks.
 * Activity types: si = sow indoors, so = sow outdoors, po = plant out, h = harvest.
 * Offsets follow mainstream temperate-garden guidance (RHS-style); they are
 * starting points, not gospel — microclimates matter.
 */
var CROPS = [
  { name: "Tomatoes", group: "Fruiting", free: true, acts: [
    { t: "si", from: ["L", -8], to: ["L", -6] }, { t: "po", from: ["L", 0], to: ["L", 2] },
    { t: "h", from: ["L", 12], to: ["F", 0] } ],
    note: "Pinch out side shoots on cordons; feed weekly once the first truss sets." },
  { name: "Chillies & peppers", group: "Fruiting", acts: [
    { t: "si", from: ["L", -10], to: ["L", -8] }, { t: "po", from: ["L", 1], to: ["L", 3] },
    { t: "h", from: ["L", 14], to: ["F", 0] } ],
    note: "Slow starters — the earliest sowing of the year. Warmth beats haste." },
  { name: "Aubergines", group: "Fruiting", acts: [
    { t: "si", from: ["L", -10], to: ["L", -8] }, { t: "po", from: ["L", 1], to: ["L", 3] },
    { t: "h", from: ["L", 16], to: ["F", 0] } ],
    note: "Needs the longest, warmest season of the fruiting crops." },
  { name: "Cucumbers", group: "Fruiting", acts: [
    { t: "si", from: ["L", -4], to: ["L", -2] }, { t: "po", from: ["L", 1], to: ["L", 3] },
    { t: "h", from: ["L", 9], to: ["F", -2] } ],
    note: "Sow late, grow fast. Never let the roots chill." },
  { name: "Courgettes", group: "Fruiting", free: true, acts: [
    { t: "si", from: ["L", -4], to: ["L", -2] }, { t: "so", from: ["L", 1], to: ["L", 2] },
    { t: "po", from: ["L", 1], to: ["L", 3] }, { t: "h", from: ["L", 9], to: ["F", 0] } ],
    note: "Two plants feed a family. Three plants feed the neighbourhood." },
  { name: "Pumpkins & squash", group: "Fruiting", acts: [
    { t: "si", from: ["L", -4], to: ["L", -2] }, { t: "po", from: ["L", 1], to: ["L", 3] },
    { t: "h", from: ["L", 18], to: ["F", 1] } ],
    note: "Cure fruits in the sun after cutting; they'll keep till spring." },
  { name: "Sweetcorn", group: "Fruiting", acts: [
    { t: "si", from: ["L", -3], to: ["L", -1] }, { t: "po", from: ["L", 1], to: ["L", 2] },
    { t: "h", from: ["L", 13], to: ["L", 17] } ],
    note: "Plant in blocks, not rows — corn is wind-pollinated." },
  { name: "Runner beans", group: "Legumes", free: true, acts: [
    { t: "si", from: ["L", -3], to: ["L", -1] }, { t: "so", from: ["L", 1], to: ["L", 3] },
    { t: "h", from: ["L", 11], to: ["F", 0] } ],
    note: "Pick every other day once they start — they will not wait." },
  { name: "French beans", group: "Legumes", acts: [
    { t: "si", from: ["L", -3], to: ["L", -1] }, { t: "so", from: ["L", 1], to: ["L", 4] },
    { t: "h", from: ["L", 10], to: ["L", 17] } ],
    note: "Succession-sow every three weeks for a steady picking." },
  { name: "Peas", group: "Legumes", free: true, hardy: true, acts: [
    { t: "so", from: ["L", -6], to: ["L", 4] }, { t: "h", from: ["L", 7], to: ["L", 15] } ],
    note: "Hardy — sow while frost still threatens. Mice adore the seed; net it." },
  { name: "Broad beans", group: "Legumes", hardy: true, acts: [
    { t: "so", from: ["L", -10], to: ["L", -4] }, { t: "h", from: ["L", 5], to: ["L", 11] } ],
    note: "The first bean of the year. Autumn sowings overwinter in mild gardens." },
  { name: "First early potatoes", group: "Roots", acts: [
    { t: "po", from: ["L", -6], to: ["L", -4] }, { t: "h", from: ["L", 10], to: ["L", 14] } ],
    note: "Chit on a cool windowsill from late winter. Earth up against late frosts." },
  { name: "Maincrop potatoes", group: "Roots", acts: [
    { t: "po", from: ["L", -4], to: ["L", -2] }, { t: "h", from: ["L", 17], to: ["L", 23] } ],
    note: "Cut haulms two weeks before lifting to set the skins for storage." },
  { name: "Carrots", group: "Roots", free: true, hardy: true, acts: [
    { t: "so", from: ["L", -4], to: ["L", 8] }, { t: "h", from: ["L", 9], to: ["F", 4] } ],
    note: "Sow thinly and never transplant. Fleece against carrot fly." },
  { name: "Beetroot", group: "Roots", hardy: true, acts: [
    { t: "so", from: ["L", -4], to: ["L", 8] }, { t: "h", from: ["L", 9], to: ["F", 2] } ],
    note: "Each 'seed' is a cluster — thin to one seedling for fat roots." },
  { name: "Parsnips", group: "Roots", hardy: true, acts: [
    { t: "so", from: ["L", -6], to: ["L", -2] }, { t: "h", from: ["F", -2], to: ["F", 8] } ],
    note: "Slow to germinate; always use fresh seed. Sweeter after the first frost." },
  { name: "Radishes", group: "Roots", hardy: true, acts: [
    { t: "so", from: ["L", -6], to: ["L", 14] }, { t: "h", from: ["L", -2], to: ["L", 17] } ],
    note: "Seed to salad in four weeks — the impatient gardener's reward." },
  { name: "Lettuce", group: "Leaves", free: true, hardy: true, acts: [
    { t: "si", from: ["L", -8], to: ["L", -6] }, { t: "so", from: ["L", -4], to: ["L", 12] },
    { t: "h", from: ["L", 2], to: ["L", 17] } ],
    note: "Bolts in high summer heat — switch to shadier spots by midsummer." },
  { name: "Spinach", group: "Leaves", hardy: true, acts: [
    { t: "so", from: ["L", -6], to: ["L", 2] }, { t: "h", from: ["L", 2], to: ["L", 11] } ],
    note: "Spring and autumn crop; summer sowings bolt before they fatten." },
  { name: "Chard", group: "Leaves", hardy: true, acts: [
    { t: "so", from: ["L", -2], to: ["L", 6] }, { t: "h", from: ["L", 7], to: ["F", 6] } ],
    note: "Cut-and-come-again through summer and deep into autumn." },
  { name: "Kale", group: "Brassicas", hardy: true, acts: [
    { t: "si", from: ["L", 4], to: ["L", 8] }, { t: "po", from: ["L", 9], to: ["L", 13] },
    { t: "h", from: ["F", -4], to: ["F", 16] } ],
    note: "Sown in early summer, eaten all winter. Frost sweetens the leaves." },
  { name: "Summer cabbage", group: "Brassicas", acts: [
    { t: "si", from: ["L", -8], to: ["L", -6] }, { t: "po", from: ["L", -2], to: ["L", 2] },
    { t: "h", from: ["L", 13], to: ["L", 19] } ],
    note: "Firm the soil hard when planting — cabbages like a fight." },
  { name: "Sprouting broccoli", group: "Brassicas", hardy: true, acts: [
    { t: "si", from: ["L", 2], to: ["L", 6] }, { t: "po", from: ["L", 9], to: ["L", 11] },
    { t: "h", from: ["F", 20], to: ["F", 30] } ],
    note: "The long game: sown one spring, picked the next. Worth every week." },
  { name: "Cauliflower", group: "Brassicas", acts: [
    { t: "si", from: ["L", -6], to: ["L", -4] }, { t: "po", from: ["L", 0], to: ["L", 4] },
    { t: "h", from: ["L", 15], to: ["L", 21] } ],
    note: "The diva of the brassicas — any check to growth and it sulks." },
  { name: "Leeks", group: "Alliums", hardy: true, acts: [
    { t: "si", from: ["L", -8], to: ["L", -6] }, { t: "po", from: ["L", 5], to: ["L", 9] },
    { t: "h", from: ["F", 0], to: ["F", 18] } ],
    note: "Drop seedlings into dibbed holes and water in — don't backfill." },
  { name: "Onion sets", group: "Alliums", hardy: true, acts: [
    { t: "po", from: ["L", -6], to: ["L", -2] }, { t: "h", from: ["L", 15], to: ["L", 19] } ],
    note: "Lift when the tops flop, then dry hard for storing." },
  { name: "Garlic", group: "Alliums", hardy: true, acts: [
    { t: "po", from: ["F", -2], to: ["F", 4] }, { t: "h", from: ["L", 7], to: ["L", 11] } ],
    note: "Planted in autumn's cold — it needs winter chill to split into cloves." },
  { name: "Basil", group: "Herbs", acts: [
    { t: "si", from: ["L", -6], to: ["L", -4] }, { t: "po", from: ["L", 2], to: ["L", 4] },
    { t: "h", from: ["L", 7], to: ["F", -2] } ],
    note: "Water in the morning, never at night. Hates cold feet." },
  { name: "Coriander", group: "Herbs", acts: [
    { t: "so", from: ["L", 0], to: ["L", 10] }, { t: "h", from: ["L", 4], to: ["L", 15] } ],
    note: "Bolts fast in heat — sow little and often, somewhere lightly shaded." }
];
