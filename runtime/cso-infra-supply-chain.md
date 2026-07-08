## CSO Infrastructure And Supply-Chain Phases

Use for Phase 2-6. In `--diff`, scope each phase to changed files/configs or current-branch commits versus the base branch.

### Phase 2: Secrets Archaeology

Find leaked credentials in history, tracked env files, and CI inline secrets.

```bash
git log -p --all -S "AKIA" --diff-filter=A -- "*.env" "*.yml" "*.yaml" "*.json" "*.toml" 2>/dev/null
git log -p --all -S "sk-" --diff-filter=A -- "*.env" "*.yml" "*.json" "*.ts" "*.js" "*.py" 2>/dev/null
git log -p --all -G "ghp_|gho_|github_pat_|xoxb-|xoxp-|xapp-" 2>/dev/null
git log -p --all -G "password|secret|token|api_key" -- "*.env" "*.yml" "*.json" "*.conf" 2>/dev/null
git ls-files '*.env' '.env.*' 2>/dev/null | grep -v '.example\|.sample\|.template'
grep -q "^\.env$\|^\.env\.\*" .gitignore 2>/dev/null && echo ".env IS gitignored" || echo "WARNING: .env NOT in .gitignore"
```

For CI inline secrets, inspect workflow/config files for `password:`, `token:`, `secret:`, and `api_key:` that do not use `${{ secrets.* }}` or the platform secret store.

Severity: CRITICAL for active secret prefixes in history; HIGH for tracked `.env` or inline CI credentials; MEDIUM for suspicious example values. Exclude `your_`, `changeme`, `TODO`, and test fixtures unless reused in non-test code. Rotated secrets still count as exposed. In diff mode, replace `--all` history searches with `<base>..HEAD`.

### Phase 3: Dependency Supply Chain

Detect package managers: package.json, Gemfile, requirements.txt/pyproject.toml, Cargo.toml, go.mod. Run available audit tools; if a tool is missing, report `SKIPPED - tool not installed` with install instructions, not as a finding.

Check production dependency install scripts (`preinstall`, `postinstall`,
`install`) when `node_modules` is hydrated. Check that lockfiles exist and are
tracked by git.

Severity: CRITICAL for high/critical CVEs in direct deps; HIGH for prod install
scripts or missing lockfile; MEDIUM for abandoned packages, medium CVEs, or
untracked lockfiles. devDependency CVEs are MEDIUM max. `node-gyp`/`cmake`
install scripts are MEDIUM. Exclude no-fix/no-exploit advisories and missing
lockfiles in library repos.

### Phase 4: CI/CD Pipeline Security

For each workflow, check: unpinned third-party actions (`uses:` not SHA-pinned), `pull_request_target`, script injection via `${{ github.event.* }}` in `run:`, secrets in env/run that could leak, and CODEOWNERS protection on workflow files.

Severity: CRITICAL for `pull_request_target` plus PR-code checkout or `${{ github.event.*.body }}` script injection; HIGH for unpinned third-party actions or unmasked secrets as env vars; MEDIUM for missing CODEOWNERS. First party `actions/*` unpinned is MEDIUM. `pull_request_target` without PR ref checkout is safe per precedent #11. Secrets in `with:` blocks are handled by runtime.

### Phase 5: Infrastructure Shadow Surface

Dockerfiles: missing `USER`, secrets as `ARG`, `.env` copied into images, exposed ports. Config: prod DB URLs (`postgres://`, `mysql://`, `mongodb://`, `redis://`) excluding localhost/127.0.0.1/example.com; staging/dev pointing at prod. IaC: Terraform `"*"` IAM actions/resources, `.tf`/`.tfvars` secrets; Kubernetes privileged containers, hostNetwork, hostPID.

Severity: CRITICAL for committed prod DB creds, sensitive `"*"` IAM, or secrets
baked into images; HIGH for root prod containers, staging with prod DB access,
or privileged Kubernetes; MEDIUM for missing `USER` or unexplained exposed ports.
Exclude local docker-compose with localhost (precedent #12), read-only Terraform
`data` sources, and local/test/dev K8s localhost manifests.

### Phase 6: Webhook And Integration Audit

Find webhook/hook/callback routes. For each, verify signature checks exist in
the handler, parent router, middleware stack, or API gateway evidence. Look for
signature, hmac, verify, digest, x-hub-signature, stripe-signature, svix. Do not
make live HTTP requests to webhook endpoints.

Also search for TLS verification disabled (`verify.*false`, `VERIFY_NONE`,
`InsecureSkipVerify`, `NODE_TLS_REJECT_UNAUTHORIZED.*0`) and overly broad OAuth
scope configuration.

Severity: CRITICAL for webhooks with no signature verification; HIGH for TLS
verification disabled in prod code or broad OAuth scopes; MEDIUM for
undocumented outbound third-party data flows. Exclude TLS-disabled test code.
Private-network webhooks are MEDIUM max. API-gateway-verified webhooks are not
findings if evidence exists.
