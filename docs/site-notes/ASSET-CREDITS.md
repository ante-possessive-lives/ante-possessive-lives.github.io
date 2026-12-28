# Local Asset Register

This register supplements the visible captions and the bibliography. The page itself remains the primary location for reader-facing credit. Update both places when replacing an asset.

## Theory & Method

| File | Use | Source and status |
| --- | --- | --- |
| `mani-map-tulane.jpg` | Figure I.IV, Maní Land Treaty Map | Gaspar Antonio Chi, 1557, version of 1596 (the Latin American Library’s exhibit dates this sheet "1596 [1557]"). Photograph by the Latin American Library, Tulane University, 5806 x 7681 px, from exhibits.tulane.edu; cropped to the sheet, 3000 px wide, no other processing. Copyright retained by the library under U.S. law. Replaced the screenshot `mani-land-treaty-map-1557-enhanced.png` on 13 Dec 2026. |

## Adam Saffin

| File | Use | Source and status |
| --- | --- | --- |
| `adam-archive-manuscript.jpg` | Figure 2.1, manuscript testimony | Project research photograph. The published transcription cited on the page is Abner C. Goodell Jr., “John Saffin and His Slave Adam,” *Publications of the Colonial Society of Massachusetts* 1 (1895), 85–112. A more specific scan or photographer record was not preserved. |
| `adam-new-england-map-1677.jpg` | Figure 2.2, regional context | John Foster, *A Map of New-England*, London, 1677. Norman B. Leventhal Map & Education Center, Boston Public Library (call number G3720 1677.F77), via Wikimedia Commons, CC BY 2.0. Display copy, 1800 px. Replaced the 2007 Wikimedia “Plymouth Colony” map on 21 Nov 2026 (period sources only, no modern or drawn maps). |
| `adam-colonial-new-england-map.jpg` | Figure 2.4, left comparison map | “[Map of eastern Massachusetts and vicinity],” undated (catalogued as [1711], but it names Petersham, a town so named in 1754), Norman B. Leventhal Map & Education Center, Boston Public Library, via Wikimedia Commons, CC BY 2.0. |
| `adam-indigenous-territories-map.jpg` | Figure 2.4, right comparison map | Jenny Davis and Lisa Brooks, “Map 4. The environs of Kwinitekw,” in *The Common Pot* (2008). Reading-derived image; reuse should be reassessed if the project moves beyond its present scholarly and educational context. |
| `display/new-england-1677-detail.webp` | Landing-page Adam card | Detail of `adam-new-england-map-1677.jpg` (John Foster, 1677; see its row), cropped; shown in grey by the page. CC BY 2.0. Replaced `new-england-map-banner.jpg`, a modern drawn map with no recorded source, which is no longer shown. |
| `social-preview.jpg` | Share card, the picture shown when the link is sent | Details of `adam-new-england-map-1677.jpg` (John Foster, 1677; CC BY 2.0) and `juan-patricio-map-historical.webp` (Joaquín Hübbe, Andrés Aznar Pérez and C. Hermann Berendt, 1878); see their rows. Drawn 14 Dec 2026. |

## Juan Patricio

| File | Use | Source and status |
| --- | --- | --- |
| `juan-patricio-archive-cover.jpg` | Figure 3.1, certified proceedings | The archive’s later cover sheet for the 1696 certified copy of the proceedings against Juan Patricio, associated with the Archivo General de Indias material used by the project. |
| `juan-patricio-map-historical-matched.webp` | Figure 3.2, historical slider layer as shown | Crop of `juan-patricio-map-historical.webp` (next row), enlarged evenly so it covers the same area as the modern map at about the same scale. Not warped or retouched. |
| `juan-patricio-map-historical.webp` | Figure 3.2, historical slider layer | Detail from Joaquín Hübbe, Andrés Aznar Pérez and C. Hermann Berendt, *Mapa de la Península de Yucatán*, 1878. Norman B. Leventhal Map & Education Center, Boston Public Library (ark:/50959/4m90fj51b). |
| `juan-patricio-map-modern.webp` | Figure 3.2, contemporary slider layer | Contemporary Google Maps view, as credited on the page. Platform terms and reuse status should be checked before republishing the asset in another context. |
| `juan-patricio-hero.jpg` | Juan Patricio page artwork | Image from the Juan Patricio case team’s research files, associated with the 1696 *compulsa* held in the Archivo General de Indias. |
| `display/yucatan-espinosa-detail.webp` | Landing-page Juan Patricio card | Detail of `juan-patricio-map-historical.webp` (Joaquín Hübbe, Andrés Aznar Pérez and C. Hermann Berendt, 1878; see its row), cropped; shown in grey by the page. Replaced `yucatan-map-banner.jpg`, a modern drawn map with no recorded source, which is no longer shown. |

## Contributor portraits

| File | Credit |
| --- | --- |
| `headshot-david-kazanjian.jpg` | David Kazanjian portrait, unaltered from his University of Pennsylvania profile at the Center for Latin American and Latinx Studies (https://clals.sas.upenn.edu/people/david-kazanjian), copied 27 December 2026. |
| `headshot-andrew-cao.jpg` | Andrew Cao portrait. |
| `headshot-braden-lipman.jpg` | Braden Lipman portrait. |
| `headshot-gabriela-chavez-hernandez.jpg` | Gabriela Chavez Hernandez portrait. |

## Story maps (built into the case pages, 21 November 2026)

The two story maps were first published with Knight Lab StoryMapJS (Gabriela Chavez Hernandez, Juan Patricio; Braden Lipman, Adam Saffin). With both authors' and Professor Kazanjian's agreement they are now built into `juan-patricio.html` and `adam.html` by `tools/build-storymaps.py`. The original Knight Lab files are kept unchanged in `docs/storymaps/*.published.json`; the original maps stay online at their Knight Lab addresses and are linked under each map.

- **Words.** Every headline, paragraph and caption is copied by the script from the original files. The only edits are the spelling corrections listed at the top of the script. `python3 tools/build-storymaps.py --check` compares the pages with the originals.
- **Maps.** A real map: OpenStreetMap data (© OpenStreetMap contributors, ODbL) in the OpenMapTiles schema, loaded from tiles.openfreemap.org (OpenFreeMap, free, no account) and credited on the map. Drawn in the browser by MapLibre GL JS 6.22.0 (BSD-3-Clause), stored in `site/vendor/maplibre/` with its licence. Colours are the site's own, set in `site/journey.js`. Pins are the authors' positions except those listed as moved in `tools/build-storymaps.py`. Until 13 December 2026 the maps used Leaflet with OpenStreetMap's standard tiles.
- **Pictures.** Display copies (JPEG, long side 600 to 1400 px) of the pictures the authors uploaded to Knight Lab, in `site/storymap/jp/` and `site/storymap/adam/`. Captions are the authors'. Alternative text was added for screen readers.

| File | Stop | Source and status |
| --- | --- | --- |
| `jp/00-sealed-paper.jpg` | 1 | Authors' caption: "Image from Yucatán Court Files." Screenshot from the case team's research files; no scan identifier recorded. |
| `jp/01-santo-domingo-1665.jpg` | 2 | Johannes Vingboons, bird's-eye view of Santo Domingo, c. 1665. Nationaal Archief, Atlas of Mutual Heritage (AMH-6754-NA), via Wikimedia Commons. Public domain. |
| `jp/02-yucatan-1878.jpg` | 3 | Joaquín Hübbe and Andrés Aznar Pérez, revised by C. Hermann Berendt, *Mapa de la Península de Yucatán* (Mérida: B. Aznar Pérez y Ca., 1878). Leventhal Map & Education Center, Boston Public Library (ark:/50959/4m90fj51b). No known copyright restrictions. Crop of the library scan to exactly the area of the author's screenshot (feature match, 671 of 695 points), substituted 14 Dec 2026. |
| `jp/03-tahmek-city-hall.jpg` | 4 | Photograph, `IMG_4055.jpeg`, iPhone XR, taken 6 March 2024 (its own data); one of the 2024 Tahmek set in Professor Kazanjian's Drive. Photographer not recorded. |
| `jp/04-hacienda.jpg` | 5 | Paul Alexander Bartlett, pen-and-ink drawing captioned "Hacienda de Teya, Yucatán: residence. 1700." in *The Haciendas of Mexico: An Artist's Record* (University Press of Colorado, 1990); Project Gutenberg ebook 48053, whose copyright note gives CC BY-NC-ND 4.0. The authors' copy came through Geo-Mexico. Use it whole and unaltered. |
| `jp/05-entiende-el-perro.jpg` | 6 | Authors' credit: "Yucatán Court Documents". Screenshot of three lines of the *compulsa*. |
| `jp/06-highway-180.jpg` | 7 | Eternalsleeper, 6 Jan 2007, Highway 180 from Mérida toward Cancún, via Wikimedia Commons (`MX 180 toward Cancun.jpg`). Public domain. Replaced on 14 Dec 2026 a street-view style screenshot with no recorded source. |
| `jp/07-tahmek-church-2021.jpg` | 8 | Sharon Hahn Darlin, 17 April 2021, via Wikimedia Commons (`Parroquia de San Lorenzo, Tahmek, Yucatan, Mexico, 17 Abril 2021.jpg`). CC BY 2.0. Replaced on 14 Dec 2026 a screenshot of the same front with no recorded source. |
| `jp/08-tahmek-church-street.jpg` | 9 | Sharon Hahn Darlin, 2021, via Wikimedia Commons (`Parroquia de San Lorenzo, Tahmek, Yucatan, Mexico - Marzo 2021.jpg`). CC BY 2.0. |
| `jp/09-barrio-de-santiago.jpg` | 10 | Inri, 2012, via Wikimedia Commons (`Parque del barrio de Santiago, Mérida, Yucatán (01).JPG`). CC0. |
| `jp/10-court-page.jpg` | 11 | Page of the *compulsa*, uploaded as `AGI_MEX_0368_0005.jpg`, from the case team's research files. |
| `jp/11-sentence-page.jpg` | 12 | Page of the *compulsa*, uploaded as `AGI_MEX_0368_0876.jpg`, from the case team's research files. |
| `jp/12-san-juan-de-ulua.jpg` | 13 | August Dominus, 2022, via Wikimedia Commons (`Utvrda San Juan de Ulua, Veracruz 2022.jpg`). CC BY-SA 4.0. |
| `adam/00-record-volume.jpg` | 1 | Spine reads "58, Court Files Suffolk, 5739 to 5877, May 1703 to Oct. 17[03]": Suffolk Court Files, vol. 58, Massachusetts Archives. Last digit worn. Uploaded as `IMG_0851 (1).jpg`; photographer not recorded. |
| `adam/01-farm-plan.jpg` | none | No longer shown; removed from the site 14 Dec 2026. A photograph, with a pencil on it, of the same plan of Bristol as `09-bristol-woodbury.jpg`, which replaced it at stop 2 on 13 Dec 2026. |
| `adam/02-state-street.jpg` | 3, 6 | Painting of a Boston street leading to the Town House, uploaded as `Boston Estate.jpg`. Identified 13 Dec 2026 as James Brown Marston, *State Street, 1801*, Massachusetts Historical Society (Artwork 02.007, masshist.org/database/42), by comparison with the Society's online record. Reuse terms should be checked. |
| `adam/03-boston-1728.jpg` | 4 | William Burgis, plan of Boston dedicated to Governor Burnet, 1728. Library of Congress (2011589334), via Wikimedia Commons. Public domain. |
| `adam/04-beacon-hill.jpg` | 5 | *Beacon Hill, from Mt. Vernon St., near the Head of Hancock St.* Lithograph, J. H. Bufford, 1858, from a drawing made on the spot by J. R. Smith in 1811–12. Library of Congress (2002725395), via Wikimedia Commons. Public domain. Cropped to the printed border and title. |
| `adam/06-long-wharf.jpg` | 7 | Paul Revere, view of British troops landing in Boston in 1768 (named in the print itself). Copy used by the original StoryMap; holding library not recorded. |
| `adam/07-boston-waterfront.jpg` | 8 | John Carwitham, *A South-East View of the City of Boston in North America*. Yale Center for British Art (B1995.13.7), via Wikimedia Commons, CC0. A sharper copy of the print the author used (his upload was 250 px wide), substituted 21 Nov 2026. |
| `adam/08-town-house.jpg` | 9, 13 to 21 | *A S.W. View of the State House in Boston*, signed S. Hill, *Massachusetts Magazine*, July 1793: the brick building of 1712–13, not the first Town House (burned 1711). New York Public Library (Hades-118299-54245), via Wikimedia Commons. Public domain. Cropped to the sheet. |
| `adam/10-castle-island.jpg` | 11 | Wolfgang William Romer, plan of Castle Island, 1705. British Library (companion profiles are Maps K.Top.120.39.b). Matched by eye to Digital Commonwealth commonwealth:hx11z581p: no known copyright restrictions, scan labelled CC BY-NC-SA 4.0. |
| `adam/21-proposal-register.jpg` | 22 | *New England Historical and Genealogical Register* 31 (January 1877), 115, from the Internet Archive scan. Public domain. Replaced on 14 Dec 2026 a screenshot of the same lines with a yellow highlight. It prints the name "adam Laffin". |

**Replaced:** the picture for Adam stops 10 and 12 (`Bristol.gif`, a plan headed "Bristol circa 1670" showing a castle, the Avon and the Frome) shows Bristol in England. It is replaced by `adam/09-bristol-woodbury.jpg`, a display copy of Samuel Woodbury's plan of Bristol (c. 1690–1730, original in Bristol Town Hall) already used on the Adam page. The original picture remains in the Knight Lab map.

## Provenance rule

Do not invent a creator, collection, date, license, or scan identifier when the project record is incomplete. Retain the qualified description, locate a better source record, or replace the image with a verifiable alternative.
