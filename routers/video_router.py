from fastapi import APIRouter, UploadFile, File, HTTPException
import tempfile
from models.abnormal_model import AbnormalModel
from schemas.prediction import PredictionResponse
from utils.preprocessing import preprocess_video

router = APIRouter(prefix="/video", tags=["Video"])

# Load model once
model = AbnormalModel()


@router.get("/test")
def video_test():
    return {"status": "video router working"}


# ----------- Main Predict Endpoint -----------
@router.post("/predict", response_model=PredictionResponse)
async def predict_video(video: UploadFile = File(...)):

    try:
        content = await video.read()
        frames_tensor = preprocess_video(content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    try:
        is_abnormal, confidence = model.predict(frames_tensor)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Model prediction failed: " + str(e))

    return PredictionResponse(
        is_abnormal=is_abnormal,
        confidence=confidence
    )

@router.get("/model/status")
def model_status():
    return {
        "loaded": model.is_loaded(),
        "model_path": getattr(model, "model_path", None)
    }
