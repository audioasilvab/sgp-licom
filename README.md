# Academic Internship Management System

Web application for managing the academic internship process for the Bachelor’s degree in Computing at the Experimental Faculty of Sciences, University of Zulia.

The system incorporates the five participants in the process (coordination, student, company, academic supervisor, and workplace supervisor), a dual validation process for applications, hour tracking, supervisor evaluations, and the issuance of acceptance letters and certificates of completion.

> [!NOTE]
> This project does not aim to produce a definitive or fully functional application; rather, it seeks to observe and analyze what an artificial intelligence tool—such as OpenCOde—is capable of generating based on a simple, general description of a problem.

## Technologies

- **Backend:** Node.js, Express 5
- **Database:** SQLite via `node:sqlite` (`DatabaseSync`), with no native dependencies
- **Authentication:** JWT in an `httpOnly` cookie, passwords hashed with bcrypt
- **Validation:** Zod
- **Security:** Helmet with Content Security Policy, rate limiting for authentication, role-based access control
- **Frontend:** HTML, CSS, and modular JavaScript (ESM), with no frameworks
- **Testing:** `node:test` with a full end-to-end workflow

Requires **Node.js 22.5 or higher** due to the built-in `node:sqlite` module.

## Local installation

```bash
git clone <repository-url>
cd si
npm install
cp .env.example .env
npm run db:reset
npm start
```

Open `http://localhost:3000`. The command `npm run db:reset` deletes the existing database and loads the demo data.

For development with automatic reloading:

```bash
npm run dev
```

## Environment Variables

| Variable | Description | Default Value |
| --- | --- | --- |
| `PORT` | HTTP server port | `3000` |
| `NODE_ENV` | `development`, `production`, or `test` | `development` |
| `JWT_SECRET` | Key used to sign tokens (required in production) | Development key |
| `JWT_EXPIRES_IN` | Token validity duration | `8h` |
| `DB_FILE` | Path to the SQLite file | `./data/pasantias.db` |
| `MIN_HOURS` | Minimum hours for an internship | `240` |
| `MAX_WEEKLY_HOURS` | Maximum weekly hours | `40` |
| `SEED_DEMO` | Load demo data if the database is empty | `true` |

All accounts use the password **`Pasantia123*`**.

| Role | Email |
| --- | --- |
| Coordinator | `coordinador@pasantias.edu.ve` |
| Student | `estudiante@pasantias.edu.ve` |
| Student | `carlos@pasantias.edu.ve` |
| Verified company | `empresa@techsoluciones.com` |
| Unverified company | `empresa@datalab.com` |
| Academic tutor | `tutor.academico@pasantias.edu.ve` |
| Academic tutor | `tutor.academico2@pasantias.edu.ve` |
| Corporate tutor | `tutor.empresarial@techsoluciones.com` |
| Corporate tutor | `tutor.empresarial2@techsoluciones.com` |

## Roles and Process Flow

1. **Company:** Registers an internship offer. Only verified companies may post offers.
2. **Coordination:** Validates and publishes the offer, or rejects it, providing a reason.
3. **Student:** Explores published offers and submits an application, including a cover letter. A student may have only one active application at a time.
4. **Company:** Reviews candidates and marks them as either shortlisted or rejected.
5. **Coordination:** Approves the shortlisted application, assigns an academic supervisor and a company supervisor, and generates an acceptance letter. This constitutes the dual validation process.
6. **Student:** Logs the hours completed. The company supervisor (or the coordination team) validates or rejects these entries.
7. **Supervisors:** Submit their evaluations, assigning a grade from 0 to 20.
8. **Coordination:** Finalizes the internship once 100% of the required hours have been completed and both evaluations have been submitted. A certificate of completion is then issued.

The documents (acceptance letter and certificate) can be viewed and printed from the system.

## Frontend Modules

- **Dashboard:** indicators and pending tasks based on the user's role.
- **Offers:** registration, validation, closing, viewing, and application.
- **Applications:** tracking, company decisions, approval, and withdrawal.
- **Internships:** logging and validation of hours, evaluations, reassignment of mentors, cancellation, and completion.
- **Actors:** verification of companies, creation of mentors, and account activation/deactivation.
- **Reports:** indicators for offers and internships, with CSV export functionality.
- **Profile:** personal and company information, and management of corporate mentors.

## Main API

All routes begin with `/api` and, with the exception of login and registration, require an authenticated session.

| Method and route | Description |
| --- | --- |
| `GET /health` | Service status |
| `POST /auth/login` | Log in |
| `POST /auth/register` | Register a student or company |
| `POST /auth/logout` | Log out |
| `GET /auth/me` | Current session |
| `GET /users` | List users (coordination) |
| `POST /users` | Create an academic or corporate tutor |
| `PATCH /users/:id/active` | Activate or deactivate an account |
| `GET /users/profile` | User profile |
| `PUT /users/profile` | Update profile |
| `GET /companies` | List companies |
| `GET /companies/me` | Company of the authenticated user |
| `POST /companies/me/tutors` | Create a corporate tutor |
| `PATCH /companies/me/tutors/:id/active` | Activate or deactivate a tutor |
| `GET /companies/:id/tutors` | Tutors for a specific company |
| `PATCH /companies/:id/verify` | Verify a company |
| `GET /offers` | List offers with filters |
| `GET /offers/:id` | Offer details |
| `POST /offers` | Register an offer |
| `PUT /offers/:id` | Update an offer |
| `PATCH /offers/:id/validate` | Publish or reject an offer |
| `PATCH /offers/:id/close` | Close an offer |
| `POST /offers/:id/applications` | Apply for an offer |
| `GET /applications` | List applications |
| `GET /applications/:id` | Application details |
| `PATCH /applications/:id/decision` | Company decision |
| `PATCH /applications/:id/withdraw` | Withdraw application |
| `POST /applications/:id/approve` | Approve and formalize internship |
| `GET /internships` | List internships |
| `GET /internships/:id` | Internship details |
| `GET /internships/:id/certificate` | Completion certificate |
| `POST /internships/:id/hours` | Log hours |
| `PATCH /internships/:id/hours/:logId` | Validate or reject hours |
| `POST /internships/:id/evaluations` | Submit supervisor evaluation |
| `PATCH /internships/:id/finalize` | Finalize internship |
| `PATCH /internships/:id/cancel` | Cancel internship |
| `PATCH /internships/:id/tutors` | Reassign supervisors |
| `GET /reports/dashboard` | Dashboard metrics |
| `GET /reports/offers` | Offers report |
| `GET /reports/internships` | Internships report |
| `GET /reports/internships/export.csv` | CSV export |

Successful responses use the format `{ "data": ... }`, and errors use `{ "error": { "message": "...", "details": [...] } }`.

## Tests

```bash
npm test
```

The tests use a temporary database, execute the complete workflow (job offer, application, approval, hours, evaluations, certificate of completion), and verify role-based permissions, public registration, and restrictions for unverified companies.

## Project structure

```text
si/
├── public/
│   ├── app.html
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js
│       ├── actions.js
│       ├── api.js
│       ├── login.js
│       ├── state.js
│       ├── ui.js
│       └── views/
├── scripts/reset-db.js
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config.js
│   ├── db/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   └── utils/
├── tests/flow.test.js
├── .env.example
└── package.json
```

## Security and Deployment Notes

- In a production environment, define a long, random `JWT_SECRET` and set `NODE_ENV=production` to enable `secure` cookies (requires HTTPS).
- The SQLite database is stored in `data/pasantias.db`; back it up periodically.
- To host the system on a local network, start it using `PORT=3000` and access it via a web browser from another device on the same network.
- Do not commit the `.env` file or the database to the repository.

## Credits

Academic project for Software Engineering – Project I, Bachelor’s Degree in Computing, Experimental Faculty of Sciences, University of Zulia.