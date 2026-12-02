# travel-itinerary-capstone
capstone website project

## Starting a production build

Production runs on the droplet with Docker Compose. Caddy is the public entry point: it serves `/apis/*` from the backend and everything else from the frontend, and it gets an HTTPS certificate on its own.

### 1. Set up `project.env` (in the repo root, on the server)

`project.env` is never committed. Check which keys exist without printing their values:

```
grep -oE '^[A-Z_0-9]+' project.env
```

It needs at least:

| Key | What it is for |
| --- | --- |
| `DOMAIN` | The public hostname only, for example `morelia.ddfullstack.cloud`. No `http://`, no `/`, no port. Caddy uses it to get an HTTPS certificate, and the frontend build uses it to allow form posts from the site. |
| `PUBLIC_URL` | The full address with `https://`. Used for the links in invite emails and texts. |
| `SESSION_SECRET` | Signs the backend's sessions. |
| `SESSION_SECRET_1` | Signs the frontend's session cookie. The frontend container will not start without it (this caused a 502 once). |
| `GOOGLE_CLIENT_ID` | Google sign-in. |
| `POSTGRES_*`, `REDIS_HOST`, `REDIS_PORT` | Database and session store. |
| `RESEND_API_KEY`, `RESEND_DOMAIN` | Sending invite emails. |

### 2. Build and start

Leave out the override file, which opens the dev port 8080:

```
cd ~/capstone
docker compose -f docker-compose.yml --env-file project.env up -d --build
```

`--env-file project.env` is required. The frontend reads `DOMAIN` while it is being built, and Compose only passes it into the build from `--env-file`, not from `env_file:`. Without it, the domain is empty and every form post (including Google sign-in) fails with `400 Bad Request`. To catch this early, the frontend build now **stops with an error** when `DOMAIN` is empty, instead of producing a site that breaks.

To rebuild one service after a change:

```
docker compose --env-file project.env up -d --build frontend    # frontend changes
docker compose --env-file project.env up -d --build backend     # backend changes
docker compose up -d caddy                                      # only after editing DOMAIN
```

### 3. Check that it works

- `docker compose ps` shows every service as running.
- `https://<DOMAIN>/` loads, and `http://<DOMAIN>/` redirects to it.
- `https://<DOMAIN>/apis/health` returns 200.
- A **502** from Caddy means the frontend container is down. Run `docker compose logs --tail 50 frontend` and look for the error (a missing `SESSION_SECRET_1` is the usual cause).

### Deploying new code to the server (the standard steps)

The server (`~/capstone`) is a plain folder, **not a git checkout**, so `git pull` does not work there. New code gets onto it by uploading files from your computer. Always upload **everything tracked in `develop`**, not just the files you changed: when only a few files are sent, other merged features never reach the site (the share-snapshot button and the busy-days card were each missing from the live site this way).

1. **Start from an up-to-date `develop` on your computer.** Use a folder where `develop` is checked out, not a feature branch, so the server matches `develop`:
   ```
   git switch develop && git pull
   ```
2. **Preview the upload.** A dry run (`-n`) that changes nothing, and lists only the files that differ (`-c` compares contents, not dates). Replace `morelia-media` with your server login:
   ```
   git ls-files | rsync -avnc --files-from=- . morelia-media@morelia.ddfullstack.cloud:~/capstone/
   ```
3. **If the list looks right, upload.** Same command without the `n`:
   ```
   git ls-files | rsync -avc --files-from=- . morelia-media@morelia.ddfullstack.cloud:~/capstone/
   ```
   - `git ls-files` sends only files tracked by git, so `project.env`, `.env` files and `node_modules` are never copied or overwritten.
   - Nothing is deleted on the server. A file you removed from the project stays on the server until you delete it there by hand.
4. **Rebuild on the server** (`--env-file project.env` is required, see above):
   ```
   ssh morelia-media@morelia.ddfullstack.cloud
   cd ~/capstone
   docker compose --env-file project.env up -d --build backend frontend
   ```
   Rebuild only `frontend` if nothing in `backend/` changed.
5. **Check it.** `docker compose ps` shows everything running, `https://<DOMAIN>/` loads, `https://<DOMAIN>/apis/health` returns 200, and a hard refresh (Cmd+Shift+R) shows the new feature.

### One-time setup

- **DNS:** the domain's A record points at the server.
- **Ports:** 80 and 443 are open, including any cloud firewall. Caddy needs them to get its certificate.
- **Google sign-in:** in Google Cloud Console, add `https://<DOMAIN>` to the OAuth client's Authorized JavaScript origins. Without it, sign-in shows `Error 400: origin_mismatch`.
