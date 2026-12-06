# Deploying Active Era

The app runs as two Vercel projects from this repo, plus the MongoDB Atlas database.

## Live addresses

- Site: https://active-era.vercel.app
- API: https://active-era-api.vercel.app/api
- API health check: https://active-era-api.vercel.app/api/health

| Part | Vercel project root | What runs |
|---|---|---|
| API | `server` | Express app as one serverless function (`server/api/index.js`); `server/vercel.json` sends every request to it |
| Client | `client` | Vite build of the React app; `client/vercel.json` serves `index.html` for every path so routes like `/profile` work on refresh |

Every push to `main` redeploys both projects. Pull requests get preview deployments.

## One-time setup

1. **Atlas:** Network Access must allow `0.0.0.0/0`, because Vercel has no fixed IP addresses.
2. **GitHub:** the repo owner approves the Vercel GitHub app for this repository.
3. **API project:** import the repo in Vercel, set Root Directory to `server`, Framework Preset to "Other", and add:

   | Variable | Value |
   |---|---|
   | `MONGO_URI` | Atlas connection string (keep it private) |
   | `JWT_SECRET` | a new long random string, not the one used locally |
   | `CLIENT_URL` | the client's Vercel address, e.g. `https://<client>.vercel.app`. Several can be listed, comma-separated |

4. **Client project:** import the repo again, set Root Directory to `client` (Vite is detected), and add:

   | Variable | Value |
   |---|---|
   | `VITE_API_URL` | the API's address plus `/api`, e.g. `https://<api>.vercel.app/api` |

   `VITE_API_URL` is read at build time, so redeploy the client after changing it.

## Check after deploying

- `https://<api>.vercel.app/api/health` returns `{"status":"ok"}`
- On the client: sign up, sign in, open My Profile and save a change, add/edit/delete a workout, then refresh `/profile`

## Local development is unchanged

```bash
cd server && npm run dev    # http://localhost:5000/api
cd client && npm run dev    # http://localhost:5173
```
