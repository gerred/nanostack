# Open GStack Browser User Guide

Use after Step 2 verifies headed mode and discovers `EXTENSION_PATH`.

## Step 3: Guide the user to the Side Panel

Use AskUserQuestion D1 with recommendation A:

> Chrome is launched with gstack control. You should see Playwright's Chromium
> (not your regular Chrome) with a golden shimmer line at the top of the page.
>
> Open the Side Panel: puzzle piece -> gstack browse -> pin -> gstack icon.
> It should show a live activity feed. Port is 34567 and should auto-connect.

Options:

- A) I can see the Side Panel - let's go!
- B) I can see Chrome but can't find the extension
- C) Something went wrong

If B, give the manual extension flow:

> 1. Type `chrome://extensions` in the address bar
> 2. Look for **"gstack browse"** - it should be listed and enabled
> 3. If it's there but not pinned, go back to any page, click the puzzle piece
>    icon, and pin it
> 4. If it's NOT listed at all, click **"Load unpacked"** and navigate to:
>    - Press **Cmd+Shift+G** in the file picker dialog
>    - Paste this path: `{EXTENSION_PATH}` (use the path from Step 2)
>    - Click **Select**
>
> After loading, pin it and click the icon to open the Side Panel.
>
> If the Side Panel badge stays gray (disconnected), click the gstack icon
> and enter port **34567** manually.

If C:

1. Run `$B status` and show the output.
2. If the server is not healthy, re-run Step 0 cleanup + Step 1 connect.
3. If the server IS healthy but the browser is not visible, try `$B focus`.
4. If that fails, ask the user what they see: error message, blank screen, etc.

## Step 4: Demo

After the user confirms the Side Panel is working, run a quick demo:

```bash
$B goto https://news.ycombinator.com
```

Wait 2 seconds, then:

```bash
$B snapshot -i
```

Say: "Check the Side Panel - you should see `goto` and `snapshot` in the live
activity feed. Every command I run appears there in real time."

## Step 5: Sidebar chat

After the demo, explain sidebar chat:

> The Side Panel has a **chat tab**. Try "take a snapshot and describe this
> page." A sidebar agent runs the browser task for up to 5 minutes in an
> isolated session, and its commands appear in the activity feed.

## Step 6: What's next

Tell the user what is now available:

- Watch `/qa`, `/design-review`, and `/benchmark` run in visible Chrome with
  every action mirrored in the Side Panel feed.
- Use sidebar chat or direct browse commands like `$B goto`, `$B click`,
  `$B fill`, and `$B snapshot -i`.
- Use `$B focus` to foreground Chrome and `$B disconnect` to close headed mode.

Then proceed with whatever the user asked to do. If they did not specify a task,
ask what they would like to test or browse.
