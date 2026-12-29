# LoveConnect

LoveConnect is a full-stack dating and social matching application built with React, Node.js, Express.js, MySQL and Socket.IO.

The project combines real-time communication, database management, authentication, application security and administrative tools. It features a Hebrew user interface.

## Application Preview

**Login and Registration**

![Login](photos/Screenshot%202026-12-29%20024142.png)

**User Search and Filtering**

![Search](photos/Screenshot%202026-12-29%20024208.png)

**Real-Time Messaging**

![Chat](photos/Screenshot%202026-12-29%20024200.png)

<details>
<summary><b>Profile and Matching</b></summary>

**Profile Management**

![Profile](photos/Screenshot%202026-12-29%20024154.png)

**Mutual Matches**

![Matches](photos/Screenshot%202026-12-29%20024204.png)

</details>

<details>
<summary><b>Administration and Security</b></summary>

**Admin Dashboard**

![Dashboard](photos/Screenshot%202026-12-29%20024416.png)

**User Reports**

![Reports](photos/Screenshot%202026-12-29%20024434.png)

**Activity Logs**

![Logs](photos/Screenshot%202026-12-29%20024526.png)

**User Management**

![Users](photos/Screenshot%202026-12-29%20024559.png)

</details>

**Technologies**

- Frontend: React, JavaScript, CSS, Vite
- Backend: Node.js, Express.js
- Database: MySQL
- Real-time communication: Socket.IO
- Authentication: JWT and bcrypt
- Automated testing: Playwright
- Version control: Git and GitHub

**Main Features**

- User registration and authentication
- Email verification and password recovery
- Profile creation, editing and image uploads
- User search, filtering and pagination
- Mutual likes and matching system
- Real-time text, emoji and image messaging
- Typing indicators and read receipts
- Real-time notifications and online status
- Cursor-based message pagination
- User reporting system

**Administration**

- Administrative dashboard with database statistics
- User management, blocking and account deletion
- Report investigation and resolution
- Activity logs with filtering and pagination
- Real-time disconnection of blocked or deleted users

**Security**

Security was an important part of the development process.

- JWT-based authentication
- Password hashing using bcrypt
- Role-based access control (RBAC)
- Parameterized SQL queries
- Client-side and server-side input validation
- API rate limiting
- Environment variable management
- Single-use password reset tokens
- Login timing attack mitigation
- Authenticated access to private chat images
- Database verification of account status on authenticated requests
- Security activity logging
- Protection against concurrent reuse of password reset tokens

**Architecture**

The application separates the frontend, backend and database into independent layers.

React communicates with the Express.js backend through HTTP REST APIs. The backend handles authentication, validation, business logic and database operations.

Socket.IO handles real-time communication between the server and connected clients.

MySQL stores users, matches, messages, reports and activity logs using a relational database structure.

**Automated Testing**

The project includes automated end-to-end browser tests using Playwright.

The test suite covers authentication, messaging, matching, access permissions, email verification, administrative actions, database consistency and network error handling.

**Running the Project Locally**

Requirements:

- Node.js and npm
- MySQL
- Git

Clone the repository:

```bash
git clone https://github.com/razimansour777/LoveConnect.git
cd LoveConnect
```

Install backend dependencies:

```bash
cd server
npm ci
```

Create a `.env` file using `.env.example` as a template. Configure your database credentials and generate your own JWT secret.

Initialize the demonstration database:

```bash
npm run db:reset
```

Warning: This command deletes and recreates the LoveConnect database and clears uploaded user images. Use it only in a development environment.

Start the backend:

```bash
node index.js
```

Open a separate terminal in the project root and start the frontend:

```bash
cd client
npm ci
npx vite --port 5173
```

Open http://localhost:5173 in your browser.

The repository includes fictional demonstration users and sample data for local testing. Private credentials and uploaded user files are excluded from version control.

**Project Status**

Completed.

Developed by Razi Mansour.
