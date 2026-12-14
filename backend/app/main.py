from fastapi import FastAPI

app = FastAPI(
    title="PREDICTX AI API",
    description="AI-powered Predictive Maintenance System",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to PREDICTX AI",
        "status": "running"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "project": "PREDICTX AI"
    }