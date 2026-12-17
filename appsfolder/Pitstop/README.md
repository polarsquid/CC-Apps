# Pitstop: landing page for Dyslexia by Julie David

An interactive landing page for a seven-track album. It's a painted, 3D petrol station in a crumbling city. Each track is a different hour of the day, from 4am to midnight, and the scene reacts to the music.

The page is plain HTML, CSS and JavaScript with no build step, so it runs on GitHub Pages as it is.

## Put it online with GitHub Pages

1. Create a new repository on GitHub (for example `pitstop`).
2. Upload everything in this folder to the repository's root, keeping the folders. Drag the files into the repository page, or push them with git.
3. In the repository, open **Settings › Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute or so the page is live at `https://<your-username>.github.io/<repository-name>/dyslexia-index.html`.

   GitHub Pages only opens a page automatically at the bare address when it's called `index.html`. With the name `dyslexia-index.html`, share the full address above, or rename the file back to `index.html` if you want the shorter link.

## Add your songs

Put your audio files in the `audio` folder, named `01.mp3` to `07.mp3`, or use any names and list them in `js/album.js`. MP3 plays in every browser. If a file is missing, that track plays a placeholder loop so the page still works.

GitHub refuses single files over 100 MB, and a repository should stay under about 1 GB. Album-length MP3s at 320 kbps are well within that.

To hear your songs on the page before uploading, open it and drag the files onto it. They play in that browser tab only and nothing is uploaded.

## Change the text

Edit `js/album.js`:

- `pageTitle`: the name in the browser tab (Pitstop)
- `title`, `artist`: shown in the corner
- `placeholderNote`: the small line under the artist. Set it to `''` once the names are real.
- `links`: optional buttons such as Spotify or Bandcamp
- `tracks`: each track's title, length and audio file. Order matters: track 1 is 4am, track 7 is midnight.
- Optional `key` on a track, for example `key: 'E minor'` or `key: 'F# major'`, sets the key used for play-along notes. Without it, the page works out the key by listening to the song.

## Change the lighting

Each hour is a block of numbers and colours in `js/looks.js`: sun or moon direction and colour, sky colours, clouds, stars, fog, the shop's interior lights, light on the asphalt, the neon sign and the canopy tubes. When the track changes, the scene blends from one block to the next.

## Files

```
dyslexia-index.html the page
css/style.css       layout and type
js/album.js         album title, artist, tracks: edit this
js/looks.js         the seven times of day
js/main.js          scene setup, camera, music reactions
js/player.js        audio player and placeholder music
js/playalong.js     tap-to-play song samples and key detection
js/station.js       the petrol station model and its painted textures
js/env.js           city skyline, ground, sky and light
js/paint.js         the gouache filter over the whole frame
js/tex.js           painted-texture helpers
audio/              your songs go here
```

## Running it on your computer

Browsers block the page's JavaScript modules when it's opened straight from disk. Serve the folder instead, for example with `python3 -m http.server` in this folder, then open `http://localhost:8000/dyslexia-index.html`.

## Credits

- 3D rendering: [three.js](https://threejs.org/) r170 (MIT licence), loaded from the jsDelivr CDN.
- Fonts from Google Fonts, all under the SIL Open Font License: Righteous, Josefin Sans, Shrikhand, Courier Prime.
- The Meridian brand, its signs and the placeholder names are invented for this page.

## Controls

- Tap or click the scene to play a tiny slice of the current song (from where it's playing), repitched along its scale. Left to right climbs, the middle is the song's own pitch, and the top half of the screen is an octave higher. A ripple spreads where you tap. Tracks without an audio file play a soft tone instead.
- The volume slider sits beside the track time; the speaker button mutes. The page remembers the volume.
- The keys A S D F G H J K also play notes (hold Shift for the higher octave).
- Drag the scene to look around.
- Space plays and pauses. Left and right arrows change track.
- V hides the interface and Esc brings it back.
