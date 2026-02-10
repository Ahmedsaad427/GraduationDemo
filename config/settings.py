import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
DEFAULT_MODEL_PATH = str(BASE_DIR / "models" / "my_model_fight_cnn_bilstm10 (3).keras")

class Settings:
    MODEL_PATH = os.getenv("MODEL_PATH", DEFAULT_MODEL_PATH)

settings = Settings()
