# World Clock and Alarm
Plain HTML, CSS and JavaScript. No API, no build step.

**Run:** open index.html. **Deploy:** drag the folder to Netlify, or import it into Vercel (framework: Other).

**Keys:** 1, 2, 3 switch tabs; F toggles desk mode.

**Time zones:** uses `Intl.DateTimeFormat` with `timeZone`, so DST is handled using the browser's zone data.
Your own city is taken from the device time zone. Alarms use device local time.

**Alarm limits:** alarms ring only while the page is open. Background tabs may be slowed by the browser and a
sleeping device will not ring; an alarm found more than 90 seconds late shows as "Missed alarm".
Sound needs one tap or key press after each page load (browser autoplay rule).

**Test:** set an alarm 1 minute ahead; reload while ringing; close the tab past an alarm time and reopen;
change the device time zone; leave the clock open for 10 minutes.
