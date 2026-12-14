"""Curated technical skill taxonomy, alias mapping, and synthetic sample data."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Final


@dataclass(frozen=True)
class SkillDefinition:
    """Represents a canonical technical skill with category and known aliases."""

    canonical: str
    category: str
    aliases: tuple[str, ...] = ()
    learning_tip: str = ""


# Curated skill dictionary across programming languages, frameworks, databases,
# cloud, AI/ML, DevOps, and developer tools.
# Every alias is matched with strict token boundaries so "Java" never matches
# "JavaScript" and "C" never matches "CSS" or "C++".
SKILL_DEFINITIONS: Final[tuple[SkillDefinition, ...]] = (
    # Programming Languages
    SkillDefinition("Python", "Programming Languages", ("python3", "py"), "Build modular Python services with type hints and unit tests."),
    SkillDefinition("JavaScript", "Programming Languages", ("js", "ecmascript", "es6"), "Practice modern ES6+ async patterns, closures, and DOM/fetch APIs."),
    SkillDefinition("TypeScript", "Programming Languages", ("ts",), "Add strict TypeScript interfaces and generics to a React or Node project."),
    SkillDefinition("Java", "Programming Languages", ("jdk", "java se", "java ee"), "Build an object-oriented service using Java 17+ and Maven or Gradle."),
    SkillDefinition("C++", "Programming Languages", ("cpp", "c plus plus"), "Implement data structures and memory-safe patterns in modern C++."),
    SkillDefinition("C#", "Programming Languages", ("csharp", "c sharp", ".net", "dotnet"), "Create a REST API with C# and ASP.NET Core."),
    SkillDefinition("Go", "Programming Languages", ("golang",), "Build a concurrent microservice in Go using goroutines and channels."),
    SkillDefinition("Rust", "Programming Languages", ("rustlang",), "Implement a CLI or web service in Rust using Cargo and ownership patterns."),
    SkillDefinition("SQL", "Programming Languages", ("structured query language", "t-sql", "pl/sql"), "Practice joins, window functions, CTEs, and query indexing."),
    SkillDefinition("R", "Programming Languages", ("r language", "r programming"), "Perform statistical modeling and visualization in R."),
    SkillDefinition("Bash", "Programming Languages", ("shell scripting", "shell", "zsh"), "Write automated deployment and data-processing shell scripts."),
    SkillDefinition("HTML", "Programming Languages", ("html5",), "Structure semantic, accessible web pages using HTML5 landmarks."),
    SkillDefinition("CSS", "Programming Languages", ("css3", "scss", "sass"), "Build responsive layouts using Flexbox, CSS Grid, and accessible contrast."),

    # Web & Backend Frameworks
    SkillDefinition("FastAPI", "Frameworks & Libraries", ("fast api",), "Build a typed REST API with FastAPI, Pydantic validation, and OpenAPI docs."),
    SkillDefinition("Django", "Frameworks & Libraries", ("django rest framework", "drf"), "Build a full-featured backend using Django ORM, migrations, and DRF."),
    SkillDefinition("Flask", "Frameworks & Libraries", (), "Create lightweight microservices and blueprints with Flask."),
    SkillDefinition("Next.js", "Frameworks & Libraries", ("nextjs", "next js"), "Build an App Router Next.js application with server/client components."),
    SkillDefinition("React", "Frameworks & Libraries", ("reactjs", "react.js"), "Create reusable React components with hooks, state management, and tests."),
    SkillDefinition("Node.js", "Frameworks & Libraries", ("nodejs", "node js"), "Build asynchronous backend services and APIs with Node.js."),
    SkillDefinition("Express.js", "Frameworks & Libraries", ("express", "expressjs"), "Implement middleware, routing, and error handling in Express.js."),
    SkillDefinition("Spring Boot", "Frameworks & Libraries", ("spring", "springboot"), "Develop production REST endpoints and dependency injection in Spring Boot."),
    SkillDefinition("Tailwind CSS", "Frameworks & Libraries", ("tailwindcss", "tailwind"), "Style responsive, accessible UIs quickly with Tailwind CSS utilities."),
    SkillDefinition("Streamlit", "Frameworks & Libraries", (), "Build an interactive data or AI prototype dashboard in Streamlit."),
    SkillDefinition("Pydantic", "Frameworks & Libraries", ("pydantic v2",), "Define strict schema validation and serialization models with Pydantic v2."),
    SkillDefinition("GraphQL", "Frameworks & Libraries", ("apollo",), "Design typed GraphQL schemas, resolvers, and query validation."),
    SkillDefinition("REST API", "Frameworks & Libraries", ("restful api", "restful apis", "rest apis", "rest"), "Design clean resource endpoints, status codes, validation, and OpenAPI docs."),
    SkillDefinition("gRPC", "Frameworks & Libraries", ("protobuf", "protocol buffers"), "Define protobuf contracts and low-latency RPC services."),

    # Databases & Data Stores
    SkillDefinition("PostgreSQL", "Databases", ("postgres", "psql", "pgvector"), "Model relational schemas, write migrations, and tune PostgreSQL indexes."),
    SkillDefinition("MySQL", "Databases", (), "Design normalized relational tables and optimize MySQL queries."),
    SkillDefinition("MongoDB", "Databases", ("mongo",), "Model document collections, aggregation pipelines, and indexes in MongoDB."),
    SkillDefinition("Redis", "Databases", ("upstash redis",), "Implement caching, rate limiting, and pub/sub patterns using Redis."),
    SkillDefinition("SQLite", "Databases", (), "Use SQLite for embedded prototyping and automated local integration tests."),
    SkillDefinition("Snowflake", "Databases", (), "Write analytical SQL models and warehouse pipelines in Snowflake."),
    SkillDefinition("BigQuery", "Databases", ("google bigquery",), "Run large-scale analytical queries and partitioned tables in BigQuery."),
    SkillDefinition("Elasticsearch", "Databases", ("elastic search", "opensearch"), "Configure full-text search indexes and relevance queries."),

    # AI, ML & Data Science
    SkillDefinition("Machine Learning", "AI & Machine Learning", ("ml",), "Train, evaluate, and cross-validate supervised ML pipelines."),
    SkillDefinition("Deep Learning", "AI & Machine Learning", ("dl", "neural networks"), "Design and train neural network architectures with proper regularization."),
    SkillDefinition("Natural Language Processing", "AI & Machine Learning", ("nlp",), "Implement text preprocessing, classification, and entity extraction."),
    SkillDefinition("Large Language Models", "AI & Machine Learning", ("llm", "llms", "generative ai", "genai"), "Build grounded LLM workflows with structured output and prompt safety."),
    SkillDefinition("Prompt Engineering", "AI & Machine Learning", ("prompt design",), "Create modular, injection-resistant prompt templates with JSON schemas."),
    SkillDefinition("RAG", "AI & Machine Learning", ("retrieval augmented generation", "retrieval-augmented generation"), "Implement chunking, hybrid retrieval, and citation-grounded generation."),
    SkillDefinition("PyTorch", "AI & Machine Learning", ("torch",), "Build and fine-tune models in PyTorch with reproducible training loops."),
    SkillDefinition("TensorFlow", "AI & Machine Learning", ("tf", "keras"), "Train and export neural networks using TensorFlow/Keras."),
    SkillDefinition("Scikit-learn", "AI & Machine Learning", ("sklearn", "scikit learn"), "Build feature pipelines, baselines, and evaluation metrics with scikit-learn."),
    SkillDefinition("Pandas", "AI & Machine Learning", (), "Clean, transform, and aggregate tabular datasets cleanly with Pandas."),
    SkillDefinition("NumPy", "AI & Machine Learning", (), "Perform vectorized numerical operations and matrix math in NumPy."),
    SkillDefinition("LangChain", "AI & Machine Learning", ("langgraph",), "Orchestrate multi-step LLM chains and tool-calling workflows."),
    SkillDefinition("Hugging Face", "AI & Machine Learning", ("huggingface", "transformers"), "Fine-tune and evaluate pretrained transformer models."),
    SkillDefinition("Computer Vision", "AI & Machine Learning", ("cv", "opencv"), "Build image preprocessing, detection, or classification pipelines."),
    SkillDefinition("Data Visualization", "AI & Machine Learning", ("matplotlib", "seaborn", "plotly", "tableau", "power bi", "powerbi"), "Communicate insights clearly using charts and executive dashboards."),
    SkillDefinition("Statistics", "AI & Machine Learning", ("statistical analysis", "a/b testing", "hypothesis testing"), "Apply hypothesis testing, confidence intervals, and A/B test evaluation."),
    SkillDefinition("Apache Spark", "AI & Machine Learning", ("spark", "pyspark"), "Process distributed batch datasets using PySpark transformations."),
    SkillDefinition("ETL", "AI & Machine Learning", ("elt", "data pipelines", "airflow", "apache airflow"), "Build reliable extract-transform-load pipelines with data quality checks."),

    # Cloud & Infrastructure
    SkillDefinition("AWS", "Cloud Platforms", ("amazon web services", "ec2", "s3", "aws lambda"), "Deploy and secure cloud workloads using AWS compute, storage, and IAM."),
    SkillDefinition("Google Cloud", "Cloud Platforms", ("gcp", "google cloud platform"), "Deploy APIs and data services on Google Cloud Platform."),
    SkillDefinition("Azure", "Cloud Platforms", ("microsoft azure",), "Configure and deploy cloud applications on Microsoft Azure."),
    SkillDefinition("Vercel", "Cloud Platforms", (), "Deploy Next.js and Python FastAPI projects with scoped env vars on Vercel."),
    SkillDefinition("Serverless", "Cloud Platforms", ("serverless functions", "cloud functions"), "Design stateless, memory-safe functions with strict payload and timeout handling."),

    # DevOps & MLOps
    SkillDefinition("Docker", "DevOps & Infrastructure", ("containers", "containerization", "dockerfile"), "Containerize an application with a multi-stage Dockerfile and health checks."),
    SkillDefinition("Kubernetes", "DevOps & Infrastructure", ("k8s",), "Deploy and scale containerized services using Kubernetes manifests."),
    SkillDefinition("CI/CD", "DevOps & Infrastructure", ("github actions", "gitlab ci", "jenkins", "ci cd"), "Automate linting, unit tests, and deployments with GitHub Actions."),
    SkillDefinition("Terraform", "DevOps & Infrastructure", ("iac", "infrastructure as code"), "Provision repeatable cloud infrastructure with Terraform modules."),
    SkillDefinition("Linux", "DevOps & Infrastructure", ("ubuntu", "debian"), "Manage processes, permissions, and diagnostics in Linux environments."),
    SkillDefinition("Nginx", "DevOps & Infrastructure", (), "Configure reverse proxying, TLS termination, and request limits in Nginx."),
    SkillDefinition("MLOps", "DevOps & Infrastructure", ("mlflow", "weights & biases", "wandb"), "Track experiments, model versions, and drift monitoring in production."),

    # Developer & Testing Tools
    SkillDefinition("Git", "Development Tools", ("github", "gitlab", "version control"), "Use feature branches, pull requests, and clean commit history in Git."),
    SkillDefinition("Pytest", "Development Tools", ("unit testing", "automated testing", "testing"), "Write deterministic unit, edge-case, and mocked API tests with pytest."),
    SkillDefinition("Jest", "Development Tools", ("vitest", "playwright", "cypress"), "Add frontend component and end-to-end integration tests."),
    SkillDefinition("OpenAI API", "AI & Machine Learning", ("openai",), "Integrate structured LLM responses with timeout and retry safeguards."),
    SkillDefinition("Gemini API", "AI & Machine Learning", ("google genai", "google gemini"), "Use the Google GenAI SDK with Pydantic response schemas."),
)


def build_alias_lookup() -> dict[str, str]:
    """Map normalized lowercase aliases and canonical names to canonical skill names."""
    lookup: dict[str, str] = {}
    for definition in SKILL_DEFINITIONS:
        lookup[definition.canonical.lower()] = definition.canonical
        for alias in definition.aliases:
            lookup[alias.lower()] = definition.canonical
    return lookup


SKILL_BY_CANONICAL: Final[dict[str, SkillDefinition]] = {
    item.canonical: item for item in SKILL_DEFINITIONS
}

ALIAS_TO_CANONICAL: Final[dict[str, str]] = build_alias_lookup()


SAMPLE_RESUME_TITLE: Final[str] = "Aarav Mehta — Junior AI & Backend Engineer (Synthetic Sample)"

SAMPLE_RESUME_TEXT: Final[str] = """AARAV MEHTA
Bengaluru, India | aarav.mehta.sample@example.com | github.com/aarav-sample

SUMMARY
Early-career AI and Python developer with hands-on project experience building document processing pipelines, RESTful APIs, and machine learning prototypes.

EDUCATION
B.Tech in Computer Science and Engineering — Sample Institute of Technology (2021 - 2025)
Relevant Coursework: Data Structures, Databases, Machine Learning, Natural Language Processing

EXPERIENCE
AI Engineering Intern — Horizon Analytics Labs (May 2024 - Aug 2024, 4 months)
- Built a Python and FastAPI microservice to parse PDF reports and extract structured insights.
- Reduced manual document review time by 35% using PostgreSQL storage and automated validation with Pydantic.
- Collaborated with senior engineers via Git and GitHub pull requests, adding pytest unit tests for parsing edge cases.

Software Development Intern — CloudBridge Systems (Dec 2023 - Feb 2024, 3 months)
- Developed React and TypeScript dashboard components consuming REST API endpoints.
- Assisted with SQL query optimization and basic Docker local setups.

PROJECTS
1. DocuQuery — Document Q&A System
- Built a Retrieval-Augmented Generation (RAG) prototype using Python, LangChain, and Gemini API with strict source citations.
- Implemented PDF text extraction with PyPDF and input validation to reject oversized or empty files.

2. ChurnPredictor — Customer Retention Model
- Trained scikit-learn classification models on tabular customer behavior data using Pandas and NumPy.
- Deployed a Streamlit demo dashboard for interactive threshold testing.

TECHNICAL SKILLS
Languages: Python, SQL, JavaScript, TypeScript
Frameworks & Libraries: FastAPI, React, Pydantic, Scikit-learn, Pandas, NumPy, LangChain, Streamlit
AI / ML: Machine Learning, Natural Language Processing, Large Language Models, RAG, Prompt Engineering, Gemini API
Databases & Tools: PostgreSQL, Git, Pytest, Docker (basic local usage), REST API
"""


SAMPLE_JOBS: Final[list[dict[str, str]]] = [
    {
        "id": "ai-engineer",
        "job_title": "AI Engineer",
        "company_name": "NovaMind AI (Sample)",
        "job_description": """Role: Junior / Associate AI Engineer
Company: NovaMind AI

About the Role:
We are looking for an AI Engineer to build reliable LLM-powered workflows, document intelligence APIs, and evaluation pipelines.

Required Skills:
- Strong proficiency in Python and SQL
- Hands-on experience building backend APIs with FastAPI and Pydantic
- Practical experience with Large Language Models (LLMs), Prompt Engineering, and RAG
- Experience with PostgreSQL and writing automated tests using Pytest
- Familiarity with Docker and CI/CD (GitHub Actions) for shipping production services
- Version control with Git

Preferred Skills:
- Experience with AWS or Google Cloud (GCP)
- Exposure to Redis caching or TypeScript / Next.js frontend integration
- Knowledge of MLOps evaluation and observability

Qualifications:
- Bachelor's degree (B.Tech / B.E. / B.S.) in Computer Science, AI, or a related engineering field

Experience Requirements:
- 0 to 2 years of hands-on AI engineering, internship, or production project experience building LLM or ML applications.

Responsibilities:
- Design structured JSON LLM pipelines with prompt-injection safeguards and fallback handling.
- Build fast, stateless document extraction and validation endpoints.
- Partner with frontend engineers to deliver transparent, user-friendly AI features.""",
    },
    {
        "id": "software-developer",
        "job_title": "Software Developer",
        "company_name": "Vertex Cloud Apps (Sample)",
        "job_description": """Role: Software Developer (Full-Stack)
Company: Vertex Cloud Apps

Required Skills:
- Proficiency in TypeScript, JavaScript, and Python
- Frontend development with React, Next.js, and Tailwind CSS
- Backend REST API development with Node.js or FastAPI
- Relational database experience with PostgreSQL or MySQL
- Automated testing with Jest or Pytest and source control with Git

Preferred Skills:
- Docker containerization and CI/CD pipelines
- Experience deploying to Vercel or AWS
- Redis caching experience

Qualifications:
- Bachelor's degree in Computer Science, Software Engineering, or equivalent practical experience

Experience Requirements:
- 1+ years of software development or relevant internship experience building web applications.

Responsibilities:
- Build responsive, accessible UI components and reliable backend APIs.
- Write clean, testable code and participate in peer code reviews.""",
    },
    {
        "id": "data-analyst",
        "job_title": "Data Analyst",
        "company_name": "MetricPulse Insights (Sample)",
        "job_description": """Role: Data Analyst
Company: MetricPulse Insights

Required Skills:
- Advanced SQL for querying relational databases (PostgreSQL or BigQuery)
- Python data manipulation using Pandas and NumPy
- Statistics and A/B testing fundamentals
- Data Visualization and dashboarding (Tableau, Power BI, or Plotly)
- Experience building clean ETL reporting datasets

Preferred Skills:
- Experience with Snowflake or dbt
- Familiarity with Git and automated data quality checks

Qualifications:
- Bachelor's degree in Data Science, Statistics, Computer Science, Economics, or related quantitative field

Experience Requirements:
- 0 to 2 years of experience in data analysis, business intelligence, or analytical internships.

Responsibilities:
- Translate product and business questions into reproducible SQL and Python analyses.
- Build self-serve KPI dashboards and document metric definitions clearly.""",
    },
    {
        "id": "backend-developer",
        "job_title": "Backend Developer",
        "company_name": "CoreScale Systems (Sample)",
        "job_description": """Role: Backend Developer (Python)
Company: CoreScale Systems

Required Skills:
- Strong Python programming and REST API design
- Production experience with FastAPI or Django
- Relational database modeling and optimization in PostgreSQL
- Caching and rate-limiting with Redis
- Containerization with Docker and automated testing with Pytest
- Git workflow and CI/CD pipelines

Preferred Skills:
- Cloud deployment on AWS or Google Cloud
- Familiarity with Kubernetes or Terraform
- Experience with gRPC or asynchronous task queues

Qualifications:
- Bachelor's degree in Computer Science or Software Engineering

Experience Requirements:
- 1 to 3 years of backend engineering experience or impactful internship projects.

Responsibilities:
- Design scalable, secure HTTP APIs with strict input validation and clear error handling.
- Optimize database queries and maintain high automated test coverage.""",
    },
    {
        "id": "ml-engineer",
        "job_title": "Machine Learning Engineer",
        "company_name": "DeepSignal Tech (Sample)",
        "job_description": """Role: Machine Learning Engineer
Company: DeepSignal Tech

Required Skills:
- Python, SQL, Pandas, and NumPy
- Strong foundation in Machine Learning and Scikit-learn
- Deep Learning experience with PyTorch or TensorFlow
- Experience building ML inference APIs using FastAPI and Docker
- MLOps practices for experiment tracking and model evaluation
- Git and Pytest

Preferred Skills:
- Natural Language Processing (NLP) or Hugging Face Transformers
- Apache Spark for large-scale feature engineering
- AWS or Google Cloud deployment experience

Qualifications:
- Bachelor's or Master's degree in Computer Science, Machine Learning, Data Science, or related field

Experience Requirements:
- 1+ years of experience training, evaluating, and deploying ML models (including internships or capstone deployments).

Responsibilities:
- Build reproducible training and evaluation pipelines with clear baseline comparisons.
- Package and serve models reliably behind validated REST APIs.""",
    },
]
