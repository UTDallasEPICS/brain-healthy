# Brain Healthy: Building Blocks

A cozy wellness game to improve UTD students' mental health.

## Features

- **Quest Tracking**: Students can complete mental health quests for rewards.
- **Lesson Modules**: Students can watch educational videos and complete quizzes for understanding.
- **Friend Connection**: Student can add friends, send messages, and visit their space.
- **Event QR**: Students can scan on-campus QR codes for check-in and earn rewards.
- **House Decoration**: Students can decorate their space with furnitures from the shop.

## Functional Requirements

For all pages: User can access all other pages (except Shop, Decorate) in bottom nav bar. Shop is accessible through an icon in the header, and Decorate is accessible through Home. Light/ dark mode and coin balance are shown in header. Event QR page is yet to be implemented.

- **Home**:
  - User can access Decorate page in front of house
  - User can see personal space and placed decorations
    
- **Avartar**:
  - User can see personal avatar and place available customizations

- **Decorate**:
  - User can access personal inventory and place them inside home
 
- **Inventory**:
  - User can see available furnitures in Furniture, Wall, Decor categories

- **Shop**:
  - User can purchase available furnitures in Furniture, Wall, Decor categories
  - Coin balance is updated according to purchase prices.
 
- **Friends**:
  - User can see current friends and pending requests
  - User can add new friends through IDs
  - User can send friends pre-made messages and visit their space.
    
- **Quests**:
  - User can complete daily, weekly, monthly mental health quests for rewards.
  - Coin balance is updated according to quest rewards.
  - User can access Lesson Modules at the end of the page.
    
- **Lesson Modules**:
  - Students can watch educational videos and complete quizzes for understanding.
  - Coin balance is updated according to lesson rewards.

## Stack

- **Framework**: [Nuxt](https://nuxt.com/)
- **Auth**: [Better Auth](https://www.better-auth.com/)
- **ORM**: [Drizzle](https://orm.drizzle.team/)
- **Database**: [SQLite](https://sqlite.org/)
- **UI Framework**: [Nuxt UI](https://ui.nuxt.com/)
- **Email**: [Nodemailer](https://nodemailer.com/)

## Set Up

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd nuxt-template
```

### 2. Install dependencies

This project uses `pnpm`, but you can use `npm` as well.

```bash
pnpm install
```

### 3. Setup Environment Variables

Copy the example environment file and fill in your details.

```bash
cp .env.example .env
```

Open `.env` and configure the following:

- `DATABASE_URL`: The SQLite connection string (default: `file:./dev.db`).
- `BETTER_AUTH_SECRET`: A secure random string for encryption. You can generate one using `openssl rand -hex 32`.
- `BETTER_AUTH_URL`: The base URL of your application (default: `http://localhost:3000`).
- `EMAIL_USER`: Your Gmail address (for OTP delivery).
- `EMAIL_PASS`: Your Gmail App Password. [How to generate an App Password](https://support.google.com/accounts/answer/185833).

### 4. Database Setup

Initialize your SQLite database and run migrations. You will need to run this command anytime you need to change or create a database.

```bash
pnpm db:migrate
```

During development, if there are any database changes since the last migration, you will need to generate a new migration.

```bash
pnpm db:generate
```

### 5. Start the development server

```bash
pnpm dev
```

Your application will be available at `http://localhost:3000`.

### 6. How to Login

Accounts use an email and password, and only `@utdallas.edu` addresses can sign up.

- **Option A: Sign up**
  Go to `/auth`, choose **Sign up**, and enter your name, UTD email, and a password (8+ characters).
  Open the verification link emailed to you; it signs you in. Until you verify, login is refused
  and a fresh link is sent each time you try.
  No inbox access? Run `pnpm db:studio` and set `emailVerified` on your row in the `user` table.
- **Option B: Use the seeded user**
  Set `SEED_USER_PASSWORD` in `.env`, run `pnpm db:seed`, then log in as
  `seeded-user@utdallas.edu` with that password.
  The seed also creates `seeded-admin@utdallas.edu` (same password, 1000 coins,
  role `admin`). The two accounts are not friends, so you can test sending and
  accepting a friend request between them: copy one account's user ID from the
  header menu and search for it from the other account's Friends → Add tab.

**JWTs for API clients:** the app itself uses a session cookie. Any other client can get a
short-lived (15 min) JWT from `GET /api/auth/token` while signed in, and call the API with
`Authorization: Bearer <jwt>`. Signing keys are published at `/api/auth/jwks`.

## Project Structure

- `app/`: Frontend code (pages, components, assets, composables, middleware, utils).
- `server/`: Backend code (API routes, authentication logic, database utilities).
- `server/db/`: Database schema and seed scripts.
- `drizzle/`: Generated migrations.
- `public/`: Static assets.
- `tests/`: Automated tests (Vitest).
- `docs/`: Project documentation.

## Documentation

All project documentation (other than this README) lives in the [`docs/`](docs/) directory:

- [`docs/requirements.md`](docs/requirements.md) — REQ-F / REQ-NF requirements matrix.
- [`docs/implementation-plan.md`](docs/implementation-plan.md) — How the database schema refactor lands on the codebase, and the build plan.
- [`docs/adr/`](docs/adr/) — Architecture decision records.
- [`docs/testing.md`](docs/testing.md) — Vitest testing guide (from-zero, for beginners).
- [`docs/better_auth.md`](docs/better_auth.md) — Better Auth setup and usage.
- [`docs/file_upload_and_serve.md`](docs/file_upload_and_serve.md) — Uploading and serving files.
- [`docs/mcp.md`](docs/mcp.md) — Recommended MCP servers for AI coding assistants.

## Testing

This template ships with a small **Vitest** testing baseline and an example component test,
so every project starts with a working `pnpm test` command and a reference to copy from.

```bash
pnpm test        # run all tests once
pnpm test:watch  # re-run tests as you edit (Ctrl+C to stop)
```

The baseline is intentionally self-contained: it needs **no `.env` file, no database, no real
email, no browser installation, no dev server, and no customer data**. Clone, `pnpm install`,
and `pnpm test` works immediately.

New to testing? The [**Testing guide**](docs/testing.md) walks a complete beginner through
running, reading, writing, reviewing, and troubleshooting tests — and explains the expectation
that merge requests include a meaningful test for changed behavior.

CI runs `pnpm test` automatically on every pull request and on pushes to `dev`/`stage`/`prod`
(see `.github/workflows/test.yml`), so a broken or missing test is visible before it merges.

> Browser/end-to-end testing (Playwright) is intentionally kept separate from this template.

## GitHub Actions Configuration

**Important**: You must update the GitHub Actions workflow to point to your own repository and AWS configuration.

### Update GitHub Actions

Add the following Secrets and Variables to your repository:

1. **ACTIONS_ROLE_ARN (Secret)**:

   ```yaml
   arn:aws:iam::YOUR-AWS-ACCOUNT-ID:role/YOUR-ROLE-NAME
   ```

2. **REPOSITORY (Variable)**:

   ```yaml
   your-repository-name
   ```

Optionally, you may update the AWS region.

3. **AWS Region** (the `aws-region` in `.github/workflows/deploy.yml`):
   ```yaml
   aws-region: your-aws-region
   ```

### Required AWS Setup

Before the GitHub Actions will work, you need:

1. **AWS ECR Repository**: Create a repository in Amazon ECR
2. **IAM Role**: Create a role with GitHub Actions OIDC provider and ECR permissions
3. **GitHub Secrets**: Ensure your repository has the necessary AWS permissions

## License

MIT

# Home and shop API

Run the app with `pnpm dev` and sign in first. The API uses the Better Auth session
cookie, so browser requests from the signed-in app are authenticated automatically.
For a REST client, copy the `Cookie` request header from a signed-in browser session
and send it with each request.

| Method  | Path                                      | Purpose                                                                                                          |
| ------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/api/house`                              | Your house, placed decorations, and coin balance                                                                 |
| `GET`   | `/api/decorations`                        | Shop catalog and your coin balance                                                                               |
| `GET`   | `/api/decorations/inventory`              | Your owned decorations                                                                                           |
| `GET`   | `/api/coins`                              | Your balance and latest 20 coin transactions                                                                     |
| `POST`  | `/api/decorations/:decorationId/purchase` | Buy a decoration; returns the owned inventory item                                                               |
| `PATCH` | `/api/house/decorations/:ownedItemId`     | Place or put away an item; optional `positionX`, `positionY` (0–100) and `rotation` (-360–360) save its position |

Example from the browser console while signed in:

```js
const shop = await fetch('/api/decorations').then((response) => response.json())
console.log(shop.coins, shop.decorations)
```

Example with curl (replace the cookie value with the one from your browser's Network
request headers):

```sh
curl -H 'Cookie: better-auth.session_token=YOUR_SESSION_COOKIE' \
  http://localhost:3000/api/house
```

API calls require a signed-in account. An unauthenticated request returns HTTP 401.
