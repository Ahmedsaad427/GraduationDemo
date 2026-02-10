from models.abnormal_model import AbnormalModel
from utils.preprocessing import preprocess_video

class AbnormalBehaviorDetector:
    def __init__(self):
        self.model = AbnormalModel()

    def predict(self, video_bytes):
        frames_tensor = preprocess_video(video_bytes)
        is_abnormal, confidence = self.model.predict(frames_tensor)

        return {
            "is_abnormal": is_abnormal,
            "confidence": confidence
        }
