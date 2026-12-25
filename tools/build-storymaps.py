#!/usr/bin/env python3
"""Build the two story maps into the case pages as plain HTML and inline SVG.

The words come from the team's original KnightLab StoryMapJS files, saved unchanged in
docs/storymaps/*.published.json. This script copies every headline, paragraph and caption
from those files. The only edits are the corrections (spelling, and facts Andrew approved) listed in CORRECTIONS
below; each one must match exactly once or the build stops.

    python3 tools/build-storymaps.py            # rebuild both pages
    python3 tools/build-storymaps.py --check    # verify the pages against the originals

The map itself is a real one (OpenStreetMap data, shown by site/journey.js). No maps are drawn
here: Andrew's instruction, 21 November 2026. The map-drawing functions below are unused
and kept only for reference. Standard library only.
"""
import html
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / 'site'
SRC = ROOT / 'docs' / 'storymaps'
START, END = '<!-- storymap:start (built by tools/build-storymaps.py; do not edit by hand) -->', '<!-- storymap:end -->'

# ---------------------------------------------------------------------------
# Spelling corrections: (stop, field, original, corrected). Nothing else is changed.
# ---------------------------------------------------------------------------
CORRECTIONS = {
    'juan-patricio': [
        (0, 'headline', 'Juan Patricios Journey', "Juan Patricio's Journey"),
        (0, 'text', 'from the Yucatan Peninsula', 'from the Yucatán Peninsula'),
        (0, 'text', 'interacted with other,', 'interacted with others,'),
        (0, 'text', 'norms of the Yucatan Peninsula', 'norms of the Yucatán Peninsula'),
        (0, 'caption', 'Yucatan Court Files', 'Yucatán Court Files'),
        (2, 'headline', 'Yucatan Peninsula', 'Yucatán Peninsula'),
        (2, 'text', 'Enriquez', 'Enríquez'),
        (4, 'text', 'residence of him master', 'residence of his master'),
        (4, 'text', 'Enriquez', 'Enríquez'),
        # The drawing is Paul Bartlett's, from The Haciendas of Mexico (1990); the book gives 1700 for the residence, not the drawing (Andrew, 13 Dec 2026).
        (4, 'caption', 'Depiction of hacienda in the Yucatán Peninsula in 1700', 'Hacienda de Teya, Yucatán, in a 20th-century drawing by Paul Bartlett, who dates the residence to 1700.'),
        (5, 'caption', 'est\x13a', 'está'),
        (5, 'caption', 'Baladr\x13on', 'Baladrón'),
        (5, 'caption', 'his master”', 'his master"'),
        # Content correction (Andrew, 21 Nov): the quotation as given in Kazanjian, ALH 2022, 863, and on the Theory page.
        (7, 'text', '"Ya no se puede sufrir esto,"', '"Ya esto no se puede sufrir,"'),
        (9, 'text', 'in a barrio nearby', 'in a barrio nearby.'),
        # Content corrections (Andrew, 21 Nov) where the card differed from Kazanjian, ALH 2022, 874-76.
        # The record calls him a native of Santo Domingo (natural de la ciudad de Santo Domingo), p. 876.
        (1, 'text', 'exactly when he was born, as well as whether he was born in Santo Domingo or taken from Africa as a baby.', 'exactly when he was born.'),
        # Pech was to be brought to Mérida to work for the priest's mother, p. 874.
        (3, 'text', 'in order to enslave her to his mother', 'in order to have her work for his mother'),
        # It was Enríquez de Noboa who petitioned and was confined at home; Juan Patricio stayed in prison, p. 875.
        (10, 'text', 'Juan Patricio was initially held in a prison in Mérida, but later successfully petitioned', 'Juan Patricio was held in a prison in Mérida, while his master was initially imprisoned but later successfully petitioned'),
        (10, 'text', 'Enriquez', 'Enríquez'),
        (11, 'text', 'Enriquez', 'Enríquez'),
        # Content corrections (Andrew, 13 Dec 2026), from Kazanjian, ALH 2022, 875-79.
        (2, 'text', 'the trans-Atlantic slave trade than other regions of Mexico.', 'the Caribbean, and to its slave trade, than to central Mexico.'),
        (2, 'text', "However, Juan Patricio's enslavement was very different from what many of us typically think. Contrary to most of the slaves found in North America, Juan Patricio enjoyed many freedoms. He often traveled around the region and made friends", 'Enríquez de Noboa used him as an overseer of Maya laborers, work that took him out to places such as Tahmek. Juan Patricio made friends'),
        (2, 'text', 'an indigenous woman whom Juan Patricio dubbed his valido, or trusted one.', "an Indigenous woman. David Kazanjian describes each as the other's valido, or trusted one."),
        (3, 'text', 'Juan Patricio managed to convince the deputies to let him and Pech talk, and they spoke for about an hour.', 'Pech called out to Juan Patricio, and they spoke for about an hour. One witness recalled Juan Patricio saying that she resisted "because of how the aforementioned [Solís] mistreats them."'),
        (6, 'text', ', a freedom many slaves in other regions of the world would not even dare think about.', '.'),
        (10, 'text', 'During the trial, main actors such as Juan Patricio and Priest Esquivel had the ability to testify and give their own tellings of the case. However, Fabiana Pech was not able to.', 'Juan Patricio testified numerous times, always while imprisoned and sometimes under torture, and officials and notaries wrote his words down. Priest Esquivel also testified. Fabiana Pech was not able to.'),
        (11, 'text', 'a public branding in the very same spot he hit the priest, using the same arm he used to hit him. This punishment was meant to serve as an example, a permanent reminder of his crime to all who saw his brand as he moved through Yucatán.', 'a branding on the arm he had used to hit the priest, carried out in public at the place where he had struck him. The sentence says this was to "serve as an example."'),
    ],
    'adam': [
        # Content corrections (Andrew, 12 Dec 2026).
        # Long Wharf was built from 1710 (National Park Service), so the stop names Boston's wharves.
        (6, 'headline', 'Long Wharf', "Boston's Wharves"),
        (6, 'text', 'Long Wharf, extending nearly half a mile into Boston Harbor, was a hub of trade', "Boston's wharves were hubs of trade"),
        (6, 'text', 'it offered a further pocket', 'they offered a further pocket'),
        # Addington became chief justice on 30 June 1702; in October 1701 he was the province's secretary (Goodell).
        (10, 'text', 'Chief Justice Isaac Addington', "Isaac Addington, the province's secretary,"),
        # Sewall became chief justice in 1717/18; the record of 2 November 1703 lists him with three other justices (Goodell).
        (19, 'text', 'now sitting as Chief Justice', 'among the justices'),
        # Dates (Andrew, 12 Dec 2026): the deed is of 26 June 1694, its seven years end 25 March 1701; Goodell dates the refusal to March 1701 and the first court term to May 1701.
        (2, 'headline', '(March 25, 1700)', '(March 25, 1701)'),
        (3, 'headline', '(Late March 1700)', '(Late March 1701)'),
        (4, 'headline', '(Late March 1700)', '(Late March 1701)'),
        (5, 'headline', '(Late March 1700)', '(Late March 1701)'),
        (6, 'headline', '(Late March 1700)', '(Late March 1701)'),
        (7, 'headline', '(Late March 1700)', '(Late March 1701)'),
        (8, 'headline', '(May 1700)', '(May 1701)'),
        (9, 'text', '1693 manumission agreement', '1694 manumission agreement'),
        # Goodell: that Adam's case prompted Sewall's pamphlet is "not positively certain".
        (19, 'text', 'Sewall had penned', 'Sewall had published'),
        (19, 'text', "in response to Adam's case, a pamphlet", 'in 1700, a pamphlet'),
        # The men offered to be bound so that she would not become chargeable; the Selectmen disallowed it, 23 March 1713/14 (Goodell; Kazanjian, Social Text 157, 1).
        (21, 'text', 'a Black woman who had become "chargeable" to the town.', 'a Black woman, so that she would never be "chargeable" to the town in sickness or disaster; the Selectmen refused.'),
        (13, 'headline', 'First boston town house (may 8, 1703)', 'In Peace Until Found a Slave (May 8, 1703)'),
        (14, 'headline', 'First boston town house (may 26th, 1703)', 'Saffin Petitions the Assembly (May 26th, 1703)'),
        (15, 'headline', 'First boston town house (June 1st, 1703)', 'The House Agrees to a Hearing (June 1st, 1703)'),
        (16, 'headline', 'First boston town house (June 3rd, 1703)', 'The Trial Goes Back to Suffolk (June 3rd, 1703)'),
        (17, 'headline', 'First boston town house (August 3rd, 1703)', 'The Jury Rules Against Adam (August 3rd, 1703)'),
        (18, 'headline', 'First boston town house (October 26th, 1703)', 'Adam Appeals (October 26th, 1703)'),
        (19, 'headline', 'First boston town house (November 2nd, 1703)', 'Adam Is Declared Free (November 2nd, 1703)'),
        (20, 'headline', 'First boston town house (November 15th, 1703)', 'Saffin’s Last Petition (November 15th, 1703)'),
        # Content corrections (Andrew, 13 Dec 2026), from Kazanjian, Social Text 157, 1 and 7. Stop 0 had no text; this is the first sentence of the case opening.
        (0, 'text', '', 'In 1694 John Saffin, a merchant and judge, leased a farm in Bristol, and Adam with it, to Thomas Shepherd for seven years, and promised in writing to free Adam at the end of them if he worked "chearfully quietly and Industriously."'),
        # The deed runs seven years from 25 March 1694, so the term ended in March 1701 (text in Kazanjian, "Dispossession, Reimagined from the 1690s").
        (2, 'text', "In 1699, about a year before Adam's term was up,", "In 1699, before Adam's term was up,"),
        (2, 'text', 'to move about town on his own terms.', "to move about town on his own terms. Convinced he was free under the agreement, Adam went to Judge Samuel Sewall for help. Sewall and Isaac Addington, the province's secretary, summoned Saffin and told him to free Adam."),
        (3, 'text', 'Adam likely used this freedom to visit acquaintances or attend to his own errands', 'Saffin complained that Adam "went about the Town at his pleasure." He may have visited acquaintances or attended to his own errands'),
        (5, 'text', "errands and visits eventually required him back at Saffin's estates, where his labor and whereabouts were still, at least on paper, Saffin's to command.", 'Saffin still claimed his labor and his whereabouts.'),
        (21, 'text', "town authorities formally recognized Adam's freedom for the first time, listing him among free Black men selected for roadwork;", 'the Selectmen ordered Adam and other free Black men of the town to work on its roads;'),
        (21, 'text', 'Adam and several other Black men offered to take responsibility for Madam Leblond,', 'Adam, Dick, Ned Hubbard, Robin Keats, and Mingo Walker offered to be bound for Madam Leblond,'),
        # Ten stops shared one title; each now names what happened there (Andrew, 13 Dec 2026).
        (8, 'headline', 'First Boston Townhouse', 'The Case Is Sent to Bristol'),
        (12, 'headline', 'First Boston Town House', 'Adam Is Told to Sue Saffin'),
    ],
}

# ---------------------------------------------------------------------------
# Pictures. alt text is new (the originals had none). credit replaces the bare
# "Wikipedia" where the licence asks for the maker's name. None = keep the original.
# omit = picture left out, with the reason recorded in docs/site-notes/ASSET-CREDITS.md.
# ---------------------------------------------------------------------------
IMAGES = {
    'juan-patricio': {
        0: dict(file='00-sealed-paper.jpg', alt='Stamped seal at the head of a sheet of sealed paper from the court file, marked “seis reales”.',
                credit='Archivo General de Indias, Audiencia de México 368.'),
        1: dict(file='01-santo-domingo-1665.jpg', alt='Painted bird’s-eye view of the walled city of Santo Domingo on its river mouth, about 1665.',
                credit='Johannes Vingboons, c. 1665. Nationaal Archief, Atlas of Mutual Heritage, via Wikimedia Commons. Public domain.'),
        # The author's picture was a screenshot of this map in a library's viewer; this is the same area from the library's own scan (14 Dec 2026).
        2: dict(file='02-yucatan-1878.jpg', alt='Detail of a printed map of the northern Yucatán Peninsula showing Mérida, Progreso, Izamal and the roads between towns.',
                credit='Joaquín Hübbe, Andrés Aznar Pérez and C. Hermann Berendt, Mapa de la Península de Yucatán, 1878, detail. Norman B. Leventhal Map & Education Center, Boston Public Library.'),
        3: dict(file='03-tahmek-city-hall.jpg', alt='A long red arcaded municipal building in Tahmek under a bright sky.',
                credit='Project research photograph, March 2024.'),
        4: dict(file='04-hacienda.jpg', alt='Line drawing of a hacienda with an arcaded front and palm trees.',
                credit='The Haciendas of Mexico: An Artist’s Record, 1990. gutenberg.org/ebooks/48053. CC BY-NC-ND 4.0.'),
        5: dict(file='05-entiende-el-perro.jpg', alt='Three lines of handwriting from the court record.',
                credit='Archivo General de Indias, Audiencia de México 368.'),
        # The author's two screenshots (highway, church) had no traceable maker; these show the same road and church front (14 Dec 2026).
        6: dict(file='06-highway-180.jpg', alt='A straight highway through low scrub, with road signs for Cancún, Valladolid, Izamal and Ticopó.',
                credit='Photograph by Eternalsleeper, 2007, via Wikimedia Commons. Public domain.'),
        7: dict(file='07-tahmek-church-2021.jpg', alt='The red front of the parish church of Tahmek, with a bell gable above the door.',
                credit='Photograph by Sharon Hahn Darlin, 2021, via Wikimedia Commons. CC BY 2.0.'),
        8: dict(file='08-tahmek-church-street.jpg', alt='A street in Tahmek leading to the red parish church.',
                credit='Photograph by Sharon Hahn Darlin, 2021, via Wikimedia Commons. CC BY 2.0.'),
        9: dict(file='09-barrio-de-santiago.jpg', alt='A paved park shaded by trees in the Barrio de Santiago, Mérida.',
                credit='Photograph by Inri, 2012, via Wikimedia Commons. CC0.'),
        10: dict(file='10-court-page.jpg', alt='A handwritten page from the court record, with a stamped seal at the top.',
                 credit='Archivo General de Indias, Audiencia de México 368, image 5.'),
        11: dict(file='11-sentence-page.jpg', alt='A handwritten page from the court record setting out the sentence.',
                 credit='Archivo General de Indias, Audiencia de México 368, image 876.'),
        12: dict(file='12-san-juan-de-ulua.jpg', alt='Stone walls and arched passages inside the fortress of San Juan de Ulúa.',
                 credit='Photograph by August Dominus, 2022, via Wikimedia Commons. CC BY-SA 4.0.'),
    },
    'adam': {
        0: dict(file='00-record-volume.jpg', alt='A large leather-bound record volume lying on a reading-room table.',
                credit='Suffolk Court Files, vol. 58, May to October 1703. Massachusetts Archives.'),
        # The author's picture was a photograph of this same plan with a pencil lying on it (Andrew, 13 Dec 2026).
        1: dict(file='09-bristol-woodbury.jpg', alt='Samuel Woodbury’s manuscript plan of Bristol, showing its streets and house lots.',
                credit='Samuel Woodbury’s plan of Bristol, c. 1690–1730. Original in Bristol Town Hall.'),
        2: dict(file='02-state-street.jpg', alt='Painting of a Boston street lined with brick buildings, leading to the State House.',
                credit='James Brown Marston, State Street, 1801. Massachusetts Historical Society. Painted a century after these events.'),
        3: dict(file='03-boston-1728.jpg', alt='Engraved plan of Boston in 1728, showing the Common, Beacon Hill, the Mill Pond and Long Wharf.',
                credit='William Burgis, plan of Boston, 1728. Library of Congress.'),
        4: dict(file='04-beacon-hill.jpg', alt='Print of Beacon Hill partly dug away, with the beacon monument on its summit.',
                credit='Beacon Hill being dug away, from a drawing made in 1811–12. Lithograph, 1858. Library of Congress.'),
        5: dict(file='02-state-street.jpg', alt='Painting of a Boston street lined with brick buildings, leading to the State House.',
                credit='James Brown Marston, State Street, 1801. Massachusetts Historical Society. Painted a century after these events.'),
        6: dict(file='06-long-wharf.jpg', alt='Engraved view of Boston from the harbour, with Long Wharf reaching out among ships.',
                credit='Paul Revere’s view of British troops landing in Boston in 1768. Long Wharf, reaching toward the ships, was built from 1710.'),
        7: dict(file='07-boston-waterfront.jpg', alt='Coloured view of Boston’s waterfront from the south-east, with ships in the harbour.',
                credit='John Carwitham, A South-East View of the City of Boston in North America. Yale Center for British Art, via Wikimedia Commons. CC0.'),
        8: dict(file='08-town-house.jpg', alt='Engraving of the brick State House in Boston, seen from the street.',
                credit='A view of the brick State House, built in 1712–13 after the first Town House burned in 1711. Engraving, Massachusetts Magazine, July 1793. New York Public Library.'),
        # The original picture showed Bristol in England. Replaced with the plan of Bristol already used on this page.
        9: dict(file='09-bristol-woodbury.jpg', alt='Samuel Woodbury’s manuscript plan of Bristol, showing its streets and house lots.',
                credit='Samuel Woodbury’s plan of Bristol, c. 1690–1730. Original in Bristol Town Hall.'),
        10: dict(file='10-castle-island.jpg', alt='Manuscript plan of Castle Island with its star-shaped fort.',
                 credit='Wolfgang William Romer, plan of Castle Island, 1705. British Library.'),
        11: dict(file='09-bristol-woodbury.jpg', alt='Samuel Woodbury’s manuscript plan of Bristol, showing its streets and house lots.',
                 credit='Samuel Woodbury’s plan of Bristol, c. 1690–1730. Original in Bristol Town Hall.'),
        21: dict(file='21-proposal-register.jpg', alt='Printed text of the 1714 “Proposal of Several Negroes in Boston”, listing Adam Saffin and four other men.',
                 credit='New England Historical and Genealogical Register 31 (January 1877), 115.'),
    },
}
for n in range(12, 21):
    IMAGES['adam'][n] = dict(file='08-town-house.jpg', alt='Engraving of the brick State House in Boston, seen from the street.',
                credit='A view of the brick State House, built in 1712–13 after the first Town House burned in 1711. Engraving, Massachusetts Magazine, July 1793. New York Public Library.')

# ---------------------------------------------------------------------------
# Map views and places. Positions are the pins from the original files.
# Moved (Andrew, 13 Dec 2026): Santo Domingo, from Santo Domingo Este across the river to the old walled city (the
# cathedral); Juan Patricio's punishment, from Mérida to Tahmek (Kazanjian, ALH 2022, 875); Saffin's estates, from
# State Street to Hanover, Union and Blackstone Streets (Kazanjian, Social Text 157, note 28).
# label: (text, dx, dy, anchor). Place names are taken from the stops' own headlines.
# ---------------------------------------------------------------------------
W = 360
MAPS = {
    'juan-patricio': dict(
        prefix='jp', after='patricio-details', title='Juan Patricio’s journey', author='Gabriela Chavez Hernandez',
        # Zoom of the travelling map for each view (the original used 12, 14 and 16).
        zoom={'sea': 12, 'road': 14, 'tahmek': 14}, overview=(13,),
        views={
            'sea': dict(name='The Caribbean and the Gulf of Mexico', bbox=(-99.5, 12.5, -66.5, 26.0), coast='50m', scale=(500, '500 km'),
                        places=['santo-domingo', 'merida', 'ulua'], route=['santo-domingo', 'merida', 'ulua']),
            'road': dict(name='Mérida to Tahmek', bbox=(-89.74, 20.775, -89.14, 21.065), coast=None, scale=(10, '10 km'),
                         places=['merida', 'santiago', 'tahmek', 'xtabay', 'hoctun-road'], route=['tahmek', 'merida']),
            'tahmek': dict(name='Around Tahmek', bbox=(-89.292, 20.842, -89.218, 20.892), coast=None, scale=(1, '1 km'),
                           places=['tahmek', 'xtabay', 'hoctun-road'], route=['tahmek', 'xtabay', 'tahmek', 'hoctun-road']),
        },
        places={
            'santo-domingo': dict(lat=18.472994, lon=-69.883909, label=('Santo Domingo', 4, 16, 'middle')),
            'merida': dict(lat=20.968672, lon=-89.62278, label=('Mérida', 0, -10, 'middle')),
            'santiago': dict(lat=20.970135694133685, lon=-89.62957620620726, label=('Barrio de Santiago', -8, -7, 'start'), quiet=True),
            'tahmek': dict(lat=20.875273, lon=-89.255516, label=('Tahmek', -8, -7, 'end')),
            'xtabay': dict(lat=20.856004575538595, lon=-89.25996780395506, label=('Xtabay', -8, 12, 'end')),
            'hoctun-road': dict(lat=20.872526289288956, lon=-89.24245834350586, label=('Road toward Hoctún', 0, 17, 'middle')),
            'ulua': dict(lat=19.209231942017578, lon=-96.13135814666748, label=('San Juan de Ulúa, Veracruz', -4, 17, 'start')),
        },
        # stop -> (view, place). Stop 0 is the opening card.
        stops={0: ('sea', None), 1: ('sea', 'santo-domingo'), 2: ('sea', 'merida'), 3: ('tahmek', 'tahmek'), 4: ('tahmek', 'xtabay'),
               5: ('tahmek', 'tahmek'), 6: ('road', 'merida'), 7: ('tahmek', 'tahmek'), 8: ('tahmek', 'hoctun-road'),
               9: ('road', 'santiago'), 10: ('road', 'merida'), 11: ('road', 'tahmek'), 12: ('sea', 'ulua'), 13: ('sea', 'ulua')},
    ),
    'adam': dict(
        prefix='adam', after='saffin-details', title='Adam’s story', author='Braden Lipman',
        # Stops whose text says only that Adam likely, or might have, gone there: the lines to and from them are dotted.
        likely=(3, 4, 6),
        # The original used zoom 12 throughout; the town stops sit closer so that they can be told apart.
        zoom={'region': 12, 'harbour': 13, 'town': 15},
        views={
            'region': dict(name='Narragansett Bay to Boston', bbox=(-71.62, 41.5, -70.58, 42.47), coast='10m', scale=(20, '20 km'),
                           places=['boundfield', 'bristol', 'boston'], route=['boundfield', 'boston', 'bristol', 'boston']),
            'harbour': dict(name='Boston and Castle Island', bbox=(-71.088, 42.326, -70.996, 42.374), coast=None, scale=(1, '1 km'),
                            places=['boston-town', 'castle-island'], route=['boston-town', 'castle-island']),
            'town': dict(name='Boston', bbox=(-71.0775, 42.3475, -71.0435, 42.3645), coast=None, scale=(0.5, '500 m'),
                         places=['common', 'beacon-hill', 'saffin', 'town-house', 'long-wharf', 'waterfront'],
                         route=['saffin', 'common', 'beacon-hill', 'saffin', 'long-wharf', 'waterfront', 'town-house']),
        },
        places={
            # The original pin was Swansea Town Hall, about 8 km off. Boundfield lay on Mount Hope Neck, now Warren
            # (Kazanjian fig. 2; Warren Preservation Society on Bradford's grant at Bridge Street). Approximate.
            'boundfield': dict(lat=41.721, lon=-71.283, label=('Boundfield Farm', 8, -6, 'start')),
            'bristol': dict(lat=41.670184, lon=-71.273206, label=('Bristol', -8, 12, 'end')),
            'boston': dict(lat=42.35888, lon=-71.056804, label=('Boston', 8, 4, 'start')),
            'boston-town': dict(lat=42.35888, lon=-71.056804, label=('Boston', -8, -7, 'end')),
            'castle-island': dict(lat=42.33785, lon=-71.01173, label=('Castle Island', -8, 13, 'end')),
            'common': dict(lat=42.355, lon=-71.0655, label=('Boston Common', 0, 16, 'middle')),
            'beacon-hill': dict(lat=42.35778, lon=-71.07028, label=('Beacon Hill', 8, -7, 'start')),
            'saffin': dict(lat=42.3617, lon=-71.0568, label=('Saffin’s Estates', -3, -9, 'end')),
            'town-house': dict(lat=42.35875, lon=-71.057511, label=('Town House', -6, 15, 'end')),
            # The original pin was Long Wharf, begun about 1710. Saffin's wharf was at the Town Dock
            # (Kazanjian 8, 15; Goodell n. 56), about where Dock Square is now.
            'long-wharf': dict(lat=42.3600, lon=-71.0560, label=('Town Dock', 6, -9, 'end')),
            'waterfront': dict(lat=42.35789, lon=-71.05134, label=('Waterfront', 8, 13, 'start')),
        },
        stops={0: ('region', None), 1: ('region', 'boundfield'), 2: ('town', 'saffin'), 3: ('town', 'common'), 4: ('town', 'beacon-hill'),
               5: ('town', 'saffin'), 6: ('town', 'long-wharf'), 7: ('town', 'waterfront'), 8: ('town', 'town-house'),
               9: ('region', 'bristol'), 10: ('harbour', 'castle-island'), 11: ('region', 'bristol'),
               # Stops 12-20 are headed "First Boston Town House". The original pins sat at Bristol (12) and
               # about six kilometres south of the Town House (13-20); they are placed at the Town House here.
               **{n: ('town', 'town-house') for n in range(12, 21)},
               # Stop 21, "Boston (1708-1715)", shared the Saffin's Estates pin; it is shown as Boston.
               21: ('region', 'boston')},
    ),
}
PAGES = {'juan-patricio': 'juan-patricio.html', 'adam': 'adam.html'}


# ---------------------------------------------------------------------------
# Text: copy, correct, and curl the quotation marks.
# ---------------------------------------------------------------------------
def paragraphs(raw):
    """The original cards wrap their text in empty editor markup. Keep the words and <em>."""
    raw = raw.replace('&nbsp;', ' ').replace('\n', ' ')
    raw = re.sub(r'</p\s*>', '\x00', raw)
    raw = re.sub(r'<(?!/?em\b)[^>]+>', '', raw)
    out = []
    for part in raw.split('\x00'):
        part = re.sub(r'\s+', ' ', part).strip()
        if part:
            out.append(part)
    return out


def plain(raw):
    """Original text with markup and entities removed: the reference for --check."""
    text = ' '.join(paragraphs(raw))
    return html.unescape(re.sub(r'</?em>', '', text))


def curl(text):
    """Typographic quotation marks, as on the rest of the site. No words change."""
    out, prev = [], ''
    for ch in text:
        if ch == '"':
            ch = '“' if (prev == '' or prev in ' ([—') else '”'
        elif ch == "'":
            ch = '‘' if (prev == '' or prev in ' ([—“') else '’'
        out.append(ch)
        prev = ch
    return ''.join(out)


def split_date(headline):
    """Split a headline into (date, name): 'Place (May 1701)' or 'July 1690: Event'. No words change."""
    m = re.fullmatch(r'(.*?)\s*\(([^)]*\d{4}[^)]*)\)', headline)
    if m:
        return m.group(2), m.group(1)
    m = re.fullmatch(r'([^:]*\d{4}):\s*(.*)', headline)
    return (m.group(1), m.group(2)) if m else (None, headline)


def uncurl(text):
    return text.replace('“', '"').replace('”', '"').replace('‘', "'").replace('’', "'")


def render_inline(text):
    """Escape for HTML, keeping the original <em> and its entities."""
    parts = re.split(r'(</?em>)', text)
    return ''.join(p if p in ('<em>', '</em>') else html.escape(curl(html.unescape(p)), quote=False) for p in parts)


def load(key):
    slides = json.loads((SRC / f'{key}.published.json').read_text())['storymap']['slides']
    stops = []
    for s in slides:
        t, m = s.get('text') or {}, s.get('media') or {}
        stops.append({'headline': t.get('headline') or '', 'text': t.get('text') or '',
                      'caption': m.get('caption') or '', 'credit': m.get('credit') or ''})
    original = json.loads(json.dumps(stops))
    for n, field, old, new in CORRECTIONS[key]:
        if stops[n][field].count(old) != 1:
            sys.exit(f'Correction no longer matches once: {key} stop {n} {field}: {old!r}')
        stops[n][field] = stops[n][field].replace(old, new)
    return original, stops


# ---------------------------------------------------------------------------
# Maps
# ---------------------------------------------------------------------------
def projector(bbox):
    lon0, lat0, lon1, lat1 = bbox
    c = math.cos(math.radians((lat0 + lat1) / 2))
    k = W / ((lon1 - lon0) * c)
    height = round((lat1 - lat0) * k)
    return (lambda lon, lat: ((lon - lon0) * c * k, (lat1 - lat) * k)), height, k


def clip_ring(ring, bbox):
    """Sutherland-Hodgman clip of one ring to a rectangle."""
    x0, y0, x1, y1 = bbox

    def clip(points, inside, cross):
        out = []
        for i, cur in enumerate(points):
            prev = points[i - 1]
            if inside(cur):
                if not inside(prev):
                    out.append(cross(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(cross(prev, cur))
        return out

    def at_x(x):
        return lambda a, b: (x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))

    def at_y(y):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y)

    pts = [tuple(p[:2]) for p in ring]
    for inside, cross in ((lambda p: p[0] >= x0, at_x(x0)), (lambda p: p[0] <= x1, at_x(x1)),
                          (lambda p: p[1] >= y0, at_y(y0)), (lambda p: p[1] <= y1, at_y(y1))):
        if not pts:
            break
        pts = clip(pts, inside, cross)
    return pts


def simplify(points, tol):
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy) or 1e-9
        far, idx = 0, None
        for i in range(a + 1, b):
            d = abs(dy * (points[i][0] - ax) - dx * (points[i][1] - ay)) / norm
            if d > far:
                far, idx = d, i
        if idx is not None and far > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(points, keep) if k]


def coast_paths(folder, res, bbox):
    proj, height, _ = projector(bbox)
    lon0, lat0, lon1, lat1 = bbox
    padx, pady = (lon1 - lon0) * .06, (lat1 - lat0) * .06
    wide = (lon0 - padx, lat0 - pady, lon1 + padx, lat1 + pady)
    paths = []
    for name in (f'ne_{res}_land.geojson', 'ne_10m_minor_islands.geojson'):
        for feature in json.loads((Path(folder) / name).read_text())['features']:
            geom = feature['geometry']
            polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
            for poly in polys:
                ring = poly[0]
                xs, ys = [p[0] for p in ring], [p[1] for p in ring]
                if max(xs) < wide[0] or min(xs) > wide[2] or max(ys) < wide[1] or min(ys) > wide[3]:
                    continue
                clipped = clip_ring(ring, wide)
                if len(clipped) < 3:
                    continue
                pts = [proj(*p) for p in clipped]
                # A ring starts and ends at one point, so simplify it as two halves.
                far = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
                pts = simplify(pts[:far + 1], .45)[:-1] + simplify(pts[far:] + [pts[0]], .45)[:-1]
                if len(pts) < 3:
                    continue
                paths.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
    return paths


def svg_view(key, vkey, coast):
    m = MAPS[key]
    view = m['views'][vkey]
    proj, height, k = projector(view['bbox'])
    out = [f'<svg class="route-view" data-view="{vkey}" viewBox="0 0 {W} {height}" role="img" aria-label="{html.escape(view["name"])}">']
    if coast.get(f'{key}/{vkey}'):
        out.append(f'<path class="route-land" d="{" ".join(coast[f"{key}/{vkey}"])}"/>')
    xy = {p: proj(m['places'][p]['lon'], m['places'][p]['lat']) for p in view['places']}
    line = ' '.join(f'{xy[p][0]:.1f},{xy[p][1]:.1f}' for p in view['route'])
    out.append(f'<polyline class="route-line" points="{line}"/>')
    for p in view['places']:
        place = m['places'][p]
        x, y = xy[p]
        text, dx, dy, anchor = place['label']
        quiet = ' is-quiet' if place.get('quiet') else ''
        out.append(f'<g class="route-place{quiet}" data-place="{p}"><circle cx="{x:.1f}" cy="{y:.1f}" r="3.4"/>'
                   f'<text x="{x + dx:.1f}" y="{y + dy:.1f}" text-anchor="{anchor}">{html.escape(text)}</text></g>')
    km, label = view['scale']
    bar = km / 111.32 * k
    out.append(f'<g class="route-scale"><path d="M12,{height - 12}h{bar:.1f}"/><text x="12" y="{height - 17}">{label}</text></g>')
    out.append('</svg>')
    return ''.join(out)


# ---------------------------------------------------------------------------
# HTML
# ---------------------------------------------------------------------------
# The licences ask for a link to themselves. Only the link is added: the words stay as they are.
LICENCES = {'CC BY 2.0': 'licenses/by/2.0', 'CC BY-SA 4.0': 'licenses/by-sa/4.0', 'CC BY-NC-ND 4.0': 'licenses/by-nc-nd/4.0', 'CC0': 'publicdomain/zero/1.0'}


def credit_line(words):
    line = html.escape(curl(words), quote=False)
    for name, path in LICENCES.items():
        if line.endswith(f' {name}.'):
            return f'{line[:-len(name) - 1]}<a href="https://creativecommons.org/{path}/" rel="license noopener" target="_blank">{name}</a>.'
    return line


def build(key, coast):
    m = MAPS[key]
    _, stops = load(key)
    total = len(stops)
    pre = m['prefix']
    out = [START, f'<div class="journey" data-journey="{pre}">']
    # No drawn maps (Andrew, 21 Nov): the only map is the real one the script adds. These boxes stay empty until then.
    out.append('<div class="j-map"><div class="j-gl" aria-hidden="true"></div><svg class="j-lines" aria-hidden="true"></svg><div class="j-pins" aria-hidden="true"></div></div>')
    # First in the page, so a keyboard meets Previous, Next and Skip before the pictures; journey.css draws it last.
    out.append('<div class="j-bar"><button type="button" class="j-prev">Previous</button><p class="j-count" aria-live="polite"></p>'
               f'<button type="button" class="j-next">Next</button><a class="j-skip" href="#{m["after"]}">Skip the map</a></div>')
    out.append('<ol class="j-stops">')
    last_spot = last_file = None
    for n, stop in enumerate(stops):
        view, place = m['stops'][n]
        spot = m['places'][place] if place and n not in m.get('overview', ()) else None
        attrs = ''
        if spot:
            attrs = (f' data-lat="{spot["lat"]:.6f}" data-lon="{spot["lon"]:.6f}" data-zoom="{m["zoom"][view]}"'
                     f' data-label="{html.escape(spot["label"][0])}"')
        if n in m.get('likely', ()):
            attrs += ' data-likely'
        stays = spot is not None and spot is last_spot
        out.append(f'<li class="j-stop{" is-stay" if stays else ""}" id="{pre}-stop-{n + 1}"{attrs}><div class="j-card">')
        date, name = split_date(stop['headline'].strip())
        date_html = f'<span class="route-stop-date">{render_inline(date)}</span> ' if date else ''
        out.append(f'<h3>{date_html}{render_inline(name)}</h3>')
        for para in paragraphs(stop['text']):
            out.append(f'<p>{render_inline(para)}</p>')
        img = IMAGES[key].get(n)
        # The same picture at the same place is shown once, on the first of its stops.
        if img and not img.get('omit') and not (stays and img['file'] == last_file):
            cap = render_inline(re.sub(r'\s+', ' ', stop['caption']).strip()) if stop['caption'] else ''
            credit = img.get('credit') or stop['credit']
            credit_html = f'<span class="route-credit">{credit_line(credit)}</span>' if credit else ''
            # A caption without a closing stop gets one when a credit follows it.
            if cap and credit_html and not re.search(r'[.?!][”’]?$', cap):
                cap = re.sub(r'([”’]?)$', r'.\1', cap, count=1)
            caption = f'<figcaption>{cap}{" " if cap and credit_html else ""}{credit_html}</figcaption>' if (cap or credit_html) else ''
            w, h = img['size']
            out.append(f'<figure><img src="storymap/{pre}/{img["file"]}" alt="{html.escape(img["alt"])}" width="{w}" height="{h}" {lighter(pre, img["file"], w, h)} style="--ar:{w / h:.4f}" loading="lazy" decoding="async"/>{caption}</figure>')
        out.append('</div></li>')
        last_spot, last_file = spot, img and img['file']
    out.append('</ol></div>')
    out.append(END)
    return '\n'.join(out)


def lighter(pre, file, w, h):
    """The lighter copy (tools/build-pictures.py) for the page, with the original after it for a screen that needs more.
    The widths are journey.css's: 300px tall at most, 230px on a phone, and never wider than the card."""
    copy = f'storymap/{pre}/small/{file.rsplit(".", 1)[0]}.webp'
    if not (SITE / copy).exists():
        sys.exit(f'{copy} is missing: run python3 tools/build-pictures.py')
    cw = round(w * min(1, 960 / max(w, h)))
    more = f', storymap/{pre}/{file} {w}w' if w > cw else ''
    return (f'srcset="{copy} {cw}w{more}" '
            f'sizes="(max-width: 900px) min({round(230 * w / h)}px, calc(100vw - 48px)), min({round(300 * w / h)}px, 90vw)"')


def image_sizes():
    """Read width and height of the display copies (JPEG) so the page reserves their space."""
    import struct
    for key, images in IMAGES.items():
        for img in images.values():
            if img.get('omit'):
                continue
            data = (SITE / 'storymap' / MAPS[key]['prefix'] / img['file']).read_bytes()
            i = 2
            while i < len(data):
                if data[i] != 0xFF:
                    i += 1
                    continue
                marker = data[i + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack('>HH', data[i + 5:i + 9])
                    img['size'] = (w, h)
                    break
                i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]
            if 'size' not in img:
                sys.exit(f'Could not read the size of {img["file"]}')


def visible_stops(page_html):
    block = page_html.split(START)[1].split(END)[0]
    stops = []
    for li in re.findall(r'(?s)<li class="j-stop.*?</li>', block):
        strip = lambda s: uncurl(html.unescape(re.sub(r'<[^>]+>', '', s))).strip()
        head = strip(re.search(r'(?s)<h3[^>]*>(.*?)</h3>', li).group(1))
        body = ' '.join(strip(p) for p in re.findall(r'(?s)<p>(.*?)</p>', li))
        cap = re.search(r'(?s)<figcaption>(.*?)</figcaption>', li)
        cap = strip(re.sub(r'(?s)<span class="route-credit">.*?</span>', '', cap.group(1))) if cap else ''
        stops.append((head, body, cap))
    return stops


def check():
    ok = True
    for key, page in PAGES.items():
        original, corrected = load(key)
        shown = visible_stops((SITE / page).read_text())
        if len(shown) != len(original):
            sys.exit(f'{key}: {len(shown)} stops on the page, {len(original)} in the original')
        words = 0
        for n, (orig, corr, (head, body, cap)) in enumerate(zip(original, corrected, shown)):
            date, name = split_date(html.unescape(corr['headline']).strip())
            expect = (uncurl(f'{date} {name}' if date else name), uncurl(plain(corr['text'])),
                      uncurl(re.sub(r'\s+', ' ', corr['caption']).strip()))
            if IMAGES[key].get(n, {}).get('omit') or n not in IMAGES[key]:
                expect = (expect[0], expect[1], '')
            for label, want, got in zip(('headline', 'text', 'caption'), expect, (head, body, cap)):
                if label == 'caption':  # the builder adds a closing stop where a credit follows
                    want, got = (re.sub(r'[.](?=[”"]?$)', '', s) for s in (want, got))
                if want != got:
                    ok = False
                    print(f'MISMATCH {key} stop {n + 1} {label}\n  original: {want}\n  page:     {got}')
            words += len((plain(orig['text']) + ' ' + orig['headline']).split())
        print(f'{key}: {len(shown)} stops, {words} words of headline and text, {len(CORRECTIONS[key])} corrections; '
              + ('page matches the original apart from the listed corrections' if ok else 'DIFFERENCES FOUND'))
    for key in PAGES:
        print(f'\nCorrections, {key}:')
        for n, field, old, new in CORRECTIONS[key]:
            print(f'  stop {n + 1} {field}: {old!r} -> {new!r}')
    sys.exit(0 if ok else 1)


def main():
    if '--check' in sys.argv:
        check()
    coast_file = SRC / 'coast.json'
    coast = json.loads(coast_file.read_text()) if coast_file.exists() else {}
    if '--coast' in sys.argv:
        folder = sys.argv[sys.argv.index('--coast') + 1]
        for key, m in MAPS.items():
            for vkey, view in m['views'].items():
                if view['coast']:
                    coast[f'{key}/{vkey}'] = coast_paths(folder, view['coast'], view['bbox'])
        coast_file.write_text(json.dumps(coast, separators=(',', ':')))
    image_sizes()
    for key, page in PAGES.items():
        path = SITE / page
        text = path.read_text()
        if START not in text:
            sys.exit(f'{page}: markers not found; add the start and end markers where the map belongs')
        text = text.split(START)[0] + build(key, coast) + text.split(END)[1]
        path.write_text(text)
        print(f'built {page}')


if __name__ == '__main__':
    main()
