# Chiragh: Noor Nagar ki Aakhri Roshni

Ek kahani wali 2D action-adventure browser game. Saif ke saath andhere mein doobe Noor Nagar mein roshni wapas laayein, aur ek sau saal purana khandaani raaz kholiye.

## Game mein kya hai
- **4 chapters:** Purana Bazaar → Sargoshi Jungle → Patthar Mahal → Purana Kunwan
- **4 boss fights:** Kaala Darban, Sargoshi Rani, Patthar Raja (kavach todne ke liye lamp jalao), aur 3-phase final boss Saaya
- **2 endings:** aakhir mein aap ka faisla kahani badalta hai
- **Missions:** har chapter mein lamp jalana, patthar bane logon ko azaad karna, khazane kholna, diary ke panne dhoondhna
- **16 achievements**, sikke, aur chapters ke beech **Noor ki Dukaan** (upgrades)
- **3-hit combo**, Noor-Blast, dash, hit-stop, damage numbers, combo counter
- **Andhera aur rangeen roshni:** har chapter ka alag mahaul, dhund, jugnu, angaare
- **Khud-ba-khud banne wala music:** Bhairav aur doosre raagon par, boss fights mein tabla
- Minimap, chapter summary (stars), save/continue
- Computer (keyboard) aur mobile (touch) dono par chalti hai

## Khelna
`index.html` browser mein kholein, ya Vercel / GitHub Pages par deploy karein. Koi build step nahi chahiye.

## Controls
| Kaam | Computer | Mobile |
|---|---|---|
| Chalna | WASD / Arrow keys | Baayen taraf ungli ghumayein |
| Hamla (3 dafa = combo) | SPACE / J | ⚔ |
| Noor-Blast | K | ✦ |
| Dash | SHIFT | » |
| Baat / lamp / khazana / azaad karna | E | E |
| Rokna | P / Esc | II |
| Music on/off | M | Pause menu |

## Files
- `index.html`: page
- `src/audio.js`: sound effects aur music
- `src/data.js`: kahani, naqshe, achievements, dukaan
- `src/gfx.js`: graphics (naqshe, characters, bosses)
- `src/game.js`: game engine, HUD, menus, controls

---

## 🕯 Naya: 3D Horror Baab — "Andheri Surangen" (`3d.html`)

Kunwein ke neeche ki surangon mein ek mukammal 3D horror chapter. Main menu mein **"3D Horror Baab"** dabayein, ya seedha `3d.html` kholein.

**Kahani:** Saif ko paanch purane chiragh jala kar Mohr wala darwaza kholna hai. Phir arena mein Saaya ke **Kaala Dil** ko todna hai. Lantern ka tel khatam hota rehta hai, roohein aur keere andhere mein chhupe hain.

**Graphics tech (sab Three.js se, sab procedural, koi image file nahi):**

| Feature | Game mein kahan hai |
|---|---|
| 3D models | Saif, lantern, keere, roohein, Saaya boss, chiragh: sab code se bane |
| PBR materials | Har cheez `MeshStandard/PhysicalMaterial` hai: albedo, normal aur roughness maps |
| Displacement maps | Pathar ka farsh aur eenton ki deewarein asli 3D ubhar ke saath |
| Instancing | Deewarein, sutoon, crystal, haddiyan, khumbiyan, mombattiyan, chamgadar |
| Shadow maps | Chaand ki roshni ke spotlights (aur High par lantern bhi) asli saaye daalte hain |
| Boids | Chamgadaron ke jhund (separation/alignment/cohesion), lantern se bhaagte hain |
| Emissive + Bloom | Aag, aankhein, khumbiyan, runes, Kaala Dil: UnrealBloom se chamakte hain |
| Volumetric lighting | Chaand ki roshni ke shafts (noise shader) + dhool ke zarre |
| Particle system | Angaare, chingariyan, dhuaan, spores, hit effects (GPU points) |
| Screen-space reflections | Custom SSR shader: paani ke talaab aur geela farsh reflect karte hain |
| Refraction | Crystal aur lantern ka sheesha (`transmission` + `ior`) |
| Horror post-FX | Vignette, film grain, chromatic aberration, darr par screen distortion |

**Controls:** WASD chalo · Mouse drag ya Q/R camera · Mouse wheel zoom · SPACE/J noor ka teer · K roshni ka dhamaka · SHIFT dash · E chiragh jalao · P pause · M music.
Mobile par: bayan taraf joystick, daayein taraf buttons, screen drag karke camera ghumayein.

**Graphics setting:** Title menu se Low / Medium / High chunein. Mobile par Low khud chalu hota hai. SSR Medium aur High par chalta hai.

> Note: 3D mode ES modules use karta hai, is liye file ko double-click se nahi, **server par** chalayein (Vercel ya `npx serve .`). Three.js `vendor/three/` mein shamil hai (MIT license), internet ki zaroorat nahi.

**3D files:** `3d.html`, `src3d/main.js` (game logic), `src3d/level.js` (level builder), `src3d/models.js` (3D models), `src3d/fx.js` (particles, boids, shafts), `src3d/post.js` (SSR, bloom, horror shader), `src3d/textures.js` (procedural PBR textures), `src3d/mapdata.js` (naqsha).
