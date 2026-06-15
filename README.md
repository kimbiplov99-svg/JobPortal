# JobSphere AI: Job Listing & Application Interface (PS-13)

This project is a multi-service web application designed to allow users to post job listings, apply for positions, and track application statuses. It implements a semantic job search feature by generating embeddings for job listings and running vector similarity queries.

---

## Technical Stack & Ports
- **Frontend App**: React + Vite (Vanilla CSS design system) - **Port 3000**
- **Core backend**: Spring Boot 3.4.0 (JPA, Security, JWT auth) - **Port 8081**
- **Semantic / AI backend**: Python FastAPI (MongoDB Vector Search & Embeddings) - **Port 8000**
- **Audit Logging service**: Node.js + Express (MongoDB activity logging) - **Port 5000**
- **Databases**: PostgreSQL (Relational metadata) & MongoDB Atlas (Rich-text and Embeddings)

---

## Database Configuration Setup

### 1. PostgreSQL Schema
Create a database named `job_board` in your PostgreSQL instance and execute the following SQL scripts to build the relational schemas:

```sql
-- Create Users table (Auth and roles)
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL, -- 'JOB_SEEKER' or 'EMPLOYER'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Jobs table
CREATE TABLE jobs (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    company VARCHAR(100) NOT NULL,
    location VARCHAR(100) NOT NULL,
    salary_range VARCHAR(50),
    job_type VARCHAR(30), -- 'Remote', 'Full-time', 'Hybrid'
    skills VARCHAR(255),  -- Comma separated skills
    posted_by_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Applications table
CREATE TABLE applications (
    id BIGSERIAL PRIMARY KEY,
    job_id BIGINT REFERENCES jobs(id) ON DELETE CASCADE,
    applicant_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    resume_url VARCHAR(255) NOT NULL,
    cover_letter TEXT,
    status VARCHAR(30) DEFAULT 'APPLIED', -- 'APPLIED', 'REVIEWING', 'INTERVIEWING', 'OFFERED', 'REJECTED'
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 2. MongoDB Atlas / Local Collections
The MongoDB service automatically initializes three collections under the database `job_board`:
- `job_descriptions`: Detailed job requirements and metadata.
- `job_embeddings`: 384-dimensional floating point vectors representing job descriptions.
- `application_logs`: Activity log entries ingested by the Node.js Express service.

---

## Environment Variables (`.env`)
Create a `.env` file at the root of the project (you can use `.env.example` as a starting template) containing your database credentials:

```bash
# PostgreSQL Config (Spring Boot)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=job_board
DB_USERNAME=postgres
DB_PASSWORD=your_postgres_password

# MongoDB Atlas URI (Python and Node.js)
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/job_board?retryWrites=true&w=majority

# JWT Signing Key (Must be at least 256 bits/32 characters)
JWT_SECRET=your_super_secret_jwt_key_that_is_at_least_32_characters_long_for_security_compliance
```

---

## How to Run the Services

Open 4 separate terminal windows to run the services concurrently:

### 1. Start Node.js Express logging service (Port 5000)
```bash
cd backend-node
npm start
```

### 2. Start Python FastAPI AI service (Port 8000)
```bash
cd backend-python
# Standard start command
uvicorn main:app --reload --port 8000
```

### 3. Start Spring Boot Core API backend (Port 8081)
If you have Maven installed globally:
```bash
cd backend-spring
mvn spring-boot:run
```
If you do not have Maven installed globally, you can use the pre-downloaded Maven bundle included in this workspace root:
```bash
.\maven\bin\mvn.cmd -f "backend-spring/pom.xml" spring-boot:run
```

### 4. Start React Frontend app (Port 3000)
```bash
cd frontend-client
npm run dev
```
Open `http://localhost:3000` in your browser to view the application!

---

## Core Operations Walkthrough
1. **User Sign Up & JWT Generation**: Register as an Employer or a Job Seeker. On login, the system signs a JWT token carrying security claims.
2. **Post Job Listing**: Logged in as an Employer, fill in the job posting form. Spring Boot writes details to PostgreSQL, syncs rich descriptions to FastAPI (storing it in MongoDB Atlas, computing vector concepts), and logs the action to Node.js.
3. **AI Semantic Search**: Logged in as a Seeker, search using statements like *"Software developer jobs for freshers"* or *"Remote cloud engineering roles"*. FastAPI generates a query vector, runs cosine similarity matches against MongoDB listings, and fetches PostgreSQL metadata for display.
4. **Job Submission & Tracking**: Seekers can apply to jobs with a resume link and cover letter. View submissions on a tracker showing timeline status changes.
5. **Candidates Status Updates**: Employers see applicants for their postings and update candidate workflows (Accepted, Interview, Rejected), triggering Node.js event logs.
6. **Audit Monitoring**: Toggle the **Audit Logs** view in the navigation bar to see live logs of user registration, logins, jobs posted, and application status changes.
