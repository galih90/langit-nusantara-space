[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/galih90/langit-nusantara-space/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/galih90/langit-nusantara-space/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Langit Nusantara — Ekspedisi Bintang

Game eksplorasi antariksa 2D di mana kamu mengemudikan kapal survei **Nusantara-1** menjelajahi gugus bintang Nusantara. Delapan planet menunggu dipindai — dari Samudra yang biru sampai Cakrawala di tepi gugus — masing-masing menyimpan sumber daya: air, mineral, Helium-3, kristal, biomassa, dan gas awan. Bahan bakar dan waktu ekspedisi terbatas, jadi setiap rute adalah keputusan: kejar planet dekat yang aman, atau terbang jauh demi kristal langka?

## Cara main

- **W / ↑** — dorong mesin (menghabiskan bahan bakar)
- **A D / ← →** — putar kapal
- **Klik planet** — tetapkan waypoint; klik dari dekat untuk memindai
- **E** — pindai planet dalam jangkauan
- **Enter** — mulai ekspedisi, **R** — ekspedisi baru setelah misi selesai

Pindai planet untuk mengisi kargo dan menaikkan skor. Semakin jauh planet dari pangkalan, semakin langka dan berharga temuannya. Misi selesai saat semua planet dipindai, atau saat bahan bakar / waktu habis — lalu kamu mendapat ringkasan penemuan.

## Teknologi

- Canvas 2D murni, tanpa gambar eksternal: starfield, nebula, planet bergradasi, dan siluet kapal Nusantara-1 semuanya digambar dari kode.
- Suara disintesis WebAudio (dengung thruster, ping sonar, chime penemuan) — tanpa file audio.
- Dunia dibuat dari RNG ber-seed (mulberry32) sehingga peta dan screenshot deterministik.
- Tanpa dependensi, tanpa build step, tanpa network request: file statis di `game/`.

## Cara menjalankan

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome.

## Kredit

Game orisinal oleh **galih90** untuk bounty make.fun "Make the best space exploration game" (`best-space-exploration-game-20261204-1200`). Lisensi MIT.
