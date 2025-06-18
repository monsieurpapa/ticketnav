# TicketNavigator

TicketNavigator is a comprehensive web application designed to streamline the process of booking boat tickets. It provides a user-friendly interface for passengers to browse routes, view schedules, and purchase tickets online. The platform also includes a robust admin panel for managing companies, ships, routes, and user accounts.

## Features

- **User Authentication:** Secure user registration and login with email/password and Google OAuth.
- **Ticket Booking:** Easy-to-use booking system for selecting routes, ships, and ticket classes.
- **Payment Integration:** Simulated payment processing for a seamless booking experience.
- **Admin Dashboard:** Powerful tools for administrators to manage all aspects of the service.
- **User-Friendly Interface:** A clean and intuitive design for a smooth user experience.

## Technologies Used

- **Frontend:** React
- **Backend:** Node.js, Express
- **Database:** PostgreSQL
- **Authentication:** JWT, Passport.js

## Development Setup

There are two ways to run the application for development: using Docker (recommended) or setting up a local environment.

### Running with Docker (Recommended)

Using Docker is the recommended way to run the application as it provides a consistent and isolated environment.

**Prerequisites:**

-   [Docker](https://www.docker.com/products/docker-desktop/)

**Instructions:**

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/your-username/ticket-navigator.git
    cd ticket-navigator
    ```

2.  **Create the environment file:**
    Create a `.env` file in the root of the project and add the following content. You can change the password if you wish, but ensure it's consistent across the file.

    ```env
    # ==> PostgreSQL Database Credentials
    # These are used by the 'db' service in docker-compose.yml
    POSTGRES_USER=ticket_admin
    POSTGRES_PASSWORD=your_secure_password
    POSTGRES_DB=ticket_navigator

    # ==> Application Environment Variables
    # These are used by the 'app' service
    # Note: 'db' is the service name of the PostgreSQL container in docker-compose.yml
    DATABASE_URL=postgresql://ticket_admin:your_secure_password@db:5432/ticket_navigator
    JWT_SECRET=your_super_secret_and_long_jwt_key
    ```

3.  **Build and run the application:**
    Use Docker Compose to build the images and start the services.

    ```bash
    docker-compose up --build
    ```
    The `--build` flag is only necessary the first time you run it or after making changes to the `Dockerfile` or dependencies. For subsequent runs, `docker-compose up` is sufficient.

4.  **Access the Application:**
    -   **Web App:** Open your browser and go to `http://localhost:3000`.
    -   **Database:** The database is accessible on your host machine at `localhost:5433` if you need to connect with a client like pgAdmin.
    -   **Super Admin:** Log in with `superadmin@example.com` and password `superadminpassword`.

    **Note on Email Verification:** In the development environment, emails are not sent to a real inbox. Instead, they are captured by **Ethereal Email**. When a user registers, check the console output of the `app` container for a **"Preview URL"**. Open this link in your browser to view the sent email and click the verification link.

5.  **Stopping the application:**
    Press `Ctrl+C` in the terminal where compose is running, then execute:
    ```bash
    docker-compose down
    ```
    This will stop and remove the containers. To preserve the database data, do not use the `-v` flag with `down`.

### Production Configuration

For a production deployment, you must configure the application to use a real email service for sending verification emails. This setup uses Gmail's SMTP server.

1.  **Enable 2-Step Verification:** Log in to the Google Account you want to send emails from and enable 2-Step Verification.
2.  **Create an App Password:** Generate a unique **App Password** for this application. Do **not** use your regular Google account password.
    -   You can find instructions here: [Sign in with App Passwords](https://support.google.com/accounts/answer/185833)
3.  **Update your `.env` file:** In your production environment, create a `.env` file and add the following variables, replacing the placeholder values with your actual credentials:

    ```shell
    # Set Node environment to production
    NODE_ENV=production

    # Database URL for your production database
    DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE

    # Set to true if your production database requires an SSL connection
    DB_SSL_ENABLED=true

    # Secure, random strings for JWT and session secrets
    JWT_SECRET=your_production_jwt_secret_key
    SESSION_SECRET=your_production_session_secret_key

    # Gmail SMTP Configuration
    EMAIL_HOST=smtp.gmail.com
    EMAIL_PORT=465
    EMAIL_USER=your_gmail_address@gmail.com
    EMAIL_PASS=your_16_character_google_app_password
    ```

**IMPORTANT:** Never commit your production `.env` file to version control.

### Local Setup (Without Docker)

If you prefer not to use Docker, you can set up a local development environment.

**Prerequisites:**

-   [Node.js](https://nodejs.org/) (v14 or later)
-   [PostgreSQL](https://www.postgresql.org/download/) (v12 or later)

**Instructions:**

1.  **Clone and install dependencies:**
    ```bash
    git clone https://github.com/your-username/ticket-navigator.git
    cd ticket-navigator
    npm install
    ```

2.  **Set up Database and Environment:**
    Follow the database setup steps from the previous version of this guide to create a user and database. Then, create a `.env` file with your local database URL and a JWT secret.
    ```env
    DATABASE_URL=postgresql://<user>:<password>@localhost:5432/<database>
    JWT_SECRET=your_secret
    ```

3.  **Run the application:**
    ```bash
    npm start
    ```
    The server will start on `http://localhost:3000`. The first run will initialize the database.

## Contributing

Contributions are welcome! Please feel free to submit a pull request or open an issue to discuss any changes.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
