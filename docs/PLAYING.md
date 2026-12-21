# Player guide

## Follow the review

When a Stockfish practice game ends, Knightly shows the result and its cause. **Review game** opens that game's moves. **Rematch** starts again with the same color and strength. **New game** opens setup. Close the popup to inspect the final board.

Tap **Next** to follow the recorded moves. Tap **Explain** for a comparison of the move and the engine choice. **Best** plays the recommended replacement on the board and inserts a blue, indented line under the original move. If the player already found the best move, the board shows that same move.

In this view **Explain** asks Stockfish for a possible continuation. Tap a move to see its position. **Resume** returns to the original move, score and grade. **Play this line** opens a separate variation where you can try your own moves. **Prev** steps back one move. For a quick return to the recorded game, tap **Resume review** under the controls. **Back to review** stays available at the top while you scroll.

Moving pieces settle with a small spring motion. Captured pieces shrink as they fade. On supported Android devices, a move gives a light tap and a capture gives a distinct confirmation. System haptic preferences apply. Automatic replay skips haptics. Choosing **Off** for piece animation or enabling reduced motion suppresses both effects.

## Share a game

Use the share icon beside the speaker. In review it shares the entire recorded PGN, including comments and player names. For synced games the first line carries the Chess.com URL in a **Link** tag when available. In practice it shares the moves already played. In a variation it includes the original prefix and the moves up to the selected position. The **Source** tag points to the original Chess.com game. The variation itself has no online URL. To share the alternative, first choose **Play this line**.

Android opens its share sheet for you to choose an app. You can dismiss it without sending anything. Browsers with sharing support use their share sheet. Other browsers download a PGN file.

## Moving your library settings

Open **More options** on the home screen to find the backup controls. Choose **Export backup** and save the JSON file somewhere private. On the new device, choose **Import backup**, select the file and confirm the restore. Matching preferences and saved lines are replaced. Unrelated entries remain in place.

You can restore profile names, favorites, accuracy estimates, board preferences, practice and saved variations. Open each profile online to fetch its public history again. The backup omits downloaded games and detailed engine evaluations.

## Home and history

**Offline PGN review** opens a field for a recorded game. Paste the moves and tap **Review PGN**, or choose a PGN file. **Analysis** opens a fresh board where you can play either side, see Stockfish’s evaluation, and try its best move. Both buttons work before you connect a profile.

In **Analysis**, tap **Set Up Position** to edit the current board. Choose a piece and tap a square to place it, or paste a full FEN. **Copy FEN** copies the position from the field. For a hand-built position, set whose turn it is and which sides can still castle. Tap **Analyze position** to start a new line there. **Best move** shows Stockfish’s suggestion. Tap the same button again to play it. **Cancel** returns to the line you were exploring.

**Play Stockfish** works offline. For a synced library, enter a public Chess.com username. **Switch** lets you select an existing profile or add another. Each profile has its own saved hearts. The local practice game is shared across profiles on this device.

Knightly checks the archive on launch, on **Refresh** and when returning to the library after a minute. The newest games arrive first. Older months are cached. A partial sync reports missing months. An empty account, restricted games and games against bots that the public archive omits cannot be reconstructed from the signed-in website. Import a PGN for a missing game.

- **Rapid, Blitz, Bullet and Daily** show a current profile rating where available. The line and change compare the earliest and latest ratings visible in up to 30 recent rated games of that format. Tap a format to filter. Tap it again to clear. A play streak counts consecutive UTC days with completed games, ending today or yesterday.
- **Search** matches an opponent, date in YYYY-MM-DD format, game type, opening or result. Change **Latest first** to **Oldest first**. Tap a heart to save a game, then **Saved** to filter. **See more** adds 30 rows.
- **Boards** shows final positions, openings and endings when the archive supplies them. The white player is always listed first. Each score and accuracy belongs to the player on the same row. The colored Win, Draw or Loss label uses the selected profile's perspective.
- Tap the blue **Review** button to start Stockfish and stay in history. The number shows progress. Tap **Review** on other games to queue them. The two accuracy scores replace the button automatically. Completed Knightly estimates carry **≈**. A public accuracy can appear before local review finishes. Unsupported variants cannot be opened.
- Tap the **player names** or a running percentage to open the board. Only the blue **Review** button requests background processing. Opening a player row starts an on-screen review that stops when you leave it. Tap **Stop reviews** in history or use the Android notification to stop the queue. If a review fails, tap **Retry**.
- Android can continue explicitly requested reviews while minimized. The service exits after its queue finishes. If you force-stop the app or remove its task, reopen the same profile and tap Retry if necessary. In the browser, practice and variations pause the web queue. A pasted PGN has no history row, so keep its review open until it finishes.

<img src="images/queue.png" width="320" alt="Game history with an active review, a queued game and a blue Review button">

## Reading a position

The evaluation is always from White's perspective. Positive numbers favor White and negative numbers favor Black. **M** followed by a number means the engine sees a forced mate. Flip changes the board orientation only.

| Mark | Meaning |
| --- | --- |
| ★ | First engine choice |
| ◆ | Excellent, close to the engine’s first choice |
| × | Missed a winning chance offered on the previous move |
| ✓ | Good move under the current search |
| ▤ | Matches a short built-in opening line |
| ?! | Inaccuracy |
| ? | Mistake |
| ?? | Blunder |

**Best move** names the side to move and the recommendation for the displayed position. Tap once to preview, then tap **Play** in the same spot to enter a variation. The eye button hides or restores arrows. Green suggests the next move. After an error, a red arrow shows a possible reply even if the opponent played something else. The dashed check line points to the king. The badge stays on the move being graded.

The captured pieces belong to the player who took them. A **+2** next to a player means that player has two more points of material on the board. Pawn = 1, knight or bishop = 3, rook = 5, queen = 9. The engine's positional evaluation can disagree with the material lead.

Use **Next**, the transport controls, a move in the list or a point on the graph to navigate. **My errors** cycles through your errors. Imported games without a selected player use **Next error** for both sides. **Quick** and **Deep** keep separate analysis results. The speaker toggles synthesized sounds. Piece movement supports Slow, Medium, Fast and Off. System reduced motion also disables the slide.

## Explore an alternative

To replace the move you just reviewed, choose **Try … instead**. Knightly rewinds one move and shows the suggested replacement. Tap **Explore … ↗** or tap **Best move** twice. To explore the next reply, skip the rewind. You can also tap a piece of the side to move and tap any marked destination to start your own variation.

**Both sides** pauses after every move. Stockfish evaluates the new position from White's perspective and shows a possible continuation below the move list. Play the next move yourself or tap **Best move** twice. **Back**, **Next** and the individual move buttons let you revisit positions. Playing from an earlier position replaces the later moves in this variation. **Vs Stockfish** lets the engine reply to your last move.

The starting position keeps castling rights, the move number and en passant. **Back to review** returns to the recorded game. **Resume variation** appears at the branch point, including in the replacement preview. Knightly saves one variation per reviewed game. A new variation for that game replaces the previous one. Your practice save and recorded game stay separate.

<img src="images/variation.png" width="320" alt="An alternative to g4 with a move timeline and Stockfish evaluation">

## Practice

Pick a side and drag the strength slider in steps of 10 before starting. **Random** chooses your side once. The level stays fixed for the match. Tap a piece and destination or drag it. Dots show legal moves and rings show captures in practice, review and variations. Choose a promotion piece on the last rank.

A quick engine check grades your move as you play. Tap **Best move** once for an arrow and explanation. Tap again to play it, even while the engine is thinking. **Hide hint** cancels a pending suggestion. You can also play another legal move. **Undo** includes the reply if the opponent has already moved. **My games** leaves the ordinary practice game saved. Starting a new one replaces that save. **Review game** analyzes the moves played so far.

The displayed strength is a training target. Settings below 1320 are simulated. **3200+ · Max** removes the strength limit, with two seconds for the engine to search. This is not a measured human rating. See [how the engine works](ARCHITECTURE.md).

### Brilliant, Great and Best

Knightly analyzes every played move with Stockfish and calculates a separate accuracy for each player. The cards count your moves in a synced game, or both colors in an imported game. Swipe the grade row horizontally to see Brilliant, Great, Best, Excellent, Miss, Inaccuracy, Mistake, Blunder, Good and Book. Grades found in the game appear first. Tap any grade with a count to see the first matching move on the board. Tap the same card again or use **Next** and **Previous** to cycle through the matches. **All moves** restores ordinary replay.

Brilliant highlights a sound material offer. The detector checks legal captures and recaptures, including a piece left hanging to create a forcing threat. Great highlights a top move that preserves a significant tactical opportunity. Recognized openings get a Book badge. Entered Chess.com totals, public scores and PGN annotations can be compared with Knightly’s findings. Search time can change the result.
