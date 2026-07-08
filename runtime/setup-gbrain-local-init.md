# Setup GBrain Local Init

Use for Path 1, Path 2b, Path 3, switch, and local doctor verification.

## Path 1 (Supabase, existing URL)

Collect Session Pooler URL with secret helper and redacted preview:

```bash
. {{BIN_DIR}}/gstack-gbrain-lib.sh
read_secret_to_env GBRAIN_POOLER_URL "Paste Session Pooler URL: " --echo-redacted 's#://[^@]*@#://***@#'
printf '%s' "$GBRAIN_POOLER_URL" | {{BIN_DIR}}/gstack-gbrain-supabase-verify -
```

If verify exit code is 3, it is a direct-connection URL: surface the verifier fix and re-prompt for a Session Pooler URL.

On success, init via env var, never argv, then unset:

```bash
GBRAIN_DATABASE_URL="$GBRAIN_POOLER_URL" gbrain init --non-interactive --json
unset GBRAIN_POOLER_URL GBRAIN_DATABASE_URL
```

gbrain persists the URL in `~/.gbrain/config.json` mode 0600.

## Path 2b (Supabase, manual)

Walk the user through: login to `https://supabase.com/dashboard`; create project `gbrain`; pick region; save generated DB password only until the pooler URL is copied; wait about 2 minutes; Settings -> Database -> Connection Pooler -> Session; copy port 6543 URL. Then run Path 1 secret-read, verify, init, and unset.

## Path 3 (PGLite local)

```bash
gbrain init --pglite --json
```

No network, no secrets.

## Switch

```bash
# PGLite -> Supabase: collect URL with Path 1 flow first.
timeout 180s gbrain migrate --to supabase --url "$URL" --json
# Supabase -> PGLite:
timeout 180s gbrain migrate --to pglite --json
```

If timeout returns 124, surface: "Migration didn't complete in 3 minutes - another gstack session may hold a source-brain lock. Close other workspaces and re-run `/setup-gbrain --switch`. Original brain untouched." STOP.

## Step 5: Verify gbrain doctor

For Paths 1, 2a, 2b, 3, and switch:

```bash
doctor=$(gbrain doctor --json)
status=$(echo "$doctor" | jq -r .status)
```

Proceed only for `ok` or `warnings`. Anything else: surface full doctor output and STOP.
