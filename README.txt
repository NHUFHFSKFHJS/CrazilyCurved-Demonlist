CrazilyCurved Demonlist

Requirements: Node.js 18 or newer.

1. Extract the entire ZIP to a folder.
2. Double-click start.bat.
3. Open http://localhost:3000 in your browser.
4. Create an account. Open your profile menu, then Settings.
5. Copy the first admin setup code shown in the server window into the
   setup code field and claim admin access.
6. Open the Admin panel to add levels and points. Players can submit
   records from More. Review submissions in the Admin panel.

Accepted 100% completions count once per level toward the leaderboard.
Accepted partial records remain visible to the submitting player.
Admin review comments appear in the player's My submissions section.
Profiles use thumbnails from accepted completions as their banner.

Data is stored in data.json beside the server. Back up this file privately.
It contains password hashes and account data. Sessions expire after a day
or when the server restarts.

This version listens on localhost only. Friends on other computers cannot
access it yet. Public hosting requires deployment, HTTPS, a persistent
database, and a production security review. Do not expose this development
server directly to the internet.
