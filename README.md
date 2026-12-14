# Payline: job board web application

React (Vite) frontend, Express REST API, MySQL database. JavaScript throughout.

```
job-board/
  backend/    Express API, database schema and seed, tests
  frontend/   React app
```

## Requirements

- Node.js 20.19+ or 22.12+
- MySQL 8.0.16+ (older versions ignore the salary CHECK constraint)

## Setup

### 1. Create a MySQL user

In the MySQL shell, as root (choose your own password):

```sql
CREATE USER 'jobboard'@'localhost' IDENTIFIED BY 'change_me';
CREATE USER 'jobboard'@'127.0.0.1' IDENTIFIED BY 'change_me';
GRANT ALL ON job_board.* TO 'jobboard'@'localhost';
GRANT ALL ON job_board.* TO 'jobboard'@'127.0.0.1';
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `.env`: set `DB_PASSWORD`, and set `JWT_SECRET` to the output of

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then:

```bash
npm run db:setup   # creates the database and tables (WIPES existing job_board tables)
npm run db:seed    # optional demo data
npm run dev        # http://localhost:5000
```

### 3. Frontend (second terminal)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev        # http://localhost:5173
```

### Demo accounts (after seeding)

| Role | Email | Password |
|---|---|---|
| Employer | employer@demo.test | Password123 |
| Candidate | candidate@demo.test | Password123 |

`employer2@demo.test` and `employer3@demo.test` also work. All demo companies are fictional.
Do not seed a live site.

## Email setup

With `SMTP_HOST` empty, emails are printed in the backend terminal, so everything works without a mail account.

To send real email, fill these in `backend/.env` and restart the backend.

**Gmail** (turn on 2-Step Verification, then create an App Password in your Google account):

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=you@gmail.com
SMTP_PASS=your16characterapppassword
MAIL_FROM="Payline <you@gmail.com>"
```

For testing without reaching real inboxes, use a sandbox SMTP service such as Mailtrap and paste its host, port,
user and password. Port 465 needs `SMTP_SECURE=true`.

Emails sent: registration, application confirmation (candidate), new applicant (employer), status change (candidate).
A mail failure is logged and does not block the action.

## Tests

The API tests write to the database named in `.env`, so use a development database.

```bash
cd backend
npm run db:setup && npm run db:seed && npm test
```

## API

All routes start with `/api`. Protected routes need `Authorization: Bearer <token>`.

| Method and path | Who |
|---|---|
| POST `/auth/register`, `/auth/login` | anyone |
| GET `/auth/me`, POST `/auth/logout` | logged in |
| GET `/jobs`, `/jobs/meta`, `/jobs/:id` | anyone |
| POST `/jobs`, PUT/DELETE `/jobs/:id` | owning employer |
| GET/PUT `/employer/company` | employer |
| GET `/employer/stats`, `/employer/jobs`, `/employer/jobs/:id` | employer |
| GET `/employer/applications`, `/:id`, `/:id/resume` | owning employer |
| PATCH `/employer/applications/:id/status` | owning employer |
| GET/PUT `/candidate/profile` | candidate |
| POST/PUT/DELETE `/candidate/education`, `/candidate/experience` | candidate |
| GET/POST/DELETE `/candidate/resume` | candidate |
| GET `/candidate/applications`, `/candidate/applications/check/:jobId` | candidate |
| POST `/candidate/applications/:jobId` | candidate |
| PATCH `/candidate/applications/:id/withdraw` | candidate |
| GET `/notifications`, PATCH `/notifications/read-all` | logged in |

`GET /jobs` query parameters: `q`, `location`, `type`, `experience`, `category`, `minSalary`, `maxSalary`
(rupees a year), `sort` (`latest`/`oldest`), `page`, `limit`, `featured`.

## Database

`backend/database/schema.sql`: `users` → `companies` → `jobs` → `applications`, with `categories`, `skills`
(joined through `job_skills` and `candidate_skills`), `candidate_profiles`, `education`, `experience` and `notifications`.
A unique key on `(job_id, candidate_id)` prevents duplicate applications.

## Security

- bcrypt password hashing; JWT checked on every protected request; logout revokes the user's tokens on the server.
- Role and ownership checks in the API. Parameterized SQL.
- Resumes are not publicly served. File type, content signature and size (5 MB) are checked.
- Sign-in and registration are rate limited (`express-rate-limit`).

## Behaviour to know about

- An application can be withdrawn while **Pending** or **Reviewed**. A withdrawn job cannot be applied to again.
- Deleting a job deletes its applications. Set it to **Closed** to keep them.
- Jobs stop being listed after their deadline.
- Salaries are annual, in rupees (`frontend/src/lib/format.js`).
- The home page shows featured jobs first, then the newest. There is no admin role, so feature a job in SQL:
  `UPDATE jobs SET is_featured = TRUE WHERE id = 1;`
- Footer contact details are placeholders (`frontend/src/components/Layout.jsx`).

## Not included

Password reset, email address verification, an admin panel and virus scanning of uploads. Add these before a public launch.

## Deploying

Serve the API and the built frontend (`npm run build`, output in `frontend/dist`) over HTTPS. Set `VITE_API_URL`
before building, and `CLIENT_URL` and `NODE_ENV=production` on the API. Route all frontend paths to `index.html`,
and keep `backend/uploads` on persistent storage. Behind a reverse proxy, set Express `trust proxy` so rate limiting
sees real client addresses.
