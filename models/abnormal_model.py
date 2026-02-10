import numpy as np
from pathlib import Path
from config.settings import settings


class AbnormalModel:
    def __init__(self, model_path: str | None = None):
        self.model_path = model_path or settings.MODEL_PATH
        self.model = None

    def load(self) -> bool:
        if self.model is not None:
            return True
        path = Path(self.model_path)
        if not path.exists():
            print(f"Model file not found at {path}")
            return False
        try:
            import tensorflow as tf
            from tensorflow.keras.layers import Layer

            class AttentionPooling(Layer):
                def call(self, inputs):
                    attn_out, attn_scores = inputs
                    weights = tf.nn.softmax(attn_scores, axis=1)
                    return tf.reduce_sum(attn_out * weights, axis=1)

                def compute_output_shape(self, input_shape):
                    return (input_shape[0][0], input_shape[0][-1])

            self.model = tf.keras.models.load_model(
                str(path),
                compile=False,
                custom_objects={'AttentionPooling': AttentionPooling}
            )
            return True
        except Exception as e:
            print(f"Error loading model: {e}")
            self.model = None
            return False

    def is_loaded(self) -> bool:
        return self.model is not None

    def predict(self, frames_tensor):
        if not self.is_loaded():
            if not self.load():
                raise ValueError("Model not loaded.")

        # Ensure frames_tensor has batch dimension
        if len(frames_tensor.shape) == 4:
            frames_tensor = np.expand_dims(frames_tensor, axis=0)

        pred = self.model.predict(frames_tensor)
        confidence = float(pred[0][0])
        is_abnormal = confidence > 0.5

        return is_abnormal, confidence
