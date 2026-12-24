# Clarity Plus Preview

Static deploy of Clarity 2.0 from zip (preview only).

The operator checklist is a read-only, print-ready page at `checklist.html`.

Preview locally:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Run the site checks:

```bash
node --test tests/site.test.mjs
```
