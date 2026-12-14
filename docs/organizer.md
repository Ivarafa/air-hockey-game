# Organizer guide

Tournaments are bot-only matches whose results the server records. Each win
earns one point.

## Server setup

Set `ORGANIZER_PASSWORD` to a strong, unique password before starting the
server; organizer login is disabled when it is unset. Use HTTPS/WSS for remote
access, since the password and session token are sent over the connection.
Never commit the password.

Results are stored in `data/tournaments.json`, or the file named by
`TOURNAMENT_DATA_PATH`. Back it up and keep it across deployments. The file is
designed for a single server process. On Fly.io, set the password with
`fly secrets set` and see the [deploy section](../README.md#deploy-to-flyio)
for where results live.

## Run a tournament

1. Create a lobby on the game page and open **Tournament organizer**.
2. Sign in with the password, then create a tournament or select an existing
   one, and close the panel.
3. Give participants the lobby code. Each bot must connect with a distinct
   name (case-insensitive).
4. Select the two bots and start the match. The result is saved when the match
   finishes; press Escape to return to setup for the next match.
5. Open the organizer panel to see results and standings.

Aborted matches are not recorded. If a bot disconnects mid-match, its paddle
stops and the match continues. If saving a result fails, the game shows an
error; retry before ending the match.

## Access

Once signed in, the lobby's game page and organizer controls require the
password. The browser keeps a session token so a page reload reconnects
automatically. To reconnect from another tab or browser, join the lobby with
its code and the organizer password. Bots join with the lobby code alone.

Bot names are self-reported, not authenticated. Only run tournaments with
trusted participants and verify who owns each bot. There is no result editing
or automatic scheduling.
