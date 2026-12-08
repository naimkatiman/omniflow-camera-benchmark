"""
The cast: eleven anonymous shoppers and two staff, described by what gives
each a different outline at a distance (height, build, hair or headwear, the
length of the top, sleeves, skirt or trousers, something carried on the back).
No faces, no fingers, no individuals.

Order matters: the first eight are the variant numbers the engine hands out
(ShopperView.variant, 0 to 7); the three after them are mixed in by the crowd
(src/scene/figures/crowd.ts). Staff follow the shoppers.

Fields
  height      metres
  sex         'm' or 'f': picks the trunk sections (shoulder, waist and hip widths)
  build       1 is average; scales girth more than bone widths
  hair        short, full, fringe, crop, long, bob, bun, ponytail, hijab, hijab_long, songkok, cap
  top         hem (fraction of height where the top ends), ease (how far it stands off the body),
              flare (extra width at the hem), power (2 round, 3 boxy)
  sleeves     short or long
  bottom      trousers, bare (lower legs show under a dress or skirt), hidden (ankle length skirt)
  skirt       a skirt worn under the top: hem and top (fractions of height), hw and hd (half width and depth at the hem)
  backpack    True: a small pack on the back, in the tone of the trousers
  bands       staff only: (top, low) height fractions of white bands right round the body
  bag         which hand carries the shopping bag, 'L' or 'R'; None for staff
  step        step length as a fraction of height (long skirts take shorter steps)
  knee_flex   knee bend of the swinging leg, radians
"""
from figure_geo import BOTTOM

SHOPPERS = [
    {
        'name': 'man_shirt', 'note': 'man, short hair, short sleeved shirt, trousers',
        'height': 1.72, 'sex': 'm', 'build': 1.0, 'hair': 'short',
        'top': {'hem': 0.492, 'ease': 0.005}, 'sleeves': 'short', 'bottom': 'trousers', 'bag': 'R',
    },
    {
        'name': 'woman_long_hair', 'note': 'woman, long hair, long sleeved top, slim trousers',
        'height': 1.60, 'sex': 'f', 'build': 0.96, 'hair': 'long',
        'top': {'hem': 0.488, 'ease': 0.004}, 'sleeves': 'long', 'bottom': 'trousers', 'bag': 'L',
    },
    {
        'name': 'woman_kurung', 'note': 'woman, headscarf, baju kurung: knee length tunic over an ankle length skirt',
        'height': 1.56, 'sex': 'f', 'build': 1.0, 'hair': 'hijab',
        'top': {'hem': 0.315, 'ease': 0.007, 'flare': 0.012}, 'sleeves': 'long', 'bottom': 'hidden',
        'skirt_hem': 0.058, 'skirt_hw': 0.100, 'skirt_hd': 0.078, 'bag': 'R', 'step': 0.27, 'knee_flex': 0.75,
    },
    {
        'name': 'man_songkok', 'note': 'man, songkok, long tunic over trousers',
        'height': 1.68, 'sex': 'm', 'build': 1.04, 'hair': 'songkok',
        'top': {'hem': 0.405, 'ease': 0.007, 'flare': 0.014}, 'sleeves': 'long', 'bottom': 'trousers', 'bag': 'R',
    },
    {
        'name': 'woman_dress', 'note': 'woman, bobbed hair, knee length dress',
        'height': 1.64, 'sex': 'f', 'build': 0.95, 'hair': 'bob',
        'top': {'hem': 0.300, 'ease': 0.004, 'flare': 0.030}, 'sleeves': 'short', 'bottom': 'bare', 'bag': 'L',
        'step': 0.33, 'knee_flex': 0.8,
    },
    {
        'name': 'man_cap', 'note': 'man, heavier build, peaked cap, short sleeved shirt',
        'height': 1.76, 'sex': 'm', 'build': 1.2, 'hair': 'cap',
        'top': {'hem': 0.490, 'ease': 0.006}, 'sleeves': 'short', 'bottom': 'trousers', 'bag': 'R',
    },
    {
        'name': 'woman_tudung_tunic', 'note': 'woman, long headscarf, thigh length tunic over trousers',
        'height': 1.59, 'sex': 'f', 'build': 1.1, 'hair': 'hijab_long',
        'top': {'hem': 0.410, 'ease': 0.008, 'flare': 0.016}, 'sleeves': 'long', 'bottom': 'trousers', 'bag': 'L',
    },
    {
        'name': 'man_tall', 'note': 'tall slim man, fuller hair, long sleeves',
        'height': 1.82, 'sex': 'm', 'build': 0.92, 'hair': 'full',
        'top': {'hem': 0.492, 'ease': 0.004}, 'sleeves': 'long', 'bottom': 'trousers', 'bag': 'R',
    },
    {
        'name': 'youth_backpack', 'note': 'slight young man, hair worn forward, T-shirt, backpack',
        'height': 1.66, 'sex': 'm', 'build': 0.88, 'hair': 'fringe',
        'top': {'hem': 0.500, 'ease': 0.006}, 'sleeves': 'short', 'bottom': 'trousers', 'bag': 'L', 'backpack': True,
    },
    {
        'name': 'woman_skirt', 'note': 'tall woman, ponytail, short sleeved blouse, calf length skirt',
        'height': 1.68, 'sex': 'f', 'build': 1.0, 'hair': 'ponytail',
        'top': {'hem': 0.545, 'ease': 0.006}, 'sleeves': 'short', 'bottom': 'bare', 'bag': 'R',
        'skirt': {'hem': 0.255, 'hw': 0.118, 'hd': 0.090, 'top': 0.585}, 'step': 0.32, 'knee_flex': 0.8,
    },
    {
        'name': 'man_stout', 'note': 'short stout older man, cropped hair, long loose shirt',
        'height': 1.63, 'sex': 'm', 'build': 1.3, 'hair': 'crop',
        'top': {'hem': 0.455, 'ease': 0.008, 'flare': 0.006, 'power': 2.7}, 'sleeves': 'short', 'bottom': 'trousers', 'bag': 'R',
    },
]

STAFF = [
    {
        'name': 'staff_apron', 'note': 'staff: short waist apron and a lanyard with a badge',
        'height': 1.70, 'sex': 'm', 'build': 1.0, 'hair': 'short',
        'top': {'hem': 0.492, 'ease': 0.005}, 'sleeves': 'short', 'bottom': 'trousers', 'bag': None,
        'lanyard': True, 'apron': True, 'bands': [(0.612, 0.584)],
    },
    {
        'name': 'staff_vest', 'note': 'staff: long square vest over darker sleeves, lanyard with a badge, hair in a bun',
        'height': 1.62, 'sex': 'f', 'build': 1.0, 'hair': 'bun',
        'top': {'hem': 0.440, 'ease': 0.011, 'flare': 0.004, 'power': 3.0}, 'sleeves': 'long', 'sleeve_region': BOTTOM,
        'bottom': 'trousers', 'bag': None, 'lanyard': True, 'bands': [(0.478, 0.444)],
    },
]

VARIANTS = [dict(sp, kind='shopper') for sp in SHOPPERS] + [dict(sp, kind='staff') for sp in STAFF]
