1. PASS — Alice signed in; dashboard displayed Owned by me and Shared with me. Screenshot: 02-dashboard.png.
2. PASS — Created and renamed QA collaboration test; bold, italic, underline, H1, H2 and both list types remained visible after reload. Screenshot: 03-reloaded.png.
3. PASS — On retest, clicking the visible Upload text opened the chooser; Markdown imported as an editable heading and list, and the PDF produced “not an accepted file type.” Earlier clicks targeted the hidden button; the initial FAIL was incorrect. Screenshots: 21-import.png, 22-pdf-error.png.
4. PASS — Shared as Can edit; Bob's separate incognito dashboard showed the document and role, and he opened it. Screenshots: 04-share.png, 05-bob-dashboard.png, 06-bob-editor.png.
5. PASS — Alice's LIVE-ALICE appeared in Bob's open editor without reload; Bob's avatar appeared for Alice. Screenshots: 07-alice-live.png, 08-bob-live.png.
6. PASS — Viewer reload showed Read-only document and typing did not change content; commenter reload also blocked typing and allowed a comment. Screenshots: 09-viewer.png, 10-commenter.png.
7. PASS — Bob posted a selection comment; Alice replied and resolved it. Note: the selected excerpt shown was “ading two” when using the accessibility selection action. Screenshots: 10-commenter.png, 11-resolved.png.
8. PASS — Saved two versions, viewed first-version diff, restored first; Bob's open view reflected the restored content. Screenshots: 12-version-diff.png, 13-bob-restored.png.
9. PASS — Markdown export downloaded; the saved file contained the document text, headings and lists. Screenshot: 14-download.png; file: QA collaboration test.md.
10. PASS — After access removal, Bob's reloaded document URL showed Page not found and his dashboard showed no shared documents. Screenshots: 15-revoked.png, 16-bob-revoked-dashboard.png.
11. PASS — Bob signed out and a direct document visit redirected to sign-in. Screenshot: 17-signed-out.png.
Mobile/console: At 390px dashboard and editor rendered but appeared largely unstyled; editor toolbar labels ran together, and the dashboard Delete control sat at the edge. Screenshots: 19-mobile-dashboard.png, 20-mobile-editor.png. Console showed Clerk development-key and Apollo extension warnings; navigating away from editor showed a WebSocket closed-before-established warning. Console was not continuously monitored for the entire flow.
