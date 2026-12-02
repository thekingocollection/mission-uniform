# MISSION UNIFORM — Android TWA APK setup (Hindi)

## तय की गई जानकारी
- App name: MISSION UNIFORM
- Android application ID: com.missionuniform.app
- Production host: mission-uniform.onrender.com
- Production origin: https://mission-uniform.onrender.com
- Build approach: Trusted Web Activity (TWA) using Bubblewrap

## इस branch में तैयार बदलाव
1. public/manifest.webmanifest को standalone MISSION UNIFORM app manifest बनाया गया।
2. app/layout.tsx में manifest, app icon और theme metadata जोड़ा गया।
3. middleware.ts में manifest, service worker और .well-known/assetlinks.json को login redirect से सार्वजनिक छूट दी गई।
4. .github/workflows/android-twa-build.yml में GitHub Actions का manual debug APK build workflow जोड़ा गया।

## GitHub Actions से debug APK
- GitHub repository खोलें: Actions → Android TWA debug APK → Run workflow।
- Branch dropdown में android-twa चुनें।
- Workflow केवल debug APK बनाता है और artifact को 7 दिन रखता है।
- APK डाउनलोड: उसी workflow run के Summary में Artifacts → mission-uniform-debug-apk।
- यह workflow अभी पहली बार चलाने के लिए तैयार नहीं है: generated Bubblewrap Android project को पहले android-twa/ फ़ोल्डर में जोड़ना होगा। इस branch में अभी twa-manifest.json/Gradle Android project मौजूद नहीं है।
- Workflow run होने से production deploy या Play Store publish नहीं होता।

## APK से पहले जरूरी काम
1. इस branch का build और deployment review/test करें। अभी production पर deploy नहीं किया गया है।
2. Deploy के बाद https://mission-uniform.onrender.com/manifest.webmanifest को बिना login JSON के रूप में खोलकर verify करें।
3. Android के लिए 192x192 और 512x512 PNG app icons तैयार करें। अभी manifest में मौजूदा SVG logo है; Bubblewrap के लिए PNG icons final करें।
4. Bubblewrap CLI से TWA project initialize करें और package ID com.missionuniform.app रखें। Bubblewrap init पहली बार interactive prompts पूछता है; project generate होने के बाद उसका Android source android-twa/ में रखें।
5. Android signing key बनाएं और backup सुरक्षित रखें। Keystore/password GitHub पर commit न करें।
6. Signed APK/AAB से SHA-256 certificate fingerprint निकालें।
7. उसी fingerprint के साथ public/.well-known/assetlinks.json बनाएं। Fingerprint अनुमान से न डालें।
8. Deploy के बाद assetlinks.json URL को बिना login खोलकर verify करें।
9. Debug APK बनाकर Android phone पर login, navigation, test timer, submission, payment flow और back button test करें।

## Bubblewrap commands
Node.js 18+ की जरूरत है। Bubblewrap project initialize करने के लिए:
```bash
npm install -g @bubblewrap/cli
bubblewrap doctor
bubblewrap init --manifest https://mission-uniform.onrender.com/manifest.webmanifest
```

Prompts में package ID com.missionuniform.app, app name MISSION UNIFORM, host mission-uniform.onrender.com और start URL / रखें। Generated Android project को repository के android-twa/ फ़ोल्डर में रखें। Bubblewrap का init command interactive है; current setup में इसे पूरी तरह unattended तरीके से चलाने की पुष्टि नहीं हुई है।

## Rollout safety
- यह branch production site, Render settings, Supabase या main branch को नहीं बदलती।
- assetlinks.json final तभी होगा जब release signing certificate का SHA-256 fingerprint उपलब्ध हो।
- Public release से पहले privacy policy, screenshots, content rating और Android device testing जरूरी हैं।
- Student login/device verification और test security server-side ही रखें।
