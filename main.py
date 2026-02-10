from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.video_router import router as video_router
from routers.alerts import router as alerts_router
import logging

app = FastAPI(
    title="Abnormal Behavior Detection API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# include routers
app.include_router(video_router)
app.include_router(alerts_router)

@app.get("/")
def root():
    return {"message": "Backend is running"}

@app.on_event("startup")
async def startup_event():
    try:
        from routers.video_router import model
        model.load()
    except Exception as e:
        logging.error(f"Startup failed: {e}")
