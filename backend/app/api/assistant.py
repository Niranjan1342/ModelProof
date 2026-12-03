from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.assistant_service import AssistantService

router = APIRouter(prefix="/assistant", tags=["ModelProof Assistant"])


class AssistantQuestion(BaseModel):
    question: str = Field(..., min_length=1, max_length=500)
    current_route: Optional[str] = "/"


@router.post("/ask")
def ask_assistant(payload: AssistantQuestion, db: Session = Depends(get_db)):
    """
    Answers beginner-friendly questions about ModelProof or reads actual
    stored prediction/verification records in read-only mode.
    """
    return AssistantService.answer_question(
        question=payload.question,
        current_route=payload.current_route,
        db=db,
    )
