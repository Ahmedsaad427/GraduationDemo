import sys
print(sys.version)
try:
    import fastapi
    print("fastapi", fastapi.__version__)
except Exception:
    print("fastapi NOT INSTALLED")
try:
    import uvicorn
    print("uvicorn", uvicorn.__version__)
except Exception:
    print("uvicorn NOT INSTALLED")
try:
    import numpy as np
    print("numpy", np.__version__)
except Exception:
    print("numpy NOT INSTALLED")
try:
    import cv2
    print("opencv", cv2.__version__)
except Exception:
    print("opencv NOT INSTALLED")
try:
    import pydantic
    print("pydantic", pydantic.__version__)
except Exception:
    print("pydantic NOT INSTALLED")
try:
    import tensorflow as tf
    print("tensorflow", tf.__version__)
except Exception:
    print("tensorflow NOT INSTALLED")
