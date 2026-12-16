# Player guide

## Home and history

**Play Stockfish** works offline. For a synced library, enter a public Chess.com username. **Switch** lets you select an existing profile or add another. Each profile has its own saved hearts. The local practice game is shared across profiles on this device.

Knightly checks the archive on launch, on **Refresh** and when returning to the library after a minute. The newest games arrive first. Older months are cached. A partial sync reports missing months. An empty account, restricted games and games against bots that the public archive omits cannot be reconstructed from the signed-in website. Import a PGN for a missing game.

- **Rapid, Blitz, Bullet and Daily** show a current profile rating where available. The line and change compare the earliest and latest ratings visible in up to 30 recent rated games of that format. Tap a format to filter. Tap it again to clear. A play streak counts consecutive UTC days with completed games, ending today or yesterday.
- **Search** matches an opponent, date in YYYY-MM-DD format, game type, opening or result. Change **Latest first** to **Oldest first**. Tap a heart to save a game, then **Saved** to filter. **See more** adds 30 rows.
- **Boards** shows final positions, openings and endings when the archive supplies them. The white player is always listed first. Each score and accuracy belongs to the player on the same row. The colored Win, Draw or Loss label uses the selected profile's perspective.
- **Review** starts analysis. Scores supplied in the public game record take priority. Otherwise, let a review finish. The row will show two estimated percentages marked **≈**. Tap the row to reopen a completed review. Unsupported variants cannot be opened.

## Reading a position

The evaluation is always from White's perspective. Positive numbers favor White and negative numbers favor Black. **M** followed by a number means the engine sees a forced mate. Flip changes the board orientation only.

| Mark | Meaning |
| --- | --- |
| ★ | First engine choice |
| ✓ | Good move under the current search |
| ▤ | Matches a short built-in opening line |
| ?! | Inaccuracy |
| ? | Mistake |
| ?? | Blunder |

**Best move** below the board names the side to move and a recommendation for the displayed position. Tap it to hide or restore the arrow. Green suggests the next move. After an error, a red arrow shows a possible reply even if the opponent played something else. The dashed check line points to the king. The badge stays on the move being graded.

The captured pieces belong to the player who took them. A **+2** next to a player means that player has two more points of material on the board. Pawn = 1, knight or bishop = 3, rook = 5, queen = 9. The engine's positional evaluation can disagree with the material lead.

Use **Next**, the transport controls, a move in the list or a point on the graph to navigate. **My errors** cycles through your errors. Imported games without a selected player use **Next error** for both sides. **Quick** and **Deep** keep separate analysis results. The speaker toggles synthesized sounds. Piece movement supports Slow, Medium, Fast and Off. System reduced motion also disables the slide.

## Explore an alternative

From the current position, **Play … ↗** plays the recommended move for the side to move. To correct a previous mistake instead, first choose **Show … on board**. This rewinds one move and shows the alternative. Tap **Play … ↗** there.

You now control the side that played the recommendation. Stockfish plays the other side. The line begins with the original position, including castling rights, the move number and en passant. Undo stops at the branch point. **Back to review** returns to the recorded game. **Resume variation** appears at the saved branch point. One variation is saved per reviewed game. Starting another variation for the same game replaces that line. Undoing the entire line clears it.

## Practice

Pick a side and drag the strength slider in steps of 10. **Random** chooses your side once at the start. Changing the slider mid-game affects the next opponent search. Tap a piece and destination or drag it. Dots are legal moves and rings are captures. Choose a promotion piece on the last rank.

A quick engine check grades your move as you play. **Best move** is optional. You can play the suggestion, dismiss the hint or choose another legal move. **Undo** includes the reply if the opponent has already moved. **My games** leaves the ordinary practice game saved. Starting a new one replaces that save. **Review game** analyzes the moves played so far.

The displayed strength is a training target. Settings below 1320 are simulated. **3200+ · Max** removes the strength limit, with two seconds for the engine to search. This is not a measured human rating. See [how the engine works](ARCHITECTURE.md).
