# Desk Cat

A 3D orange-and-black cat that lives on its own taskbar at the bottom of your Mac screen.
No installs: it runs on macOS's built-in JavaScript (JXA) and WebKit.

## Start / stop
- **Start:** open **Desk Cat** like any app: Spotlight (Cmd+Space, type "Desk Cat"), Launchpad, or `/Applications/Desk Cat.app`.
- **Desktop icon:** a "Desk Cat" shortcut on the Desktop also starts it.
- **Stop:** the red ⏻ button at the right end of the cat's taskbar (or Quit in the cat menu).
- The app runs the files in this folder (`~/Desktop/desk-cat`), so keep the folder here. Edits to `web/` apply next time you open it.

## Use
- **Click the cat**: task menu. Open a group (▶), tick tasks or a whole group, press **Run**. She does them in order.
- **App tasks**: she walks to the icon, picks it up in her mouth, throws it to the middle of the screen, and the app opens.
- **Press and drag the cat**: you lift her by the scruff. She dangles and swings; let go and she drops back.
- **Taskbar zones**: 🌿 grass (click: she rolls and naps there) · 🪴 catnip (click: sniff, big eyes, zoomies) · your apps (click: she fetches it).
- **Grip** (≡ at the left end of the bar): drag the bar up or down. Double-click it to reset.
- **When an app launches** (its Dock icon bounces) she sits by it, stares and purrs.
- **On her own**: wanders, sits, grooms, hunts butterflies, rolls in the grass, visits the catnip, watches your cursor, purrs when you hover.
- Apps that aren't installed on this Mac are hidden automatically.

## Customise
Everything is in `web/tasks.js`: groups, tasks (apps, links, folders) and which apps are pinned in the taskbar.

## Files
- `Desk Cat.app`: the app (a copy is installed in `/Applications`); it launches `desk-cat.js`
- `desk-cat.js`: native window (transparent, above other windows; clicks pass through except on the cat, bar and menu)
- `web/index.html`, `style.css`, `app.js`: taskbar, zones, menu, task queue, animations
- `web/cat.js`: the 3D cat model (Three.js r160 in `web/three.global.js`)
- `icon.svg`: app icon source
- Log: `/tmp/desk-cat.log`
