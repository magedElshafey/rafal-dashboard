# Rafal Dashboard

React and TypeScript foundation for the Rafal Admin Dashboard.

## Local development

1. Set `VITE_API_BASE_URL` in `.env` to the Rafal backend API root.
2. Install the pinned dependencies with `yarn install --frozen-lockfile`.
3. Start the application with `yarn dev`.

The core routes are `/login` and the authenticated `/dashboard`. API calls use the shared `$http` client in `src/utils/http.ts`.

The shared dashboard shell owns the responsive sidebar, top navigation, and main content region. Theme preferences are persisted under `VITE_REACT_APP_THEME_KEY`; dark is the default. Arabic is the default locale, and switching languages updates the document language and RTL/LTR direction through the existing i18next instance.

## Validation

```sh
yarn lint
yarn typecheck
yarn test
yarn build
yarn format:check
```

---

## Tech Stack

| Area                 | Technologies                                     |
| -------------------- | ------------------------------------------------ |
| Core                 | React 19, TypeScript, Vite                       |
| Server State         | TanStack Query                                   |
| Client State         | Zustand                                          |
| API                  | Axios                                            |
| Forms                | React Hook Form                                  |
| Validation           | Zod, Yup                                         |
| UI                   | Tailwind CSS 4, Radix UI                         |
| Routing              | React Router                                     |
| Internationalization | i18next, react-i18next                           |
| Charts               | Recharts                                         |
| Testing              | Vitest, Testing Library                          |
| Quality              | ESLint, Prettier, Husky, lint-staged, Commitlint |

---

## Planned Platform Integrations

The Rafal ecosystem includes planned integrations with systems such as:

- **Odoo ERP**
- Payment services
- Shipping providers
- Supporting commerce services

These are part of the broader platform roadmap and are not presented here as completed integrations unless explicitly implemented.

---

## What This Project Demonstrates

- Complex React + TypeScript dashboard development
- Admin and warehouse workflow design
- API-heavy operational interfaces
- Server-state and client-state separation
- Authentication and protected-route architecture
- Arabic / RTL dashboard support
- Reusable form infrastructure
- Frontend testing and quality tooling
- Maintainable internal-product architecture

---

## Local Development

1. Configure `VITE_API_BASE_URL` in `.env`.
2. Install dependencies:

```bash
yarn install --frozen-lockfile
```

3. Start the application:

```bash
yarn dev
```

Core routes include `/login` and authenticated `/dashboard`.

---

## Project Status

**Currently in development.**

This repository represents the operational dashboard side of the Rafal e-commerce platform.

---

## About Me

I'm **Maged Elshafey**, a Frontend Engineer focused on production web applications built with React, TypeScript, and Next.js.

- LinkedIn: https://www.linkedin.com/in/maged-elshafey/
- GitHub: https://github.com/magedElshafey
