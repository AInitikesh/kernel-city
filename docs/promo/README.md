# Promo media

| File | Use |
|---|---|
| `kernel-city-demo.mp4` | 38 s demo video (1280x720) for posts on X, LinkedIn, Mastodon, Reddit |
| `kernel-city-demo.gif` | the same, 800 px at 8 fps, shown at the top of the README |
| `github-social-preview.png` | 1280x640; upload in the GitHub repo: Settings, General, Social preview |
| `../../web/public/og-image.png` | 1200x630 link-preview image, served at the site root and named in `web/index.html` |

Regenerate after a UI change (the LAN server or `vite preview` must be running):

```sh
python3 docs/promo/record_demo.py --url http://127.0.0.1:8090/ --out /tmp/kc-promo
docs/promo/make_media.sh /tmp/kc-promo docs/promo          # MP4 + GIF (check the scene times it uses)
python3 docs/promo/make_preview.py /tmp/kc-promo/city@2x.png
```
