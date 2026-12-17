// ─────────────────────────────────────────────────────────────
//  Your album. Edit this file to change the page.
//
//  • pageTitle is the browser-tab name; title / artist appear in the top corner.
//  • Each track's `file` points at an audio file in the /audio folder.
//    MP3 is the safest format for every browser. If a file is missing,
//    the page plays a placeholder loop for that track instead.
//  • length is shown in the tracklist until the audio file has loaded.
//  • key (optional), e.g. key: 'E minor', sets the key for tap-to-play notes;
//    without it the page listens to the song and works it out.
//  • Track order sets the time of day: track 1 is 4am, track 7 midnight
//    (see js/looks.js to adjust the lighting of each one).
//  • links: optional buttons under the title, e.g. Spotify, Bandcamp.
//    Leave the list empty to hide them.
// ─────────────────────────────────────────────────────────────
export const ALBUM = {
  pageTitle: 'Pitstop',
  title: 'Dyslexia',
  artist: 'Julie David',
  placeholderNote: 'Keep running. Keep giving. Keep trying to get it right. Try to be everything.',   // a small line under the artist; leave '' for none
  links: [
    { label: 'Spotify', url: 'https://open.spotify.com/album/57ZNpqAnHivZpI2uLyd4rS?si=jQpy89L4T5GfTdoygDcIgw' },
    { label: 'Bandcamp', url: 'https://juliedavid.bandcamp.com/album/dyslexia' },
  ],
  tracks: [
    { title: 'Innerduction',             length: '3:26', file: 'audio/01 Innerduction.mp3' },
    { title: 'Won',                      length: '4:08', file: 'audio/02 Won.mp3' },
    { title: 'Too',                      length: '4:07', file: 'audio/03 Too.mp3' },
    { title: 'Free',                     length: '3:26', file: 'audio/04 Free.mp3' },
    { title: 'Innerlude',                length: '2:37', file: 'audio/05 Innerlude.mp3' },
    { title: 'Thor (feat. Mortuus Fox)', length: '3:54', file: 'audio/06 Thor.mp3' },
    { title: 'Float',                    length: '3:51', file: 'audio/07 Float.mp3' },
  ],
};
