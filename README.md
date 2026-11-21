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
