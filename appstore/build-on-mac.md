# Building the Shotgun Sitter iPhone app on your Mac

Run these one at a time in Terminal.

1. Get the latest code (the first time this downloads it, after that it updates it):
   `mkdir -p ~/Documents/GitHub && cd ~/Documents/GitHub && (cd Shotgun-sitter 2>/dev/null && git pull || git clone https://github.com/michaelmatzoh55/Shotgun-sitter.git)`
2. Go into the folder: `cd ~/Documents/GitHub/Shotgun-sitter`
3. Install the app pieces (first time only): `npm install`
   (Needs Node 24 or newer. Check with `node -v`.)
4. Build it for iPhone: `npm run ios`
5. Open it in Xcode: `npm run open`
6. In Xcode, click App in the left list, then Signing & Capabilities, and pick your team.
7. Pick an iPhone Simulator at the top and press Play to try it.
8. To send it to App Store Connect: Product > Archive, then Distribute App.

Any time the website code changes, repeat steps 1, 2, 4 and 5 before archiving a new build. Bump the Build number in Xcode (General tab) each upload.

The app ID is com.shotgunsitter.app. The App Store Connect record for Shotgun Sitter has to exist before the first upload.
