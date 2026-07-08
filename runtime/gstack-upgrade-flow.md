# gstack Upgrade Flow
Use for both preamble `UPGRADE_AVAILABLE` handling and direct `/gstack-upgrade`.
## Preamble Step 1: Ask Or Auto-Upgrade
Check auto-upgrade:
```bash
_AUTO=""
[ "${GSTACK_AUTO_UPGRADE:-}" = "1" ] && _AUTO="true"
[ -z "$_AUTO" ] && _AUTO=$({{BIN_DIR}}/gstack-config get auto_upgrade 2>/dev/null || true)
echo "AUTO_UPGRADE=$_AUTO"
```
If `AUTO_UPGRADE=true` or `AUTO_UPGRADE=1`, skip AskUserQuestion, log `Auto-upgrading gstack v{old} -> v{new}...`, then continue at Step 2. If setup fails, restore the `.bak` backup and warn: `Auto-upgrade failed - restored previous version. Run /gstack-upgrade manually to retry.`
Otherwise ask: `gstack v{new} is available (you're on v{old}). Upgrade now?`
Options:
- `Yes, upgrade now`: continue at Step 2.
- `Always keep me up to date`: run `{{BIN_DIR}}/gstack-config set auto_upgrade true`, say future updates will install automatically, then continue at Step 2.
- `Not now`: write snooze state below with escalating backoff, continue the current skill, and do not mention the upgrade again.
- `Never ask again`: run `{{BIN_DIR}}/gstack-config set update_check false`, say how to re-enable, then continue the current skill.
Snooze state:
```bash
_SNOOZE_FILE="$HOME/.gstack/update-snoozed"
_REMOTE_VER="{new}"
_CUR_LEVEL=0
if [ -f "$_SNOOZE_FILE" ]; then
  _SNOOZED_VER=$(awk '{print $1}' "$_SNOOZE_FILE")
  if [ "$_SNOOZED_VER" = "$_REMOTE_VER" ]; then
    _CUR_LEVEL=$(awk '{print $2}' "$_SNOOZE_FILE")
    case "$_CUR_LEVEL" in *[!0-9]*) _CUR_LEVEL=0 ;; esac
  fi
fi
_NEW_LEVEL=$((_CUR_LEVEL + 1))
[ "$_NEW_LEVEL" -gt 3 ] && _NEW_LEVEL=3
echo "$_REMOTE_VER $_NEW_LEVEL $(date +%s)" > "$_SNOOZE_FILE"
```
Substitute `{new}` from `UPGRADE_AVAILABLE`. Tell the next reminder duration: 24h, 48h, or 1 week. Mention `auto_upgrade: true` in `~/.gstack/config.yaml`.
## Step 2: Detect Install
```bash
if [ -d "$HOME/.claude/skills/gstack/.git" ]; then
  INSTALL_TYPE="global-git"
  INSTALL_DIR="$HOME/.claude/skills/gstack"
elif [ -d "$HOME/.gstack/repos/gstack/.git" ]; then
  INSTALL_TYPE="global-git"
  INSTALL_DIR="$HOME/.gstack/repos/gstack"
elif [ -d ".claude/skills/gstack/.git" ]; then
  INSTALL_TYPE="local-git"
  INSTALL_DIR=".claude/skills/gstack"
elif [ -d ".agents/skills/gstack/.git" ]; then
  INSTALL_TYPE="local-git"
  INSTALL_DIR=".agents/skills/gstack"
elif [ -d ".claude/skills/gstack" ]; then
  INSTALL_TYPE="vendored"
  INSTALL_DIR=".claude/skills/gstack"
elif [ -d "$HOME/.claude/skills/gstack" ]; then
  INSTALL_TYPE="vendored-global"
  INSTALL_DIR="$HOME/.claude/skills/gstack"
else
  echo "ERROR: gstack not found"
  exit 1
fi
echo "Install type: $INSTALL_TYPE at $INSTALL_DIR"
```
Use the printed `INSTALL_TYPE` and `INSTALL_DIR`.
## Step 3: Save Old Version
```bash
OLD_VERSION=$(cat "$INSTALL_DIR/VERSION" 2>/dev/null || echo "unknown")
```
## Step 4: Upgrade
For `global-git` or `local-git`:
```bash
cd "$INSTALL_DIR"
STASH_OUTPUT=$(git stash 2>&1)
git fetch origin
git reset --hard origin/main
./setup
```
If `$STASH_OUTPUT` contains `Saved working directory`, warn: `Note: local changes were stashed. Run git stash pop in the skill directory to restore them.`
For `vendored` or `vendored-global`:
```bash
PARENT=$(dirname "$INSTALL_DIR")
TMP_DIR=$(mktemp -d)
git clone --depth 1 https://github.com/garrytan/gstack.git "$TMP_DIR/gstack"
mv "$INSTALL_DIR" "$INSTALL_DIR.bak"
mv "$TMP_DIR/gstack" "$INSTALL_DIR"
cd "$INSTALL_DIR" && ./setup
rm -rf "$INSTALL_DIR.bak" "$TMP_DIR"
```
## Step 4.5: Local Vendored Copy
Detect a separate local vendored copy and team mode:
```bash
_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
LOCAL_GSTACK=""
if [ -n "$_ROOT" ] && [ -d "$_ROOT/.claude/skills/gstack" ]; then
  _RESOLVED_LOCAL=$(cd "$_ROOT/.claude/skills/gstack" && pwd -P)
  _RESOLVED_PRIMARY=$(cd "$INSTALL_DIR" && pwd -P)
  if [ "$_RESOLVED_LOCAL" != "$_RESOLVED_PRIMARY" ]; then
    LOCAL_GSTACK="$_ROOT/.claude/skills/gstack"
  fi
fi
_TEAM_MODE=$({{BIN_DIR}}/gstack-config get team_mode 2>/dev/null || echo "false")
echo "LOCAL_GSTACK=$LOCAL_GSTACK"
echo "TEAM_MODE=$_TEAM_MODE"
```
If `LOCAL_GSTACK` is non-empty and `TEAM_MODE=true`, remove the vendored copy:
```bash
cd "$_ROOT"
git rm -r --cached .claude/skills/gstack/ 2>/dev/null || true
if ! grep -qF '.claude/skills/gstack/' .gitignore 2>/dev/null; then
  echo '.claude/skills/gstack/' >> .gitignore
fi
rm -rf "$LOCAL_GSTACK"
```
Say: `Removed vendored copy at $LOCAL_GSTACK (team mode active - global install is the source of truth). Commit the .gitignore change when ready.`
If `LOCAL_GSTACK` is non-empty and team mode is not true, update it from the upgraded primary install:
```bash
mv "$LOCAL_GSTACK" "$LOCAL_GSTACK.bak"
cp -Rf "$INSTALL_DIR" "$LOCAL_GSTACK"
rm -rf "$LOCAL_GSTACK/.git"
cd "$LOCAL_GSTACK" && ./setup
rm -rf "$LOCAL_GSTACK.bak"
```
Say: `Also updated vendored copy at $LOCAL_GSTACK - commit .claude/skills/gstack/ when you're ready.`
If setup fails, restore and warn:
```bash
rm -rf "$LOCAL_GSTACK"
mv "$LOCAL_GSTACK.bak" "$LOCAL_GSTACK"
```
Say: `Sync failed - restored previous version at $LOCAL_GSTACK. Run /gstack-upgrade manually to retry.`
## Step 4.75: Version Migrations
Run idempotent `gstack-upgrade/migrations/v{VERSION}.sh` scripts newer than `OLD_VERSION`:
```bash
MIGRATIONS_DIR="$INSTALL_DIR/gstack-upgrade/migrations"
if [ -d "$MIGRATIONS_DIR" ]; then
  for migration in $(find "$MIGRATIONS_DIR" -maxdepth 1 -name 'v*.sh' -type f 2>/dev/null | sort -V); do
    m_ver="$(basename "$migration" .sh | sed 's/^v//')"
    if [ "$OLD_VERSION" != "unknown" ] && [ "$(printf '%s\n%s' "$OLD_VERSION" "$m_ver" | sort -V | head -1)" = "$OLD_VERSION" ] && [ "$OLD_VERSION" != "$m_ver" ]; then
      echo "Running migration $m_ver..."
      bash "$migration" || echo "  Warning: migration $m_ver had errors (non-fatal)"
    fi
  done
fi
```
## Step 5: Marker And Cache
```bash
mkdir -p ~/.gstack
echo "$OLD_VERSION" > ~/.gstack/just-upgraded-from
rm -f ~/.gstack/last-update-check
rm -f ~/.gstack/update-snoozed
```
## Step 6: What's New
Read changelog plus archive:
```bash
{ cat "$INSTALL_DIR/CHANGELOG.md"; gzip -cd "$INSTALL_DIR/CHANGELOG_ARCHIVE.md.gz" 2>/dev/null || true; }
```
Summarize entries between old and new as 5-7 theme-grouped bullets. Focus on user-facing changes and skip internal refactors unless significant.
```text
gstack v{new} - upgraded from v{old}!

What's new:
- [bullet 1]
- [bullet 2]
- ...

Happy shipping!
```
## Step 7: Continue
After What's New, continue the originally invoked skill.
## Standalone `/gstack-upgrade`
When invoked directly, force a fresh update check:
```bash
{{BIN_DIR}}/gstack-update-check --force 2>/dev/null || \
~/.claude/skills/gstack/bin/gstack-update-check --force 2>/dev/null || \
.claude/skills/gstack/bin/gstack-update-check --force 2>/dev/null || true
```
If output is `UPGRADE_AVAILABLE <old> <new>`, follow Steps 2-6.
If no output, primary is up to date. Run Step 2, then Step 4.5 detection:
- Empty `LOCAL_GSTACK`: say `You're already on the latest version (v{version}).`
- Non-empty `LOCAL_GSTACK` and `TEAM_MODE=true`: use Step 4.5 team-mode removal and say `Global v{version} is up to date. Removed stale vendored copy (team mode active). Commit the .gitignore change when ready.`
- Non-empty `LOCAL_GSTACK` and team mode not true: compare versions.
```bash
PRIMARY_VER=$(cat "$INSTALL_DIR/VERSION" 2>/dev/null || echo "unknown")
LOCAL_VER=$(cat "$LOCAL_GSTACK/VERSION" 2>/dev/null || echo "unknown")
echo "PRIMARY=$PRIMARY_VER LOCAL=$LOCAL_VER"
```
If versions differ, use the Step 4.5 sync block and say `Global v{PRIMARY_VER} is up to date. Updated local vendored copy from v{LOCAL_VER} -> v{PRIMARY_VER}. Commit .claude/skills/gstack/ when you're ready.`
If versions match, say `You're on the latest version (v{PRIMARY_VER}). Global and local vendored copy are both up to date.`
