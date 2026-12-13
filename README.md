# paste-preview

A Claude Code plugin that shows the images you paste into the prompt as small previews above the prompt box, so you can check what you're about to send.

![A pasted screenshot of the Google homepage previewed above the Claude Code prompt, labelled #5 2212x883](docs/screenshot.png)

Each preview is labelled with its image number and size in pixels. Up to four are shown at a time, and a preview disappears when you delete its `[Image #n]` tag.

## Requirements

- macOS
- [kitty](https://sw.kovidgoyal.net/kitty/) or [Ghostty](https://ghostty.org). Other terminals, tmux and SSH sessions can't draw the previews.
- A version of Claude Code that supports plugin UI modules. Written with 2.1.346.

## Install

```sh
git clone https://github.com/zeronullempty/paste-preview.git ~/.claude/skills/paste-preview
```

Start a new Claude Code session and the plugin loads automatically.

To update, run `git -C ~/.claude/skills/paste-preview pull`. To uninstall, delete the `~/.claude/skills/paste-preview` folder.

## How it works

Claude Code saves pasted images to a temporary folder. The plugin looks for `[Image #n]` tags in the prompt, finds the matching files and draws them.

PNGs are shown as they are. JPEG, GIF and WebP images are first converted to PNG with the built-in macOS `sips` tool, and the converted copies are kept in your temporary folder under `claude-paste-preview`. The plugin makes no network requests.

## Known limitation

The location of Claude Code's temporary image folder is undocumented. If a Claude Code update moves it, previews will stop appearing until the plugin is updated.

## License

[MIT](LICENSE)
