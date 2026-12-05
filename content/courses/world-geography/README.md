# World Geography: People and Places

A focused course about how places, people and environments are connected, from Justin's handoff of December 2026 (it replaces the earlier geography draft). Eighteen lessons in four sections, most of them grounded in Southeast Asia with comparisons from around the world. It is open on every device (`open: true` in `src/content/courses.ts`), at `/course/world-geography`.

| Section | Lessons |
|---|---|
| Explaining places (`explaining-places`) | 1–3 |
| Land, water and climate (`land-water-climate`) | 4–8 |
| Population, movement and cities (`population-movement-cities`) | 9–13 |
| Resources and global connections (`resources-global-connections`) | 14–18 |

The lesson ids keep the handoff's stable ids (`wg-02-…`, `wg-19-…`), which are not consecutive; the lessons are numbered 1–18.

## How the lessons are built

- **Read teaches; it asks nothing.** No warm-up and no quick check, as the handoff asks ("Read does not require an activity or quiz"). Reading length and level are set in `READING_LIMITS` in `scripts/check_lesson.py` (260–480 words, simpler 140–300).
- **Two pictures per lesson**: real, credited photos, maps and satellite images (JPEGs in `visuals/`, `WG-NN-A.jpg` and `WG-NN-B.jpg`) and original diagrams (SVGs, `WG-NN-B.svg`). Either slot can hold either kind (`geographyPictureSchema` in `src/content/schema.ts`). The diagrams are drawn to `docs/content/VISUALS_SPEC.md` and translated into each language (`<code>/visuals/`).
- **No Watch step** (`watch: null`): no video has been screened or approved. The handoff's short written alternatives are kept below for when a video is chosen.
- **No section checks yet**: the handoff asks for no extra quizzes. A check added in `quizzes/` (two questions per lesson, `docs/content/QUIZ_SPEC.md`) would show on the map once `hasSectionChecks` is turned on in `src/courses/world-geography/content.ts`.
- **No recordings yet**: Listen uses the device's voice (`SKIPPED_COURSES` in `tools/audio/utterances.ts`). Record with `npm run audio:generate -- --all-courses` on a computer that can run the voice models, then take the course out of that list.
- **Translations**: Bahasa Indonesia, Bahasa Melayu, Tiếng Việt and ภาษาไทย, drafted by AI like the other courses and flagged for native-speaker review (terms in `docs/translation/<code>/notes/courses/world-geography/TERMS.md`).

## Pictures

Every real picture was resized and saved as a JPEG on this site; nothing is loaded from another server. Each lesson's credit gives the title, creator, date, licence and what was changed, and Credits lists them all.

| Lesson | File | What | Creator | Licence | Source |
|---|---|---|---|---|---|
| 1 | `WG-01-A.jpg` | Mercator-projection.jpg | Mdf, from NASA Blue Marble images | Public domain | [record](https://commons.wikimedia.org/wiki/File:Mercator-projection.jpg) |
| 1 | `WG-01-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 2 | `WG-02-A.jpg` | Topographic30deg N0E90.png | Koba-chan, DEMIS Mapserver | CC BY-SA 3.0 | [record](https://commons.wikimedia.org/wiki/File:Topographic30deg_N0E90.png) |
| 2 | `WG-02-B.jpg` | Southeast Asia location map.svg | Hariboneagle927 | Public domain | [record](https://commons.wikimedia.org/wiki/File:Southeast_Asia_location_map.svg) |
| 3 | `WG-03-A.jpg` | Earthshots: Singapore, 1973 | USGS / Landsat, via Earthshots | Public domain (USGS-produced Landsat imagery) | [record](https://eros.usgs.gov/earthshots/singapore) |
| 3 | `WG-03-B.jpg` | Earthshots: Singapore, 2018 | USGS / Landsat, via Earthshots | Public domain (USGS-produced Landsat imagery) | [record](https://eros.usgs.gov/earthshots/singapore) |
| 4 | `WG-04-A.jpg` | Mekong Floods Fill Tonle Sap | Jacques Descloitres, MODIS Land Rapid Response Team, NASA GSFC | NASA media guidelines (educational use with credit) | [record](https://science.nasa.gov/earth/earth-observatory/mekong-floods-fill-tonle-sap-1778/) |
| 4 | `WG-04-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 5 | `WG-05-A.jpg` | Rain clouds over Singapore (1773348042).jpg | Koshy Koshy | CC BY 2.0 | [record](https://commons.wikimedia.org/wiki/File:Rain_clouds_over_Singapore_(1773348042).jpg) |
| 5 | `WG-05-B.svg` | Original diagram (timeline) | Thinkerwell | — | — |
| 6 | `WG-06-A.jpg` | Mangrove Forest Sungei Buloh.jpg | Anish Sheela | CC BY 4.0 | [record](https://commons.wikimedia.org/wiki/File:Mangrove_Forest_Sungei_Buloh.jpg) |
| 6 | `WG-06-B.jpg` | Coral reef with signs of bleaching | NOAA | Public domain (NOAA image, with credit) | [record](https://www.noaa.gov/office-education/data-in-classroom/news/data-in-classroom-coral-bleaching-update-july-2022) |
| 7 | `WG-07-A.jpg` | Indonesia pays heavy price for proximity to plate boundary (Merapi) | Jack Lockwood / USGS | Public domain (USGS photograph) | [record](https://www.usgs.gov/media/images/indonesia-pays-heavy-price-proximity-plate-boundary) |
| 7 | `WG-07-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 8 | `WG-08-A.jpg` | Vietnam's Mekong Delta | ESA / Envisat ASAR | CC BY-SA 3.0 IGO | [record](https://commons.wikimedia.org/wiki/File:Vietnam%27s_Mekong_Delta.jpg) |
| 8 | `WG-08-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 9 | `WG-09-A.jpg` | Ulaanbaatar skyline (2536894811).jpg | Francisco Anzola | CC BY 2.0 | [record](https://commons.wikimedia.org/wiki/File:Ulaanbaatar_skyline_(2536894811).jpg) |
| 9 | `WG-09-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 10 | `WG-10-A.jpg` | Singapore-Johor Causeway.jpg | Calvin Teo | CC BY-SA 3.0 | [record](https://commons.wikimedia.org/wiki/File:Singapore-Johor_Causeway.jpg) |
| 10 | `WG-10-B.svg` | Original diagram (illustration) | Thinkerwell | — | — |
| 11 | `WG-11-A.jpg` | As Jakarta Grows, So Do the Water Issues (1990) | NASA Earth Observatory / Lauren Dauphin, with USGS Landsat data | NASA media guidelines (educational use with credit) | [record](https://science.nasa.gov/earth/earth-observatory/as-jakarta-grows-so-do-the-water-issues-148303/) |
| 11 | `WG-11-B.jpg` | As Jakarta Grows, So Do the Water Issues (2019) | NASA Earth Observatory / Lauren Dauphin, with USGS Landsat data | NASA media guidelines (educational use with credit) | [record](https://science.nasa.gov/earth/earth-observatory/as-jakarta-grows-so-do-the-water-issues-148303/) |
| 12 | `WG-12-A.jpg` | Market Hanoi - Fruits and Vegetables.jpg | Bo.botones | CC BY-SA 4.0 | [record](https://commons.wikimedia.org/wiki/File:Market_Hanoi_-_Fruits_and_Vegetables.jpg) |
| 12 | `WG-12-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 13 | `WG-13-A.jpg` | SBS Transit Citaro Ramp.jpg | SBS6679D | CC BY-SA 3.0 | [record](https://commons.wikimedia.org/wiki/File:SBS_Transit_Citaro_Ramp.jpg) |
| 13 | `WG-13-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 14 | `WG-14-A.jpg` | Banaue RiceTerraces.jpg | Jose B. Cabajar (Cabajar on Wikimedia Commons) | CC BY-SA 3.0 | [record](https://commons.wikimedia.org/wiki/File:Banaue_RiceTerraces.jpg) |
| 14 | `WG-14-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 15 | `WG-15-A.jpg` | Geothermal power plant near Berastagi, Karo.jpg | Kenrick95 | CC BY-SA 3.0 | [record](https://commons.wikimedia.org/wiki/File:Geothermal_power_plant_near_Berastagi,_Karo.jpg) |
| 15 | `WG-15-B.jpg` | Solar array, Marine Corps Air Ground Combat Center | Pfc. Jeremiah Handeland, US Marine Corps (via the US Energy Information Administration) | Public domain | [record](https://www.eia.gov/energyexplained/solar/solar-energy-and-the-environment.php) |
| 16 | `WG-16-A.jpg` | Container port (12848714813).jpg | Kimon Berlin | CC BY-SA 2.0 | [record](https://commons.wikimedia.org/wiki/File:Container_port_(12848714813).jpg) |
| 16 | `WG-16-B.jpg` | Port of Rotterdam, Netherlands (ISS011-E-7380) | NASA / ISS Crew Earth Observations, Johnson Space Center | NASA media guidelines (educational use with credit) | [record](https://science.nasa.gov/earth/earth-observatory/port-of-rotterdam-netherlands-5591/) |
| 17 | `WG-17-A.jpg` | Jatiluwih rice terraces.jpg | Imacim | CC BY-SA 4.0 | [record](https://commons.wikimedia.org/wiki/File:Jatiluwih_rice_terraces.jpg) |
| 17 | `WG-17-B.svg` | Original diagram (diagram) | Thinkerwell | — | — |
| 18 | `WG-18-A.jpg` | MarinaBarrage-Singapore-20081129.jpg | Shiny Things | CC BY 2.0 | [record](https://commons.wikimedia.org/wiki/File:MarinaBarrage-Singapore-20081129.jpg) |
| 18 | `WG-18-B.jpg` | Benthemplein terrain basket gestion eau.jpg | Cathrotterdam | CC BY-SA 4.0 | [record](https://commons.wikimedia.org/wiki/File:Benthemplein_terrain_basket_gestion_eau.jpg) |

### Still to check

- **Small images**: `WG-07-A.jpg` (Mount Merapi, USGS: the original is only 350×229) and `WG-15-B.jpg` (solar array, EIA: 400×267) are shown at their original size. Replace them if a larger copy with the same rights turns up.
- **Waiting for the file**: `WG-06-B.jpg` (a coral reef), `WG-08-A.jpg` (the Mekong Delta), `WG-15-A.jpg` (the geothermal plant near Berastagi) and `WG-18-A.jpg` (Marina Barrage). Wikimedia Commons refused the download from the build machine, and the NOAA reef photo's page does not allow downloading; the coral reef needs a different licensed photo. Until a file is in `visuals/`, its lesson shows no picture in that slot and Credits leaves it out.
- **A geography teacher** should check the facts, and a partner organisation the sensitive topics flagged in `sensitiveNotes` (disaster risk in Lesson 7, climate change in Lesson 8, migration in Lesson 10, Balinese water temples in Lesson 17).

## Written Watch alternatives (from the handoff)

For when a video is screened for a lesson. Until then the lessons have no Watch step.

**Lesson 1: How do map choices change what we notice?.** A globe shows a continuous curved surface. When that surface is represented on a flat world map, the mapmaker chooses which properties to preserve most closely and which distortions to accept.

**Lesson 2: How can a region cross national borders?.** One map can show national borders while another shows shared seas and routes. Both describe the region, but they draw attention to different relationships.

**Lesson 3: How can we explain a changing coastline?.** A sequence of satellite images can make a changing coastline visible. Written project records help explain the purpose of some changes, while people's experiences and ecological effects require other evidence.

**Lesson 4: How do rivers build places and connect people?.** A river basin can contain many tributaries and settlements. Follow the illustrated water route from uplands to the delta, then notice how sediment and seasonal flow connect distant places.

**Lesson 5: Why do seasons bring different kinds of weather?.** Winds do not stay the same throughout the year in monsoon regions. The season diagram shows how changing wind patterns can bring different rainfall conditions, while individual days still vary.

**Lesson 6: How do coastal ecosystems support people and places?.** A coastal ecosystem has connections above and below the water. The mangrove and reef photographs show different habitats; the reading explains how sediment, wave energy and livelihoods can connect places beyond one beach.

**Lesson 7: Why do people live near mountains and volcanoes?.** A plate boundary can help explain the location of mountains, earthquakes and volcanoes. The subduction schematic explains one physical process. The reading adds buildings, exposure, warnings and resources to explain disaster risk.

**Lesson 8: How are communities adapting to a changing climate?.** Rising seas and sinking land can both change a coast's relative height. The delta illustration follows water through different zones and shows why adaptation needs information about local conditions and people's livelihoods.

**Lesson 9: Why do people live in some places more than others?.** Imagine a map viewed from far away, then zoomed into one city. The national average stays the same, but the closer view shows where people actually concentrate and why local information matters.

**Lesson 10: Why do people move between places?.** The same border-crossing route can be used by people with very different circumstances. A geographical account needs evidence about the people, time, and setting as well as the route.

**Lesson 11: How do cities grow and change?.** The Jakarta image pair records changes in buildings and land cover. The Hanoi and Nairobi accounts add questions about flood exposure and service networks that the image pair cannot answer by itself.

**Lesson 12: How are rural places and cities connected?.** Follow an illustrative basket of vegetables from a grower through transport and a market to a household. Then follow payments and information in the other direction to see why the connection is more than a one-way delivery.

**Lesson 13: What makes a place accessible?.** A journey includes several connected stages: leaving home, reaching a stop, using transport, and reaching the destination. An improvement to one stage can help, but barriers at another stage can still prevent the whole trip.

**Lesson 14: How does the food on a plate connect different places?.** Follow the rice diagram from the field to a household. Water supports production, while processing, transport and markets connect the field to consumers; a problem at one stage can affect other stages.

**Lesson 15: Why do places use different sources of energy?.** Follow an energy source through generating equipment and connections to a home. The resource is only the first part of a system: equipment, networks and maintenance make the energy useful.

**Lesson 16: How do ports connect distant places?.** Follow this illustrative journey in words: a producing port sends goods through an intermediate shipping hub, then to another port and onward inland. The port photographs show real infrastructure, but do not document a named product's complete journey.

**Lesson 17: How do people share and change a landscape?.** Trace the diagram from the water source to connected fields. The landscape is sustained by water, farming work, institutions and cultural practices, so a change to land use can influence several parts at once.

**Lesson 18: How can we explain a place through its connections?.** Compare the Marina Barrage and dry Benthemplein photographs with their source explanations. Revisit the port photographs from Lesson 16 if useful. Physical appearance, transport connections and water-management functions each add a different part of the explanation.
