# Loan Application Tracking and Approval System

ITEC 116 backend prototype for submitting loans, attaching document metadata, recording credit reviews, and tracking final decisions. Built with NestJS, TypeORM, MySQL 8.4, and JWT. The Postman collection covers all 21 routes.

## Run locally

1. Install Node.js 22 or newer and MySQL 8.4. From this folder, run `npm ci` and copy `.env.example` to `.env`.
2. Create an empty database named `loan_prototype` as a MySQL administrator. Import the schema with `mysql -u root -p loan_prototype -e "source database/schema.sql"`. The MySQL export at `database/Loan-System.sql` can be imported in place of `schema.sql`.
3. Create a local MySQL account for the app with SELECT, INSERT, UPDATE, and DELETE permissions on that database. Fill in the DB settings, set a random JWT secret of at least 32 bytes, and choose a fictional demo password of at least 12 characters. A secret can be generated with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
4. Run `npm run db:seed`, then `npm run start:dev`. The server binds to `127.0.0.1` and uses `/api/v1` for all routes. It defaults to port 3000. Check `.env` for the configured port.

The seed creates `client@example.test`, `other@example.test`, `officer@example.test`, `analyst@example.test`, `manager@example.test`, and `admin@example.test`. They share the locally chosen demo password. The seed preserves existing accounts and their passwords. Keep `.env`, `.local`, and real data private.

## Run the Postman collection

Import `postman/Loan-System.postman_collection.json` in Postman. Set `baseUrl` to the running server without the API prefix, and set `demoPassword` in a local environment. Run in collection order to store the tokens and generated IDs automatically. The collection creates fictional rows and leaves one approved loan for inspection. Use a disposable demo database.

For a command-line run, keep the server running and run `npm run postman:env` followed by `npm run test:api` in a second terminal. The generated Postman environment is ignored by Git. Export the collection with its token and password variables blank.

## Code map

| File | Responsibility |
| --- | --- |
| `src/main.ts` | Application startup, validation, and API error responses |
| `src/auth/auth.ts` | Login, JWT and session verification, refresh, logout, and role guard |
| `src/resources/loans.ts` | Loan application controller and service |
| `src/resources/documents.ts` | Document metadata controller and service |
| `src/resources/workflow.ts` | Accounts, reviews, approvals, notifications, and audit logs |
| `src/database/entities.ts` | TypeORM mappings for the eight MySQL tables |

## Prototype scope

Document operations cover metadata only. Approval writes a pending notification to MySQL. Live file storage and email/SMS delivery are outside the prototype. The local API uses signed HS256 JWTs with 15-minute access tokens, scrypt password hashing, and refresh tokens sent in JSON for Postman. Staff MFA and browser cookie handling remain follow-on work.
