# LinkedIn Post Automate

A full-stack MERN application (MongoDB · Express · React · Node.js) that uses OpenAI GPT-4 to automatically generate professional LinkedIn posts for your projects. Users manage projects, and the system auto-produces a series of LinkedIn-style updates — milestone reports, tutorials, reflections, and more — on a configurable schedule.

---

## Features

- **Project Management** – Create and manage multiple projects with titles, descriptions, milestones, and preferences
- **AI Post Generation** – GPT-4-powered LinkedIn posts in six styles: Professional, Inspirational, Educational, Casual, Corporate, Technical
- **Post Customization** – Configure tone, audience level (Novice / Intermediate / Expert), post length, and pacing
- **Image Generation** – Optional DALL·E AI images or QuickChart bar charts embedded in posts
- **Scheduling** – `node-cron` background jobs auto-generate posts on configurable intervals (e.g., every 3 days)
- **Review Dashboard** – Approve, edit, reject, or regenerate each post draft before publishing
- **Revision History** – All edits are tracked per post
- **Authentication** – JWT-based auth with bcrypt-hashed passwords
- **Rate Limiting** – Configurable daily limits and per-route throttling

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, react-hot-toast, react-icons |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose ODM |
| AI Text | OpenAI GPT-4o-mini |
| AI Images | OpenAI DALL·E 3 |
| Charts | QuickChart (Chart.js URL API) |
| Scheduler | node-cron |
| Auth | JWT + bcryptjs |
| Deployment | Docker, Docker Compose, Nginx, PM2, Let's Encrypt |

---

## Project Structure

```
linkedin-post-automate/
├── backend/
│   ├── src/
│   │   ├── config/db.js          # MongoDB connection
│   │   ├── middleware/           # auth.js, rateLimiter.js
│   │   ├── models/               # User.js, Project.js, PostDraft.js
│   │   ├── routes/               # auth.js, projects.js, posts.js, generate.js
│   │   ├── services/             # openaiService.js, imageService.js, schedulerService.js
│   │   ├── utils/logger.js       # Winston logger
│   │   └── server.js
│   ├── Dockerfile
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/           # Layout.jsx, Sidebar.jsx
│   │   ├── context/AuthContext.js
│   │   ├── pages/                # Dashboard, Projects, ProjectDetail, Posts, Settings
│   │   ├── services/api.js
│   │   ├── App.js
│   │   └── index.js
│   ├── Dockerfile
│   └── package.json
├── nginx/nginx.conf
├── docker-compose.yml
├── ecosystem.config.js           # PM2 config
└── package.json                  # Root convenience scripts
```

---

## Quick Start (Development)

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- OpenAI API key — optional (demo mode works without one)

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Backend

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your values
```

Required variables:

```env
MONGODB_URI=mongodb://localhost:27017/linkedin_post_automate
JWT_SECRET=your-strong-secret-here
OPENAI_API_KEY=sk-your-openai-key-here
FRONTEND_URL=http://localhost:3000
```

> **Demo mode:** Without an OpenAI key the app returns realistic mock posts — test the full UI without API costs.

### 3. Run

```bash
# Terminal 1
npm run dev:backend      # API at http://localhost:5000

# Terminal 2
npm run dev:frontend     # UI  at http://localhost:3000
```

---

## API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user profile |
| PUT | `/api/auth/preferences` | Update default preferences |

### Projects
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get project |
| PUT | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Deactivate project |
| GET | `/api/projects/:id/stats` | Project statistics |

### Posts
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/posts` | All drafts (filter by status/project) |
| PUT | `/api/posts/:id` | Edit content |
| PUT | `/api/posts/:id/approve` | Approve draft |
| PUT | `/api/posts/:id/reject` | Reject draft |
| PUT | `/api/posts/:id/publish` | Mark as published |
| DELETE | `/api/posts/:id` | Delete draft |

### Generate
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/generate/posts` | Generate AI posts for a project |
| POST | `/api/generate/image` | Generate image for a specific post |
| POST | `/api/generate/regenerate/:id` | Regenerate a post with AI |

---

## Docker Deployment

```bash
cp backend/.env.example .env  # fill in production values
docker-compose up -d --build
docker-compose logs -f backend
```

---

## VPS Deployment (Ubuntu)

```bash
# Node.js + MongoDB
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs && sudo systemctl start mongod

# Deploy
git clone <repo-url> /var/www/linkedin-app && cd /var/www/linkedin-app
npm run install:all
cp backend/.env.example backend/.env  # edit with real values
npm run build:frontend

# PM2
npm install -g pm2
pm2 start ecosystem.config.js --env production
pm2 save && pm2 startup

# Nginx
sudo cp nginx/nginx.conf /etc/nginx/sites-available/linkedin-app
sudo ln -s /etc/nginx/sites-available/linkedin-app /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourdomain.com

# Firewall
sudo ufw allow ssh && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

---

## Database Schema

**User** `{ username, email, passwordHash, preferences: { defaultTone, defaultAudienceLevel, defaultPostingIntervalDays } }`

**Project** `{ userId, name, description, milestones[], tone, audienceLevel, postingIntervalDays, postLength, includeImages, imageType, totalPostsGenerated, nextScheduledDate, tags[] }`

**PostDraft** `{ projectId, userId, sequenceNumber, contentText, imageUrl, imageType, scheduledDate, status, tone, audienceLevel, postType, revisionHistory[], generationPrompt }`

---

## Roadmap

| Phase | Status | Description |
|---|---|---|
| MVP | ✅ | Project creation, AI generation, React dashboard |
| Phase 2 | ✅ | Scheduling, tone/audience selectors, pagination |
| Phase 3 | ✅ | Image generation (DALL·E + QuickChart) |
| Phase 4 | 🔜 | Rich-text editor, email notifications, analytics, CSV export |

---

## Security

- All API keys stay **server-side** — never sent to the browser
- JWT tokens + bcrypt password hashing
- Helmet.js HTTP security headers on every response
- CORS restricted to the configured frontend origin
- Per-route rate limiting (strictest on `/api/generate`)
- UFW firewall + Nginx reverse proxy on VPS
