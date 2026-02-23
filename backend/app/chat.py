from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Literal, Optional

router = APIRouter()


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    role: str
    user: str
    messages: List[ChatMessage]
    context: Optional[str] = None


@router.post("")
def chat(req: ChatRequest):
    try:
        from app.chat_impl import get_reply
        messages_dict = [{"role": m.role, "content": m.content} for m in req.messages]
        reply, model_used, diagnostics = get_reply(
            role=req.role,
            user=req.user,
            messages=messages_dict,
            context=req.context,
        )
        from app.metrics import record_event_sync
        record_event_sync(
            "chat_message",
            role=req.role,
            user=req.user,
            metadata={"model_used": model_used},
        )
        out = {"reply": reply}
        if diagnostics:
            out["diagnostics"] = diagnostics
        return out
    except Exception as e:
        return {"reply": "", "error": str(e)}
