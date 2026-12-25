# September 11 scenes · Progress

Working log for the playable sketches. Keyed by event ID in `911/events.json`. Scene numbers follow `tools/911-storyboard.md`. Shared pieces stay loose until the individual drawings are agreed.

| Scene | Event ID | Drawing | Photograph |
|---|---|---|---|
| 01 | `clean-break` | Awaiting review | Missing. See below. |
| 02 | `north-tower-studio` | Accepted | Research copy. Original page, date and credit unconfirmed. |
| 16 | `building-7-collapse` | Awaiting review. Drawn ahead of 03 by request. | Library of Congress slide dated September 11, 2001. Photographer unattributed. |
| 25 | `odigo-haaretz` | Awaiting review. Drawn ahead of 03 by request. | Research copy of the Odigo program. Original page, author and date unconfirmed. |
| 03–34 | All others, in storyboard order. 03 is next. | Not started | See the storyboard and the leads below |

## 01 · `clean-break`

- **Photo gap.** A dated, credited photograph of Richard Perle or a named co-author, ideally from 1996 and with papers on a desk. The local archive has no picture of any of the seven people named in the record, and none of Benjamin Netanyahu from 1996. The scene ends on the finished drawing. Set `photo` in the scene file when an original turns up.
- **Checked.** Every frame of `DW_wtx6jTP5` (a handwritten board and the speaker), all transcripts and capture metadata, and text recognized in the 11,340 extracted frames. About 40 of 171 captures were also viewed as contact sheets. The rest were checked by text only.
- **Passed over.** The C-SPAN frame in `DWEtPGrkRCF` shows Netanyahu in 2002 and belongs to scene 27.
- **Source gap.** The archive links to the paper and holds no saved copy of its text. The record `1996-clean-break-001` puts “regime change” in quotation marks. Check that wording against the paper before repeating it. The sketch uses only the Iraq passage already quoted in the event.
- **Map.** Borders and rivers are plotted by hand from approximate coordinates. Treat them as a sketch.

## 16 · `building-7-collapse`

- **Lead.** `DdKUxQDA2lr`, captured December 25, 2026. The video is saved locally only. Run `node tools/publish-media.mjs DdKUxQDA2lr` before this capture goes public.
- **Picture.** Slide 61 of 250, LC-DIG-ppmsca-02121-0061, Library of Congress, Prints & Photographs Division. The library received the set from the New York District Attorney’s office and lists it as public domain; privacy and publicity rights may apply. The preview copy is the full frame at 2400 pixels, `storyboard/building-7-loc-61.jpg`. The time of day isn’t recorded. The red bracket is ours.
- **Fall.** The roof follows the curve the National Institute of Standards and Technology (NIST) fitted to its video measurements in NCSTAR 1A, in real time. One scale, 1.333 units to the foot, is set at the near corner of the roof. The drawing starts with the roofline. The east penthouse sank 6.9 seconds earlier and can’t be seen from this side.
- **Floor plans.** All 82 columns, plotted from the NIST framing plan. Both models are sped up equally, about three times: one second of the model takes three tenths of a second. The federal one spaces the core columns evenly from 4.8 to 7.4 seconds after column 79; the report gives the range and the east-to-west order.
- **Separate from the towers.** The 2.25 seconds belongs to Building 7 only.
- **Source gaps.** The model files NIST withheld, the source of the sulfur in the steel and any cause named by the Alaska team.
- **Not used.** `storyboard/scene-16.png` is a frame from a repost and shows a stranger’s face.

## 25 · `odigo-haaretz`

- **Lead.** `DhGRb4Wyg0N`, captured December 25, 2026. It is another edit of the conversation in `Dg8Ap8OQc66`. The reported facts were already in `2001-odigo-001`. The new material is the footage of the Odigo program at 0:07–0:14. The video is saved locally only. Run `node tools/publish-media.mjs DhGRb4Wyg0N` before this capture goes public.
- **Picture.** The still at 13.1 seconds, kept in the private preview as `storyboard/scene-25.png`. It shows Odigo’s People Finder and a message window with an empty text field, under the heading “Odigo skins”. Find the original page to date it. The interface may differ from the version in use in September 2001. A photograph of the team or the Herzliya office is still wanted.
- **Clock.** The hands sit near 1:45, which is two hours before 8:46 Eastern in Israeli time that day. The accounts say about two hours and give no clock time.
- **Drawn as context.** The office, the servers and the overhead lines are generic. The building is the FBI’s headquarters in Washington. The archive doesn’t say which FBI office received the address.
- **Source gaps.** The text of the messages, any statement by the two employees and any result from the FBI inquiry. Newsbytes and Computerworld disagree on whether the message mentioned the World Trade Center.
- **Scene 26.** `odigo-diamandis` covers the second account. This scene already uses it, so 26 could become a short continuation.

## New photo leads from the local search

These are frames from reposts. Dates and credits are unknown unless stated.

- **14 · `south-tower-impact`** — `DWZbkWuiv4r/frames/f001.png` at 0:00, top half. Wide skyline with a fireball at the towers. The color looks graded.
- **21 · `jennings-evacuation`** — No picture yet. The Internet Archive item `BarryJennings` holds two interview recordings, `1034.Barry_jennings1.mp3` (9:57) and `BarryJenningsUncut.mp3` (20:44). Neither has been checked against an original.
- **23 · `passport-recovery`** — `DYHf6vexwiv/frames/f036.png` at 1:10. A CNN banner about the passport. Shows the coverage. The storyboard asks for Detective Chin or the recovery area.
- **09 · `options-review`** — `DYHf6vexwiv/frames/f067.png` at 2:12. C-SPAN coverage of the Commission report’s release. Speaker unidentified.
- **Nothing usable found** for scenes 03–08, 10, 11, 13, 17, 26, 28 and 30–34.

## Adding a scene

Add `911/studio/scenes/<event-id>.js`, list it in `911/studio/scenes.js` and give the event its `questions`. A scene supplies its text, beats and a `paint` function. `911/studio/pen.js` has the shared line helpers. A picture can bring its own `ring` for the red pencil mark, its own `label` for the last beat and its own `frame` size. Set `traced` when the drawing lines up with it. A question can cite more than one passage of its record through `also`. Keep captions near 115 characters so they hold to three lines on a phone. Run `node tools/check-911.mjs` and `node tools/studio-smoke.mjs <origin> <event-id>`. Scene 01 ends with its line running out of frame as water, close to where scene 02 begins.
