from fastapi import APIRouter

router = APIRouter()

@router.get("/ping")
def alerts_test():
    return {"status": "alerts router working"}
